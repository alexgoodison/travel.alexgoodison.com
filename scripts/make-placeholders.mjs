// Writes the size and a tiny blurred preview (ThumbHash) of every photo in public/travel to
// src/data/image-placeholders.json. Runs before each build; run it yourself after adding
// photos to see their previews in development.
import { readdirSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import sharp from "sharp";
import { rgbaToThumbHash } from "thumbhash";

const OUTPUT = "src/data/image-placeholders.json";

const files = readdirSync("public/travel", { recursive: true })
  .filter((file) => /\.(jpe?g|png|webp)$/i.test(file))
  .map((file) => file.split(sep).join("/"))
  .sort();

const entries = await Promise.all(
  files.map(async (file) => {
    const image = sharp(join("public/travel", file));
    const { width, height, orientation = 1 } = await image.metadata();
    // Orientations from 5 up are stored on their side
    const size = orientation >= 5 ? [height, width] : [width, height];
    const { data, info } = await image
      .rotate()
      .resize(100, 100, { fit: "inside" })
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const hash = rgbaToThumbHash(info.width, info.height, data);
    return [
      `/travel/${file}`,
      {
        width: size[0],
        height: size[1],
        hash: Buffer.from(hash).toString("base64"),
      },
    ];
  }),
);

const lines = entries.map(
  ([src, value]) => `  ${JSON.stringify(src)}: ${JSON.stringify(value)}`,
);
writeFileSync(OUTPUT, `{\n${lines.join(",\n")}\n}\n`);
console.log(`Wrote ${entries.length} photo previews to ${OUTPUT}`);
