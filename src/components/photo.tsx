"use client";

import { useMemo, useState } from "react";
import { thumbHashToDataURL } from "thumbhash";
import placeholders from "@/data/image-placeholders.json";

type PhotoProps = {
  src: string;
  alt: string;
  className?: string;
};

type Placeholder = { width: number; height: number; hash: string };

/** Fades in over a blurred preview, which also keeps its space while it loads */
export default function Photo({ src, alt, className = "" }: PhotoProps) {
  const [loaded, setLoaded] = useState(false);
  const placeholder = (placeholders as Record<string, Placeholder>)[src];

  const preview = useMemo(() => {
    if (!placeholder) return undefined;
    const bytes = Uint8Array.from(atob(placeholder.hash), (c) =>
      c.charCodeAt(0),
    );
    return `url(${thumbHashToDataURL(bytes)})`;
  }, [placeholder]);

  return (
    <span
      className={`block shrink-0 overflow-hidden border bg-raised bg-cover ${className}`}
      style={{
        backgroundImage: preview,
        aspectRatio:
          placeholder && `${placeholder.width} / ${placeholder.height}`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        width={placeholder?.width}
        height={placeholder?.height}
        decoding="async"
        // Already in the browser's cache, so there's nothing to fade from
        ref={(img) => {
          if (img?.complete) setLoaded(true);
        }}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`size-full object-cover transition-opacity duration-500 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </span>
  );
}
