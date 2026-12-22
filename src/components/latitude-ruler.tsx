"use client";

import { useEffect, useRef } from "react";
import { useMap } from "@/context/map-context";

// Every 5 degrees, with a longer mark every 30
const TICKS = Array.from({ length: 37 }, (_, i) => 90 - i * 5);

/** The gauge from alexgoodison.com, showing the latitude of the map's centre */
export default function LatitudeRuler() {
  const { map } = useMap();
  const markerRef = useRef<HTMLDivElement>(null);
  const readingRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!map) return;
    const update = () => {
      const { lat } = map.getCenter();
      if (markerRef.current) {
        markerRef.current.style.top = `${((90 - lat) / 180) * 100}%`;
      }
      if (readingRef.current) {
        readingRef.current.textContent = `${Math.abs(lat).toFixed(1)}°${lat < 0 ? "S" : "N"}`;
      }
    };
    update();
    map.on("move", update);
    return () => {
      map.off("move", update);
    };
  }, [map]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-12 right-0 z-10 hidden w-16 lg:block"
    >
      {TICKS.map((lat) => (
        <i
          key={lat}
          className={`absolute right-4 h-px ${
            lat % 30 === 0 ? "w-4 bg-ink" : "w-2 bg-tick"
          }`}
          style={{ top: `${((90 - lat) / 180) * 100}%` }}
        />
      ))}
      <div ref={markerRef} className="absolute right-4 h-px w-5 bg-accent">
        <span
          ref={readingRef}
          className="absolute top-1/2 right-[26px] -translate-y-1/2 bg-bg px-1 font-mono text-xs whitespace-nowrap text-accent"
        />
      </div>
    </div>
  );
}
