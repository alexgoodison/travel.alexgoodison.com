"use client";

import { useEffect, useState } from "react";
import { useMap } from "@/context/map-context";
import mapboxgl from "mapbox-gl";
import * as turf from "@turf/turf";
import flightsData from "@/data/flights";
import { PANEL_ID } from "@/components/panel";
import { AIRPORTS_LAYER } from "@/components/airport-card";
import RouteArrow from "@/components/route-arrow";
import { isCompact } from "@/lib/layout";
import { themeColor, useTheme } from "@/lib/theme";
import { flightKey } from "@/components/flight-list";

/**
 * How far a point is from a line, in Mercator units. These match distances on
 * screen, but aren't fooled by the far side of the globe.
 */
function distanceToPath(point: mapboxgl.LngLat, path: [number, number][]) {
  const p = mapboxgl.MercatorCoordinate.fromLngLat(point.wrap());
  const points = path.map((c) => mapboxgl.MercatorCoordinate.fromLngLat(c));
  let closest = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const along = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    const t = Math.min(Math.max(along || 0, 0), 1);
    closest = Math.min(
      closest,
      Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy),
    );
  }
  return closest;
}

type FlightPathsProps = {
  selectedYear: string;
  hoveredKey: string | null;
  selectedKey: string | null;
  onHoverChange: (key: string | null) => void;
};

