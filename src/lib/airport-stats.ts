import flights from "@/data/flights";
import { rank } from "@/lib/rank";

/** What's been flown to and from an airport. Leaves out upcoming flights. */
export function airportStats(name: string, year: string) {
  const at = (y: string) =>
    flights[y].filter(
      (f) =>
        !f.upcoming && (f.originName === name || f.destinationName === name),
    );
  const flown = at(year);
  const departures = flown.filter((f) => f.originName === name).length;
  const years = Object.keys(flights).sort();
  return {
    departures,
    arrivals: flown.length - departures,
    /** The airports at the other end, whichever way they were flown */
    routes: rank(
      flown.map((f) =>
        f.originName === name ? f.destinationName : f.originName,
      ),
    ),
    airlines: rank(flown.map((f) => f.airline).filter(Boolean)),
    allTime: years.reduce((sum, y) => sum + at(y).length, 0),
    firstYear: years.find((y) => at(y).length > 0),
  };
}
