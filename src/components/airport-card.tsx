"use client";

import { useEffect, useMemo, useState } from "react";
import { useMap } from "@/context/map-context";
import { cities, type CityName, type Coordinate } from "@/data/cities";
import flights from "@/data/flights";
import { airportStats } from "@/lib/airport-stats";

/** Invisible, and bigger than the airports' dots so they're easy to hover */
export const AIRPORTS_LAYER = "airports-hover";

const WIDTH = 248;
const GAP = 14;
const MAX_ROUTES = 3;

const COUNTRY_NAMES = new Intl.DisplayNames(["en"], { type: "region" });

/** Positions are on the page, and `top` is the top of the map */
type Hovered = { name: CityName; x: number; y: number; top: number };

/** Shows stats about the airport under the cursor */
export default function AirportCard({ year }: { year: string }) {
  const { map, loaded } = useMap();
  const [hovered, setHovered] = useState<Hovered | null>(null);

  useEffect(() => {
    if (!map || !loaded) return;

    const names = new Set(
      flights[year].flatMap((f) => [f.originName, f.destinationName]),
    ) as Set<CityName>;
    map.addSource(AIRPORTS_LAYER, {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: [...names].map((name) => ({
          type: "Feature",
          properties: { name },
          geometry: { type: "Point", coordinates: cities[name].coordinates },
        })),
      },
    });
    map.addLayer({
      id: AIRPORTS_LAYER,
      type: "circle",
      source: AIRPORTS_LAYER,
      paint: { "circle-radius": 11, "circle-opacity": 0 },
    });

    const onMove = (e: mapboxgl.MapMouseEvent) => {
      // Some airports are close together, so find the closest
      let closest: Hovered | null = null;
      let closestDistance = Infinity;
      for (const { properties } of e.features ?? []) {
        const name = properties?.name as CityName;
        const [lng, lat] = cities[name].coordinates;
        // The flat map repeats, so use the copy under the cursor
        const copy = Math.round((e.lngLat.lng - lng) / 360) * 360;
        const { x, y } = map.project([lng + copy, lat] as Coordinate);
        const distance = Math.hypot(x - e.point.x, y - e.point.y);
        if (distance < closestDistance) {
          closest = { name, x, y, top: 0 };
          closestDistance = distance;
        }
      }
      if (!closest) return;
      const { left, top } = map.getContainer().getBoundingClientRect();
      const next = {
        name: closest.name,
        x: closest.x + left,
        y: closest.y + top,
        top,
      };
      setHovered((previous) =>
        previous?.name === next.name ? previous : next,
      );
      map.getCanvas().style.cursor = "pointer";
    };
    const hide = () => setHovered(null);
    const onLeave = () => {
      hide();
      map.getCanvas().style.cursor = "";
    };

    map.on("mousemove", AIRPORTS_LAYER, onMove);
    map.on("mouseleave", AIRPORTS_LAYER, onLeave);
    // It would be left behind
    map.on("move", hide);

    return () => {
      map.off("mousemove", AIRPORTS_LAYER, onMove);
      map.off("mouseleave", AIRPORTS_LAYER, onLeave);
      map.off("move", hide);
      hide();
      // Nothing to tidy if the map itself has gone
      if (!map.getStyle()) return;
      map.getCanvas().style.cursor = "";
      if (map.getLayer(AIRPORTS_LAYER)) map.removeLayer(AIRPORTS_LAYER);
      if (map.getSource(AIRPORTS_LAYER)) map.removeSource(AIRPORTS_LAYER);
    };
  }, [map, loaded, year]);

  const name = hovered?.name;
  const stats = useMemo(() => name && airportStats(name, year), [name, year]);
  if (!hovered || !stats) return null;

  const { countryCode } = cities[hovered.name];
  const { departures, arrivals, routes, airlines, allTime, firstYear } = stats;
  const extraRoutes = routes.length - MAX_ROUTES;

  // Open towards the middle, and always stay on screen
  const { innerWidth, innerHeight } = window;
  const left =
    hovered.x > innerWidth / 2 ? hovered.x - GAP - WIDTH : hovered.x + GAP;

  const place = (card: HTMLDivElement | null) => {
    if (!card) return;
    const highest = hovered.top + 8;
    const lowest = innerHeight - card.offsetHeight - 8;
    const above = hovered.y - GAP - card.offsetHeight;
    const below = hovered.y + GAP;
    // On the side towards the middle, if there's room
    const [first, second] =
      hovered.y > innerHeight / 2 ? [above, below] : [below, above];
    const fits = (y: number) => y >= highest && y <= lowest;
    const y = !fits(first) && fits(second) ? second : first;
    card.style.top = `${Math.max(highest, Math.min(y, lowest))}px`;
  };

  return (
    <div
      ref={place}
      className="pointer-events-none fixed z-20 rounded-lg border bg-bg px-4 pt-2.5 pb-4 text-sm shadow-sm"
      style={{
        width: WIDTH,
        left: Math.max(8, Math.min(left, innerWidth - WIDTH - 8)),
      }}
    >
      <div className="flex items-center gap-3">
        {/* Already tiny, so there's nothing for next/image to optimise */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/flags/${countryCode.toLowerCase()}.svg`}
          alt=""
          width={30}
          height={20}
          className="h-5 w-7.5 shrink-0 rounded-xs outline outline-ink/15"
        />
        <div className="min-w-0 leading-snug">
          <p className="text-base font-medium">{hovered.name}</p>
          <p className="text-muted">{COUNTRY_NAMES.of(countryCode)}</p>
        </div>
      </div>

      <p className="label mt-3 border-t border-dashed border-tick pt-2.5">
        In {year}
      </p>
      <dl className="mt-1 grid grid-cols-2">
        {[
          ["Take-offs", departures],
          ["Landings", arrivals],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="label">{label}</dt>
            <dd className="text-xl font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {routes.length > 0 && (
        <>
          <p className="label mt-2.5">Top routes</p>
          <ul>
            {routes.slice(0, MAX_ROUTES).map((route) => (
              <li key={route.name} className="flex justify-between gap-4">
                {route.name}
                <span className="text-muted tabular-nums">×{route.count}</span>
              </li>
            ))}
          </ul>
          {extraRoutes > 0 && (
            <p className="text-muted">and {extraRoutes} more</p>
          )}
        </>
      )}

      {/* Only worth saying once something has been repeated */}
      {airlines[0]?.count > 1 && (
        <>
          <p className="label mt-2.5">Most flown airline</p>
          <p className="flex justify-between gap-4">
            {airlines[0].name}
            <span className="text-muted tabular-nums">
              ×{airlines[0].count}
            </span>
          </p>
        </>
      )}

      {allTime === 0 && <p className="mt-2.5 text-muted">Not flown yet</p>}
      {allTime > departures + arrivals && (
        <p className="mt-2.5 border-t border-dashed border-tick pt-2.5 text-muted">
          {allTime} flights since {firstYear}
        </p>
      )}
    </div>
  );
}
