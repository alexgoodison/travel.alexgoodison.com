// Finds and losslessly removes metadata (GPS, camera, dates, captions) from images.
//
//   node scripts/strip-image-metadata.mjs            strip staged images and re-stage them
//   node scripts/strip-image-metadata.mjs <files>    strip the given files in place
//   node scripts/strip-image-metadata.mjs --check    fail if a staged image has metadata
//   node scripts/strip-image-metadata.mjs --check-all    same, for every tracked file
//
// Pixels are never re-encoded. Only colour profiles, HDR gain maps and the orientation flag
// are kept.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { crc32 } from "node:zlib";

const latin1 = (buf, start, end) => buf.toString("latin1", start, end);

/** Orientation (1-8) from a TIFF-format EXIF block, or 1 if absent or unreadable. */
function readOrientation(tiff) {
  try {
    const little = latin1(tiff, 0, 2) === "II";
    const u16 = (o) => (little ? tiff.readUInt16LE(o) : tiff.readUInt16BE(o));
    const u32 = (o) => (little ? tiff.readUInt32LE(o) : tiff.readUInt32BE(o));
    const ifd = u32(4);
    for (let i = 0; i < u16(ifd); i++) {
      const entry = ifd + 2 + i * 12;
      if (u16(entry) === 0x0112) {
        const value = u16(entry + 8);
        return value >= 1 && value <= 8 ? value : 1;
      }
    }
  } catch {
    // Malformed EXIF: treat as having no orientation.
  }
  return 1;
}

/** Minimal EXIF block holding nothing but the orientation, so photos stay upright. */
function orientationExif(orientation) {
  const tiff = Buffer.alloc(26);
  tiff.write("MM\0*", 0, "latin1");
  tiff.writeUInt32BE(8, 4);
  tiff.writeUInt16BE(1, 8);
  tiff.writeUInt16BE(0x0112, 10);
  tiff.writeUInt16BE(3, 12);
  tiff.writeUInt32BE(1, 14);
  tiff.writeUInt16BE(orientation, 18);
  return tiff;
}

const GAIN_MAP = "urn:iso:std:iso:ts:21496:-1\0";

/**
 * Finds the HDR gain map, a second JPEG stored after the main one and located by the main
 * image's MPF index. Returns it stripped, with the index attributes of both images.
 */
function readGainMap(buf, tiffPos) {
  try {
    const tiff = buf.subarray(tiffPos);
    const little = latin1(tiff, 0, 2) === "II";
    const u16 = (o) => (little ? tiff.readUInt16LE(o) : tiff.readUInt16BE(o));
    const u32 = (o) => (little ? tiff.readUInt32LE(o) : tiff.readUInt32BE(o));
    const ifd = u32(4);
    for (let i = 0; i < u16(ifd); i++) {
      const field = ifd + 2 + i * 12;
      if (u16(field) !== 0xb002) continue;
      const table = u32(field + 8);
      for (let entry = table + 16; entry < table + u32(field + 4); entry += 16) {
        const start = u32(entry + 8);
        const image = tiff.subarray(start, start + u32(entry + 4));
        if (image.readUInt16BE(0) !== 0xffd8 || !image.includes(GAIN_MAP, 0, "latin1")) continue;
        return { image: stripJpeg(image), attributes: [u32(table), u32(entry)] };
      }
    }
  } catch {
    // Malformed index: drop the extra images.
  }
  return null;
}

/** MPF index segment for a main image plus gain map. Sizes and offset are filled in later. */
function mpfSegment(attributes) {
  const segment = Buffer.alloc(90);
  segment.writeUInt16BE(0xffe2, 0);
  segment.writeUInt16BE(88, 2);
  segment.write("MPF\0MM\0*", 4, "latin1");
  const tiff = segment.subarray(8);
  tiff.writeUInt32BE(8, 4);
  tiff.writeUInt16BE(3, 8);
  const field = (pos, tag, type, count, value) => {
    tiff.writeUInt16BE(tag, pos);
    tiff.writeUInt16BE(type, pos + 2);
    tiff.writeUInt32BE(count, pos + 4);
    tiff.writeUInt32BE(value, pos + 8);
  };
  field(10, 0xb000, 7, 4, 0x30313030); // version "0100"
  field(22, 0xb001, 4, 1, 2); // number of images
  field(34, 0xb002, 7, 32, 50); // image table
  tiff.writeUInt32BE(attributes[0], 50);
  tiff.writeUInt32BE(attributes[1], 66);
  return segment;
}

