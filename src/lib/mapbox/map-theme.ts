import type mapboxgl from "mapbox-gl";
import { themeColor } from "@/lib/theme";

// Terrain shading and rivers, which clutter the plain look
const HIDDEN_LAYERS = [
  "landcover",
  "landuse",
  "national-park",
  "hillshade",
  "water-shadow",
  "water-depth",
  "waterway",
  "waterway-shadow",
];

const DOT_IMAGE = "land-dots";

/**
 * A tile of land with one dot in the middle, drawn at 2x. Kept small, as Mapbox
 * stretches it to as much as double between zoom levels.
 */
function dotTile(land: string, dot: string) {
  const size = 10;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = land;
  context.fillRect(0, 0, size, size);
  context.fillStyle = dot;
  context.beginPath();
  context.arc(size / 2, size / 2, 1.6, 0, Math.PI * 2);
  context.fill();
  return context.getImageData(0, 0, size, size);
}

/** Recolour the Mapbox style to match the site's current theme */
export function applyMapTheme(map: mapboxgl.Map) {
  const sea = themeColor("sea");
  const land = themeColor("land");
  const muted = themeColor("muted");

  const tile = dotTile(land, themeColor("land-dot"));
  if (map.hasImage(DOT_IMAGE)) map.updateImage(DOT_IMAGE, tile);
  else map.addImage(DOT_IMAGE, tile, { pixelRatio: 2 });

  for (const layer of map.getStyle()?.layers ?? []) {
    const { id } = layer;
    if (HIDDEN_LAYERS.includes(id)) {
      map.setLayoutProperty(id, "visibility", "none");
    } else if (id === "land") {
      map.setPaintProperty(id, "background-color", land);
      map.setPaintProperty(id, "background-pattern", DOT_IMAGE);
    } else if (id === "water") {
      map.setPaintProperty(id, "fill-color", sea);
    } else if (id.startsWith("land-structure")) {
      map.setPaintProperty(id, `${layer.type}-color` as "fill-color", land);
    } else if (id === "building-extrusion") {
      map.setPaintProperty(id, "fill-extrusion-color", themeColor("line"));
    } else if (id.startsWith("admin-") && id.endsWith("-bg")) {
      map.setPaintProperty(id, "line-opacity", 0);
    } else if (id.startsWith("admin-")) {
      map.setPaintProperty(
        id,
        "line-color",
        themeColor(id.startsWith("admin-0") ? "tick" : "line"),
      );
    } else if (layer.type === "symbol" && layer.source === "composite") {
      map.setPaintProperty(id, "text-color", muted);
      map.setPaintProperty(id, "text-halo-color", id.startsWith("water") ? sea : land);
    }
  }

  // No stars or glow; the globe sits on a slightly raised background
  map.setFog({
    color: sea,
    "high-color": themeColor("raised"),
    "space-color": themeColor("raised"),
    "horizon-blend": 0.005,
    "star-intensity": 0,
  });
}
