"use client";

import React, { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MapContext } from "@/context/map-context";
import { isCompact } from "@/lib/layout";
import { applyMapTheme } from "@/lib/mapbox/map-theme";
import { useTheme } from "@/lib/theme";

type MapProviderProps = {
  mapContainerRef: React.RefObject<HTMLDivElement | null>;
  initialViewState: {
    longitude: number;
    latitude: number;
    zoom: number;
    pitch?: number;
    minZoom?: number;
  };
  initialProjection?: "globe" | "mercator";
  children?: React.ReactNode;
};

export default function MapProvider({
  mapContainerRef,
  initialViewState,
  initialProjection = "globe",
  children,
}: MapProviderProps) {
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [map, setMap] = useState<mapboxgl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (!token) {
      console.error("NEXT_PUBLIC_MAPBOX_TOKEN is not set");
      return;
    }

    const styleId = process.env.NEXT_PUBLIC_MAPBOX_STYLE_ID;
    if (!styleId) {
      console.error("NEXT_PUBLIC_MAPBOX_STYLE_ID is not set");
      return;
    }

    mapboxgl.accessToken = token;

    const mapInstance = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: styleId,
      center: [initialViewState.longitude, initialViewState.latitude],
      zoom: initialViewState.zoom,
      pitch: initialViewState.pitch ?? 0,
      minZoom: initialViewState.minZoom ?? 2.5,
      attributionControl: false,
      // Wherever the panels won't cover it
      logoPosition: isCompact() ? "top-left" : "bottom-left",
      projection: initialProjection,
    });

    mapRef.current = mapInstance;
    setMap(mapInstance);

    // Recolour before the first draw, so the original style never shows
    mapInstance.once("style.load", () => applyMapTheme(mapInstance));

    mapInstance.on("load", () => {
      setLoaded(true);
    });

    return () => {
      if (mapInstance) {
        mapInstance.remove();
        mapRef.current = null;
        setMap(null);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapContainerRef]);

  return (
    <MapContext.Provider value={{ map, loaded }}>
      <MapTheme map={loaded ? map : null} />
      {children}
      {!loaded && (
        <div className="label absolute inset-0 z-20 flex items-center justify-center bg-bg">
          Loading map…
        </div>
      )}
    </MapContext.Provider>
  );
}

/** Rendered before the map's children, so their colours go on top of the theme */
function MapTheme({ map }: { map: mapboxgl.Map | null }) {
  const theme = useTheme();

  useEffect(() => {
    if (map) applyMapTheme(map);
  }, [map, theme]);

  return null;
}
