import type { Coordinate } from "@/data/cities";
import type { Flight } from "@/data/flight";
import { greatCircle, haversineKm, heading } from "@/lib/geo";

const STEPS = 128;

// A busy year speeds up to fit in about this long
const MAX_FLYING_MS = 100_000;

export type Leg = {
  flight: Flight;
  km: number;
  /** Flown before this leg */
  kmBefore: number;
  durationMs: number;
  path: Coordinate[];
  /** How far along the drawn line each point of the path is, from 0 to 1 */
  lineProgress: number[];
};

export type TourStats = {
  flights: number;
  km: number;
  airports: number;
  countries: number;
  longest: Leg;
  topAirline: { name: string; count: number } | null;
  topAirport: { name: string; count: number };
};

export type Tour = { legs: Leg[]; stats: TourStats };

/**
 * Mapbox measures lines on the flat map, where distances stretch towards the
 * poles, so the trail needs its own progress to end exactly at the plane.
 */
function flatProgress(path: Coordinate[]) {
  const flat = path.map(([lng, lat]) => [
    (lng * Math.PI) / 180,
    Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
  ]);
  const lengths = [0];
  for (let i = 1; i < flat.length; i++) {
    lengths.push(
      lengths[i - 1] +
        Math.hypot(flat[i][0] - flat[i - 1][0], flat[i][1] - flat[i - 1][1]),
    );
  }
  const total = lengths[lengths.length - 1] || 1;
  return lengths.map((length) => length / total);
}

function mostCommon(names: string[]) {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  const [top] = [...counts].sort((a, b) => b[1] - a[1]);
  return top ? { name: top[0], count: top[1] } : null;
}

/** Everything needed to play a year's flights. Needs at least one flight. */
export function buildTour(flights: Flight[]): Tour {
  let km = 0;
  const legs = flights.map((flight): Leg => {
    const path = greatCircle(flight.origin, flight.destination, STEPS);
    const legKm = haversineKm(flight.origin, flight.destination);
    const kmBefore = km;
    km += legKm;
    return {
      flight,
      km: legKm,
      kmBefore,
      // Longer flights take longer, but nowhere near in proportion
      durationMs: 1500 + Math.sqrt(legKm) * 45,
      path,
      lineProgress: flatProgress(path),
    };
  });

  const total = legs.reduce((sum, leg) => sum + leg.durationMs, 0);
  const scale = Math.min(1, MAX_FLYING_MS / total);
  for (const leg of legs) leg.durationMs *= scale;

  const airports = flights.flatMap((f) => [f.originName, f.destinationName]);
  return {
    legs,
    stats: {
      flights: legs.length,
      km,
      airports: new Set(airports).size,
      countries: new Set(flights.map((f) => f.countryCode)).size,
      longest: legs.reduce((a, b) => (b.km > a.km ? b : a)),
      topAirline: mostCommon(flights.map((f) => f.airline).filter(Boolean)),
      topAirport: mostCommon(airports)!,
    },
  };
}

/** Where the plane is, part of the way (0 to 1) through a leg */
export function planeAt(leg: Leg, progress: number) {
  const last = leg.path.length - 1;
  const exact = Math.min(Math.max(progress, 0), 1) * last;
  const i = Math.min(Math.floor(exact), last - 1);
  const rest = exact - i;
  const from = leg.path[i];
  const to = leg.path[i + 1];
  const mix = (a: number, b: number) => a + (b - a) * rest;
  return {
    position: [mix(from[0], to[0]), mix(from[1], to[1])] as Coordinate,
    heading: heading(from, to),
    lineProgress: mix(leg.lineProgress[i], leg.lineProgress[i + 1]),
  };
}