export default function FlightPaths({
  selectedYear,
  hoveredKey,
  selectedKey,
  onHoverChange,
}: FlightPathsProps) {
  const { map, loaded } = useMap();
  const theme = useTheme();
  const [tooltip, setTooltip] = useState<{
    show: boolean;
    routes: { origin: string; destination: string; count: number }[];
    x: number;
    y: number;
  }>({
    show: false,
    routes: [],
    x: 0,
    y: 0,
  });

  useEffect(() => {
    // Re-runs when the map loads. isStyleLoaded() is also false while tiles are
    // loading, so it can't be used to tell whether layers can be added.
    if (!map || !loaded) return;

    const addFlightPaths = () => {
      try {
        // Use flight paths from JSON file based on selected year
        type FlightPath = {
          origin: [number, number];
          destination: [number, number];
          originName: string;
          destinationName: string;
          upcoming?: boolean;
          key: string;
        };

        const yearFlights =
          (flightsData as Record<string, any[]>)[selectedYear] || [];
        const flightPaths: FlightPath[] = yearFlights.map(
          (flight: any, index: number) => ({
            origin: flight.origin as [number, number],
            destination: flight.destination as [number, number],
            originName: flight.originName,
            destinationName: flight.destinationName,
            upcoming: flight.upcoming || false,
            key: flightKey(flight, index),
          }),
        );

        // Create GeoJSON features for all flight paths
        const features = flightPaths.map((path: FlightPath) => {
          // Create a simple line from origin to destination
          const line = turf.lineString([path.origin, path.destination]);

          // Calculate distance for creating arc points
          const distance = turf.length(line, { units: "kilometers" });
          const arc: [number, number][] = [];

          // Create curved arc points (great circle)
          const steps = Math.max(50, Math.floor(distance / 100)); // More steps for longer flights
          for (let i = 0; i <= steps; i++) {
            const along = turf.along(line, (distance * i) / steps, {
              units: "kilometers",
            });
            arc.push(along.geometry.coordinates as [number, number]);
          }

          return {
            type: "Feature" as const,
            properties: {
              origin: path.originName,
              destination: path.destinationName,
              upcoming: path.upcoming || false,
              key: path.key,
            },
            geometry: {
              type: "LineString" as const,
              coordinates: arc,
            },
          };
        });

        const geojson: GeoJSON.FeatureCollection = {
          type: "FeatureCollection",
          features,
        };

        // Create points for origins and destinations
        const pointFeatures: GeoJSON.Feature[] = [];
        flightPaths.forEach((path: FlightPath) => {
          // Origin point
          pointFeatures.push({
            type: "Feature",
            properties: {
              type: "origin",
              name: path.originName,
              upcoming: path.upcoming || false,
            },
            geometry: {
              type: "Point",
              coordinates: path.origin,
            },
          });
          // Destination point
          pointFeatures.push({
            type: "Feature",
            properties: {
              type: "destination",
              name: path.destinationName,
              upcoming: path.upcoming || false,
            },
            geometry: {
              type: "Point",
              coordinates: path.destination,
            },
          });
        });

        const pointsGeojson: GeoJSON.FeatureCollection = {
          type: "FeatureCollection",
          features: pointFeatures,
        };

        // Remove existing sources and layers if they exist
        if (map.getLayer("flight-paths-hover")) {
          map.removeLayer("flight-paths-hover");
        }
        if (map.getLayer("flight-paths-highlight")) {
          map.removeLayer("flight-paths-highlight");
        }
        if (map.getLayer("flight-paths")) {
          map.removeLayer("flight-paths");
        }
        if (map.getSource("flight-paths")) {
          map.removeSource("flight-paths");
        }
        if (map.getLayer("flight-path-points")) {
          map.removeLayer("flight-path-points");
        }
        if (map.getSource("flight-path-points")) {
          map.removeSource("flight-path-points");
        }

        // Add line source
        map.addSource("flight-paths", {
          type: "geojson",
          data: geojson,
        });

        // Add points source
        map.addSource("flight-path-points", {
          type: "geojson",
          data: pointsGeojson,
        });

        // Add invisible wider line layer for easier hover detection
        map.addLayer({
          id: "flight-paths-hover",
          type: "line",
          source: "flight-paths",
          layout: {
            "line-join": "round",
            "line-cap": "round",
          },
          paint: {
            "line-color": "transparent",
            "line-width": 18, // Wide invisible line for hover
            "line-opacity": 0,
          },
        });

        // Add visible line layer with conditional color based on upcoming status
        map.addLayer({
          id: "flight-paths",
          type: "line",
          source: "flight-paths",
          layout: {
            "line-join": "round",
            "line-cap": "round",
          },
          paint: {
            "line-color": themeColor("accent"),
            "line-width": 1.75,
            // Fainter until flown
            "line-opacity": ["case", ["get", "upcoming"], 0.4, 0.8],
          },
        });

        // Add highlight layer (emphasizes hovered/selected route)
        map.addLayer({
          id: "flight-paths-highlight",
          type: "line",
          source: "flight-paths",
          layout: {
            "line-join": "round",
            "line-cap": "round",
          },
          filter: ["in", ["get", "key"], ["literal", []]],
          paint: {
            "line-color": themeColor("ink"),
            "line-width": 3,
            "line-opacity": 1,
          },
        });

        // Add circle layer for points with conditional color
        map.addLayer({
          id: "flight-path-points",
          type: "circle",
          source: "flight-path-points",
          paint: {
            "circle-radius": 4,
            "circle-color": themeColor("accent"),
            "circle-stroke-width": 1.5,
            "circle-stroke-color": themeColor("bg"),
            "circle-opacity": 1,
          },
        });

        // Add hover event listeners for tooltips on flight paths (routes)
        // Chronological order of each flight (array order is chronological).
        const orderByKey = new Map<string, number>(
          flightPaths.map((p, i) => [p.key, i]),
        );

        // Flights between the same two airports share a line, either way round
        const pathByAirports = new Map<string, [number, number][]>();
        const airportsOf = (origin: string, destination: string) =>
          [origin, destination].sort().join("__");
        for (const { properties, geometry } of features) {
          const airports = airportsOf(
            properties.origin,
            properties.destination,
          );
          if (!pathByAirports.has(airports)) {
            pathByAirports.set(airports, geometry.coordinates);
          }
        }

        const handlePathMouseMove = (e: mapboxgl.MapLayerMouseEvent) => {
          if (!e.features || e.features.length === 0) return;

          // Airports have their own card, and lots of routes meet at them
          if (
            map.getLayer(AIRPORTS_LAYER) &&
            map.queryRenderedFeatures(e.point, { layers: [AIRPORTS_LAYER] })
              .length > 0
          ) {
            handlePathMouseLeave();
            return;
          }

          // Lines close together are all under the cursor, so find the closest
          let closest = "";
          let closestDistance = Infinity;
          const nearby = new Set(
            e.features.map(({ properties }) =>
              airportsOf(properties?.origin, properties?.destination),
            ),
          );
          for (const airports of nearby) {
            const path = pathByAirports.get(airports);
            const distance = path ? distanceToPath(e.lngLat, path) : Infinity;
            if (distance < closestDistance) {
              closest = airports;
              closestDistance = distance;
            }
          }

          // Collect every flight on that line (reversed routes overlap),
          // deduping by key so each journey appears once.
          const seen = new Set<string>();
          const routes: {
            origin: string;
            destination: string;
            key: string;
          }[] = [];
          for (const feature of e.features) {
            const { origin, destination } = feature.properties ?? {};
            if (airportsOf(origin, destination) !== closest) continue;
            const key = (feature.properties?.key as string) || "";
            if (key) {
              if (seen.has(key)) continue;
              seen.add(key);
            }
            routes.push({
              origin: feature.properties?.origin || "Unknown",
              destination: feature.properties?.destination || "Unknown",
              key,
            });
          }

          // Oldest flight first, based on chronological array order.
          routes.sort(
            (a, b) =>
              (orderByKey.get(a.key) ?? Infinity) -
              (orderByKey.get(b.key) ?? Infinity),
          );

          // One line per route, counting the times it was flown that way
          const grouped = new Map<
            string,
            { origin: string; destination: string; count: number }
          >();
          for (const { origin, destination } of routes) {
            const id = `${origin}__${destination}`;
            const group = grouped.get(id);
            if (group) group.count += 1;
            else grouped.set(id, { origin, destination, count: 1 });
          }

          const canvasRect = map.getCanvasContainer().getBoundingClientRect();
          setTooltip({
            show: true,
            routes: [...grouped.values()],
            x: e.point.x + canvasRect.left,
            y: e.point.y + canvasRect.top,
          });

          onHoverChange(routes[0]?.key || null);
          map.getCanvas().style.cursor = "pointer";
        };

        const handlePathMouseLeave = () => {
          setTooltip({
            show: false,
            routes: [],
            x: 0,
            y: 0,
          });
          onHoverChange(null);
          map.getCanvas().style.cursor = "";
        };

        // Use the wider hover layer for easier interaction
        map.on("mousemove", "flight-paths-hover", handlePathMouseMove);
        map.on("mouseleave", "flight-paths-hover", handlePathMouseLeave);

        // Store handlers for cleanup
        (map as any)._flightPathHandlers = {
          pathMousemove: handlePathMouseMove,
          pathMouseleave: handlePathMouseLeave,
        };
      } catch (e) {
        console.warn("Error adding flight paths:", e);
      }
    };

    addFlightPaths();

    return () => {
      if (map.getStyle()) {
        try {
          // Remove event listeners
          const handlers = (map as any)._flightPathHandlers;
          if (handlers) {
            map.off("mousemove", "flight-paths-hover", handlers.pathMousemove);
            map.off(
              "mouseleave",
              "flight-paths-hover",
              handlers.pathMouseleave,
            );
            delete (map as any)._flightPathHandlers;
          }

          if (map.getLayer("flight-paths-hover")) {
            map.removeLayer("flight-paths-hover");
          }
          if (map.getLayer("flight-paths-highlight")) {
            map.removeLayer("flight-paths-highlight");
          }
          if (map.getLayer("flight-paths")) {
            map.removeLayer("flight-paths");
          }
          if (map.getSource("flight-paths")) {
            map.removeSource("flight-paths");
          }
          if (map.getLayer("flight-path-points")) {
            map.removeLayer("flight-path-points");
          }
          if (map.getSource("flight-path-points")) {
            map.removeSource("flight-path-points");
          }
        } catch (e) {
          console.warn("Error cleaning up flight paths:", e);
        }
      }
      setTooltip({
        show: false,
        routes: [],
        x: 0,
        y: 0,
      });
    };
  }, [map, loaded, theme, selectedYear]);

  // Update the highlight layer when hovered/selected route changes
  useEffect(() => {
    if (!map) return;
    const keys = [selectedKey, hoveredKey].filter(Boolean) as string[];
    try {
      if (map.getLayer("flight-paths-highlight")) {
        map.setFilter("flight-paths-highlight", [
          "in",
          ["get", "key"],
          ["literal", keys],
        ]);
      }
    } catch (e) {
      console.warn("Error updating flight highlight:", e);
    }
  }, [map, loaded, theme, selectedYear, hoveredKey, selectedKey]);

  // Fly the camera to the selected route
  useEffect(() => {
    if (!map || !selectedKey) return;
    const yearFlights =
      (flightsData as Record<string, any[]>)[selectedYear] || [];
    const flight = yearFlights.find(
      (f: any, index: number) => flightKey(f, index) === selectedKey,
    );
    if (!flight) return;

    const origin = flight.origin as [number, number];
    const destination = flight.destination as [number, number];
    const sw: [number, number] = [
      Math.min(origin[0], destination[0]),
      Math.min(origin[1], destination[1]),
    ];
    const ne: [number, number] = [
      Math.max(origin[0], destination[0]),
      Math.max(origin[1], destination[1]),
    ];

    // Keep the route clear of the panel, wherever it is
    const { clientWidth, clientHeight } = map.getContainer();
    const container = map.getContainer().getBoundingClientRect();
    const panel = document.getElementById(PANEL_ID)?.getBoundingClientRect();
    const gap = Math.min(80, clientWidth * 0.1, clientHeight * 0.1);
    const padding = { top: gap, bottom: gap, left: gap, right: gap };
    if (panel && isCompact()) padding.bottom += container.bottom - panel.top;
    else if (panel) padding.right += container.right - panel.left;

    try {
      map.fitBounds([sw, ne], {
        padding,
        maxZoom: 5,
        duration: 1400,
      });
    } catch (e) {
      console.warn("Error flying to flight:", e);
    }
  }, [map, selectedYear, selectedKey]);

  return (
    <>
      {tooltip.show && tooltip.routes.length > 0 && (
        <div
          className="pointer-events-none fixed z-20 flex flex-col gap-0.5 border bg-bg px-2.5 py-1.5 text-sm font-medium"
          style={{
            left: `${tooltip.x + 10}px`,
            top: `${tooltip.y - 10}px`,
            // Open towards the middle so it can't run off the screen edge
            transform:
              tooltip.x > window.innerWidth / 2
                ? "translate(calc(-100% - 20px), -100%)"
                : "translateY(-100%)",
          }}
        >
          {tooltip.routes.map(({ origin, destination, count }) => (
            <div
              key={`${origin}__${destination}`}
              className="flex justify-between gap-4"
            >
              <span>
                {origin}
                <RouteArrow />
                {destination}
              </span>
              {count > 1 && (
                <span className="text-muted tabular-nums">×{count}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
