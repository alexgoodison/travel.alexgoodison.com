"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { X } from "lucide-react";
import Panel, { PANEL_ID } from "@/components/panel";
import { useMap } from "@/context/map-context";
import { cityToImages } from "@/data/city-images";
import { markersData } from "@/data/travel";
import { isCompact } from "@/lib/layout";

type LocationMarkersProps = {
  /** The city whose photos are open */
  selected: string | null;
  onSelect: (city: string | null) => void;
};

export default function LocationMarkers({
  selected,
  onSelect,
}: LocationMarkersProps) {
  const { map, loaded } = useMap();
  const [dots, setDots] = useState<Record<string, HTMLButtonElement>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!map || !loaded) return;

    const elements: Record<string, HTMLButtonElement> = {};
    const markers = markersData.map(({ text, lng, lat }) => {
      const element = document.createElement("button");
      element.type = "button";
      // Mapbox labels markers as images unless they already have a role
      element.setAttribute("role", "button");
      element.className = "map-dot";
      element.ariaLabel = text;
      element.addEventListener("click", (e) => {
        // Otherwise it also counts as a click on the map, which closes the photos
        e.stopPropagation();
        onSelect(text);
      });
      elements[text] = element;
      return new mapboxgl.Marker({ element }).setLngLat([lng, lat]).addTo(map);
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDots(elements);

    const close = () => onSelect(null);
    map.on("click", close);

    return () => {
      map.off("click", close);
      markers.forEach((marker) => marker.remove());
    };
  }, [map, loaded, onSelect]);

  useEffect(() => {
    for (const [city, element] of Object.entries(dots)) {
      element.ariaPressed = String(city === selected);
    }
    scrollRef.current?.scrollTo({ top: 0, left: 0 });
    if (!map || !selected) return;

    // Move the map only if the panel has opened over the dot
    const panel = document.getElementById(PANEL_ID)?.getBoundingClientRect();
    const dot = dots[selected]?.getBoundingClientRect();
    const city = markersData.find(({ text }) => text === selected);
    if (panel && dot && city) {
      const compact = isCompact();
      if (
        compact
          ? dot.bottom > panel.top
          : dot.right > panel.left && dot.top < panel.bottom
      ) {
        map.easeTo({
          center: [city.lng, city.lat],
          offset: compact ? [0, -panel.height / 2] : [-panel.width / 2, 0],
        });
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSelect(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [map, dots, selected, onSelect]);

  if (!selected) return null;
  const images = cityToImages[selected] ?? [];

  return (
    <Panel
      title={selected}
      actions={
        <>
          <span className="label">
            {images.length} {images.length === 1 ? "photo" : "photos"}
          </span>
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-label="Close photos"
            className="icon-button"
          >
            <X />
          </button>
        </>
      }
    >
      {/* A strip to swipe through, or a column beside the map */}
      <div
        ref={scrollRef}
        tabIndex={0}
        role="group"
        aria-label={`Photos of ${selected}`}
        className="flex min-h-0 snap-x gap-2 overflow-auto overscroll-contain px-5 pb-5 wide:snap-none wide:flex-col wide:gap-4"
      >
        {images.map((src, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={src}
            alt={`${selected}, photo ${index + 1}`}
            className="h-[28dvh] w-auto max-w-none snap-center border bg-raised wide:h-auto wide:w-full"
          />
        ))}
        {images.length === 0 && (
          <p className="font-serif text-lg text-muted">No photos yet.</p>
        )}
      </div>
    </Panel>
  );
}
