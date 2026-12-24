import type { Coordinate } from "@/data/cities";

const EARTH_RADIUS_KM = 6371;

export const EARTH_CIRCUMFERENCE_KM = 40075;

const toRad = (degrees: number) => (degrees * Math.PI) / 180;
const toDeg = (radians: number) => (radians * 180) / Math.PI;

/** Great-circle distance in km between two [lng, lat] points */
export function haversineKm(a: Coordinate, b: Coordinate) {
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** The difference between two angles, going the short way round */
export function angleDelta(from: number, to: number) {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** Initial compass heading from one point to another, in degrees */
export function heading(a: Coordinate, b: Coordinate) {
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const dLng = toRad(b[0] - a[0]);
  return toDeg(
    Math.atan2(
      Math.sin(dLng) * Math.cos(lat2),
      Math.cos(lat1) * Math.sin(lat2) -
        Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng),
    ),
  );
}

/**
 * Evenly spaced points along the shortest route over the globe. Longitudes carry
 * on past 180, so a route over the date line stays in one piece.
 */
export function greatCircle(a: Coordinate, b: Coordinate, steps: number) {
  const angle = haversineKm(a, b) / EARTH_RADIUS_KM;
  if (angle === 0) return [a, b];

  const [lng1, lat1, lng2, lat2] = [...a, ...b].map(toRad);
  const points: Coordinate[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = Math.sin((1 - i / steps) * angle) / Math.sin(angle);
    const q = Math.sin((i / steps) * angle) / Math.sin(angle);
    const x =
      p * Math.cos(lat1) * Math.cos(lng1) + q * Math.cos(lat2) * Math.cos(lng2);
    const y =
      p * Math.cos(lat1) * Math.sin(lng1) + q * Math.cos(lat2) * Math.sin(lng2);
    const z = p * Math.sin(lat1) + q * Math.sin(lat2);
    const lng = toDeg(Math.atan2(y, x));
    const previous = points.at(-1)?.[0] ?? lng;
    points.push([
      previous + angleDelta(previous, lng),
      toDeg(Math.atan2(z, Math.hypot(x, y))),
    ]);
  }
  return points;
}