function stripJpeg(buf) {
  const out = [buf.subarray(0, 2)];
  let gainMap = null;
  let mpf = null;
  let mpfTiffPos = 0;
  let hasExif = false;
  let pos = 2;
  while (pos < buf.length) {
    if (buf[pos] !== 0xff) throw new Error("malformed JPEG");
    while (buf[pos + 1] === 0xff) pos++;
    const marker = buf[pos + 1];
    if (marker === 0xd9) {
      // Drop anything else after the end marker: phones append images with their own EXIF.
      out.push(buf.subarray(pos, pos + 2));
      if (!gainMap) return Buffer.concat(out);
      const mainSize = out.reduce((total, part) => total + part.length, 0);
      mpf.writeUInt32BE(mainSize, 8 + 54);
      mpf.writeUInt32BE(gainMap.image.length, 8 + 70);
      mpf.writeUInt32BE(mainSize - mpfTiffPos, 8 + 74);
      return Buffer.concat([...out, gainMap.image]);
    }
    let end = pos + 2 + buf.readUInt16BE(pos + 2);
    const body = buf.subarray(pos + 4, end);
    const isApp = marker >= 0xe0 && marker <= 0xef;
    if (marker === 0xe1 && latin1(body, 0, 6) === "Exif\0\0") {
      const orientation = readOrientation(body.subarray(6));
      if (orientation !== 1 && !hasExif) {
        const tiff = orientationExif(orientation);
        const header = Buffer.from([0xff, 0xe1, 0, tiff.length + 8]);
        out.push(header, Buffer.from("Exif\0\0", "latin1"), tiff);
        hasExif = true;
      }
    } else if (marker === 0xe2 && latin1(body, 0, 4) === "MPF\0") {
      gainMap ??= readGainMap(buf, pos + 8);
      if (gainMap && !mpf) {
        mpf = mpfSegment(gainMap.attributes);
        mpfTiffPos = out.reduce((total, part) => total + part.length, 0) + 8;
        out.push(mpf);
      }
    } else if (isApp || marker === 0xfe) {
      const keep =
        (marker === 0xe0 && latin1(body, 0, 5) === "JFIF\0") ||
        (marker === 0xe2 && latin1(body, 0, 12) === "ICC_PROFILE\0") ||
        (marker === 0xe2 && latin1(body, 0, GAIN_MAP.length) === GAIN_MAP) ||
        (marker === 0xee && latin1(body, 0, 5) === "Adobe");
      if (keep) out.push(buf.subarray(pos, end));
    } else {
      if (marker === 0xda) {
        // Compressed data runs until a marker that is not a stuffed byte or a restart.
        while (
          end < buf.length &&
          !(
            buf[end] === 0xff &&
            buf[end + 1] !== 0x00 &&
            !(buf[end + 1] >= 0xd0 && buf[end + 1] <= 0xd7)
          )
        )
          end++;
      }
      out.push(buf.subarray(pos, end));
    }
    pos = end;
  }
  throw new Error("truncated JPEG");
}

const PNG_KEEP = new Set(
  "tRNS gAMA cHRM sRGB iCCP cICP mDCV cLLI sBIT pHYs bKGD hIST sPLT acTL fcTL fdAT".split(" "),
);

function stripPng(buf) {
  const out = [buf.subarray(0, 8)];
  let pos = 8;
  while (pos + 12 <= buf.length) {
    const end = pos + 12 + buf.readUInt32BE(pos);
    if (end > buf.length) break;
    const type = latin1(buf, pos + 4, pos + 8);
    const critical = type[0] >= "A" && type[0] <= "Z";
    if (critical || PNG_KEEP.has(type)) out.push(buf.subarray(pos, end));
    if (type === "eXIf") {
      const orientation = readOrientation(buf.subarray(pos + 8, end - 4));
      if (orientation !== 1) {
        const data = Buffer.concat([Buffer.from("eXIf"), orientationExif(orientation)]);
        const chunk = Buffer.alloc(data.length + 8);
        chunk.writeUInt32BE(data.length - 4, 0);
        data.copy(chunk, 4);
        chunk.writeUInt32BE(crc32(data), data.length + 4);
        out.push(chunk);
      }
    }
    if (type === "IEND") return Buffer.concat(out);
    pos = end;
  }
  throw new Error("truncated PNG");
}

