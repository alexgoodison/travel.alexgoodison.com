"use client";

import { useEffect } from "react";
import type mapboxgl from "mapbox-gl";
import { useMap } from "@/context/map-context";
import visitedCountries from "@/data/visited-countries.json";
import { useCountryLayer } from "@/lib/mapbox/use-country-layer";
import { themeColor, useTheme } from "@/lib/theme";

/** Fills in the visited countries */
export default function ScratchMapLayer() {
  const { map, loaded } = useMap();
  const theme = useTheme();

  useCountryLayer({
    id: "visited-countries",
    codes: visitedCountries,
    fill: "accent",
    line: "bg",
    lineWidth: 0.75,
  });

  // Swap the label colours over the filled countries, so they stay readable
  useEffect(() => {
    if (!map || !loaded || !map.getLayer("country-label")) return;
    const pick = (visited: string, other: string) =>
      [
        "case",
        ["in", ["get", "iso_3166_1"], ["literal", visitedCountries]],
        themeColor(visited),
        themeColor(other),
      ] as mapboxgl.ExpressionSpecification;

    map.setPaintProperty("country-label", "text-color", pick("bg", "muted"));
    map.setPaintProperty(
      "country-label",
      "text-halo-color",
      pick("accent", "land"),
    );

    return () => {
      if (!map.getStyle()) return;
      map.setPaintProperty("country-label", "text-color", themeColor("muted"));
      map.setPaintProperty("country-label", "text-halo-color", themeColor("land"));
    };
  }, [map, loaded, theme]);

  return null;
}
