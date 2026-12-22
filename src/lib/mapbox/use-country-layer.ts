import { useEffect } from "react";
import { useMap } from "@/context/map-context";
import { countryFilter } from "@/lib/mapbox/country-filter";
import { themeColor, useTheme } from "@/lib/theme";

type CountryLayerOptions = {
  id: string;
  codes: string[];
  /** Colour names from globals.css */
  fill?: string;
  fillOpacity?: number;
  line: string;
  lineWidth?: number;
};

/** Shade and outline countries, underneath the map's labels */
export function useCountryLayer({
  id,
  codes,
  fill,
  fillOpacity = 1,
  line,
  lineWidth = 1,
}: CountryLayerOptions) {
  const { map, loaded } = useMap();
  const theme = useTheme();
  const codeList = codes.join(",");

  useEffect(() => {
    if (!map || !loaded || !codeList) return;

    const fillId = `${id}-fill`;
    const lineId = `${id}-line`;
    const filter = countryFilter(codeList.split(","));
    const firstLabel = map
      .getStyle()
      ?.layers.find((layer) => layer.type === "symbol")?.id;

    map.addSource(id, {
      type: "vector",
      url: "mapbox://mapbox.country-boundaries-v1",
    });
    if (fill) {
      map.addLayer(
        {
          id: fillId,
          type: "fill",
          source: id,
          "source-layer": "country_boundaries",
          filter,
          paint: {
            "fill-color": themeColor(fill),
            "fill-opacity": fillOpacity,
          },
        },
        firstLabel,
      );
    }
    map.addLayer(
      {
        id: lineId,
        type: "line",
        source: id,
        "source-layer": "country_boundaries",
        filter,
        layout: { "line-join": "round" },
        paint: { "line-color": themeColor(line), "line-width": lineWidth },
      },
      firstLabel,
    );

    return () => {
      // The map may already be gone when leaving the page
      if (!map.getStyle()) return;
      if (map.getLayer(fillId)) map.removeLayer(fillId);
      if (map.getLayer(lineId)) map.removeLayer(lineId);
      if (map.getSource(id)) map.removeSource(id);
    };
  }, [map, loaded, theme, id, codeList, fill, fillOpacity, line, lineWidth]);
}