const WEBP_KEEP = new Set(["VP8 ", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF", "ICCP"]);

function stripWebp(buf) {
  const out = [];
  const riffEnd = 8 + buf.readUInt32LE(4);
  if (riffEnd > buf.length) throw new Error("truncated WebP");
  let vp8x;
  let pos = 12;
  while (pos + 8 <= riffEnd) {
    const type = latin1(buf, pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    const end = pos + 8 + size + (size % 2);
    if (end > buf.length) throw new Error("truncated WebP");
    if (WEBP_KEEP.has(type)) {
      const chunk = Buffer.from(buf.subarray(pos, end));
      if (type === "VP8X") {
        vp8x = chunk;
        vp8x[8] &= ~0x0c; // clear the "has EXIF" and "has XMP" flags
      }
      out.push(chunk);
    } else if (type === "EXIF") {
      let tiff = buf.subarray(pos + 8, pos + 8 + size);
      if (latin1(tiff, 0, 6) === "Exif\0\0") tiff = tiff.subarray(6);
      const orientation = readOrientation(tiff);
      if (orientation !== 1 && vp8x) {
        const kept = orientationExif(orientation);
        const header = Buffer.from("EXIF\0\0\0\0", "latin1");
        header.writeUInt32LE(kept.length, 4);
        out.push(header, kept);
        vp8x[8] |= 0x08;
      }
    }
    pos = end;
  }
  const body = Buffer.concat(out);
  const header = Buffer.from(buf.subarray(0, 12));
  header.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([header, body]);
}

/** Cleaned copy of an image, or null if it isn't one. Goes by content, not extension. */
function strip(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return stripJpeg(buf);
  if (latin1(buf, 0, 8) === "\x89PNG\r\n\x1a\n") return stripPng(buf);
  if (latin1(buf, 0, 4) === "RIFF" && latin1(buf, 8, 12) === "WEBP") return stripWebp(buf);
  const magic = latin1(buf, 0, 4);
  if (latin1(buf, 4, 8) === "ftyp" || ["II*\0", "MM\0*", "GIF8"].includes(magic))
    throw new Error("unsupported format (HEIC/AVIF/TIFF/GIF/video); convert to JPEG, PNG or WebP");
  return null;
}

const git = (...args) => execFileSync("git", args, { maxBuffer: 1024 ** 3 });
const list = (...args) => git(...args, "-z").toString().split("\0").filter(Boolean);
const staged = () => list("diff", "--cached", "--name-only", "--no-renames", "--diff-filter=AMT");

const args = process.argv.slice(2);
const checking = args[0] === "--check" || args[0] === "--check-all";
const useStaged = args.length === 0 || args[0] === "--check";
if (useStaged || checking) process.chdir(git("rev-parse", "--show-toplevel").toString().trim());
const files = useStaged ? staged() : checking ? list("ls-files") : args;

const problems = [];
for (const file of files) {
  try {
    // Check what will actually be committed, which can differ from the working copy.
    const before = checking ? git("cat-file", "blob", `:${file}`) : readFileSync(file);
    const after = strip(before);
    if (!after || after.equals(before)) continue;
    if (checking) {
      problems.push(`${file}: contains metadata`);
    } else {
      writeFileSync(file, after);
      if (useStaged) git("add", "--", file);
      console.log(`Stripped ${file}`);
    }
  } catch (error) {
    problems.push(`${file}: ${error.message}`);
  }
}

if (problems.length > 0) {
  console.error(`Image metadata problems:\n  ${problems.join("\n  ")}`);
  if (checking) console.error("\nRun `npm run strip-images` to clean staged images, then commit again.");
  process.exit(1);
}
