"use client";

import { useEffect, useRef } from "react";
import { useMap } from "@/context/map-context";
import { isCompact } from "@/lib/layout";

export type Projection = "globe" | "mercator";

type MapProjectionProps = {
  projection: Projection;
};

const PROJECTION_VIEWS = {
  globe: { longitude: 4, latitude: 60, zoom: 3.2, pitch: 45, minZoom: 2.5 },
  // Opens on Europe; minZoom is low enough to zoom out to the whole world
  mercator: { longitude: 8, latitude: 49, zoom: 3, pitch: 0, minZoom: 1 },
};

// Slightly wider view so Ireland to Sweden fits across a phone
const COMPACT_VIEW = { longitude: 5, zoom: 2.6 };

export function getProjectionView(projection: Projection) {
  const view = PROJECTION_VIEWS[projection];
  return isCompact() ? { ...view, ...COMPACT_VIEW } : view;
}

export default function MapProjection({ projection }: MapProjectionProps) {
  const { map } = useMap();
  // MapProvider creates the map in the initial projection, so there is nothing
  // to apply until it changes
  const appliedRef = useRef<Projection>(projection);

  useEffect(() => {
    if (!map || appliedRef.current === projection) return;
    appliedRef.current = projection;

    const view = getProjectionView(projection);
    map.setProjection(projection);
    map.setMinZoom(view.minZoom);
    map.easeTo({
      center: [view.longitude, view.latitude],
      zoom: view.zoom,
      pitch: view.pitch,
      bearing: 0,
      duration: 1000,
    });
  }, [map, projection]);

  return null;
}
