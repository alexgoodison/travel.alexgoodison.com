"use client";

import { useMemo, useState } from "react";
import { Play } from "lucide-react";
import CollapseButton from "@/components/collapse-button";
import Panel from "@/components/panel";
import RouteArrow from "@/components/route-arrow";
import flightsData from "@/data/flights";
import { haversineKm } from "@/lib/geo";
import { useCountUp } from "@/lib/use-count-up";

type Flight = {
  origin: [number, number];
  destination: [number, number];
  originName: string;
  destinationName: string;
  upcoming?: boolean;
  airline?: string;
};

const FLIGHTS = flightsData as Record<string, Flight[]>;
const YEARS = Object.keys(FLIGHTS).sort((a, b) => b.localeCompare(a));

type FlightListProps = {
  selectedYear: string;
  onYearChange: (year: string) => void;
  hoveredKey: string | null;
  selectedKey: string | null;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
  /** Starts the tour of the selected year */
  onPlay: () => void;
};

// Array order is chronological, so the index uniquely and stably identifies
// a flight (even when the same route is flown more than once in a year).
export function flightKey(
  flight: { originName: string; destinationName: string },
  index: number,
) {
  return `${index}__${flight.originName}__${flight.destinationName}`;
}

export default function FlightList({
  selectedYear,
  onYearChange,
  hoveredKey,
  selectedKey,
  onHover,
  onSelect,
  onPlay,
}: FlightListProps) {
  const flights = useMemo(() => FLIGHTS[selectedYear] || [], [selectedYear]);
  const totalKm = useMemo(
    () =>
      Math.round(
        flights.reduce(
          (sum, f) => sum + haversineKm(f.origin, f.destination),
          0,
        ),
      ),
    [flights],
  );
  const displayKm = useCountUp(totalKm, 1500);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <Panel
      ticket
      title="Itinerary"
      actions={
        <>
          <span className="label mr-3 tabular-nums">
            {flights.length} {flights.length === 1 ? "flight" : "flights"}
          </span>
          <select
            aria-label="Year"
            value={selectedYear}
            onChange={(e) => onYearChange(e.target.value)}
            className="select mr-1 h-8! rounded-md font-mono text-sm"
          >
            {YEARS.map((year) => (
              <option key={year}>{year}</option>
            ))}
          </select>
          <CollapseButton
            collapsed={collapsed}
            onToggle={() => setCollapsed((value) => !value)}
            label="flights"
          />
        </>
      }
      footer={
        <>
          <p className="flex items-center justify-between gap-6 font-mono text-sm tabular-nums">
            <span className="label tracking-[0.12em] uppercase">
              Distance flown
            </span>
            {displayKm.toLocaleString()} km
          </p>
          <button
            type="button"
            onClick={onPlay}
            className="mt-2 mb-1 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent font-medium text-bg hover:opacity-90"
          >
            <Play aria-hidden="true" className="size-4 fill-current" />
            Play {selectedYear} in review
          </button>
        </>
      }
    >
      <ol
        // Start again at the top of the list for each year
        key={selectedYear}
        className={`max-h-[50vh] min-h-0 overflow-y-auto overscroll-contain p-3 wide:block ${
          collapsed ? "hidden" : ""
        }`}
      >
        {flights.map((flight, index) => {
          const key = flightKey(flight, index);
          const isActive = key === hoveredKey || key === selectedKey;
          return (
            <li key={key}>
              <button
                type="button"
                aria-pressed={key === selectedKey}
                onPointerEnter={(e) => {
                  // Touch has no hover, so it would stay highlighted
                  if (e.pointerType === "mouse") onHover(key);
                }}
                onPointerLeave={() => onHover(null)}
                onClick={() => onSelect(key)}
                className={`flex w-full gap-3 rounded-md px-2 py-1.5 text-left font-mono -outline-offset-2 ${
                  isActive ? "bg-raised" : ""
                }`}
              >
                {/* A stop on the timeline, joined to the next one */}
                <span
                  aria-hidden="true"
                  className={`flex flex-col items-center self-stretch pt-1 ${
                    flight.upcoming ? "opacity-50" : ""
                  }`}
                >
                  <span
                    className={`size-2.5 rounded-full border-2 border-accent ${
                      isActive ? "scale-125 bg-accent" : "bg-accent/25"
                    }`}
                  />
                  {index < flights.length - 1 && (
                    <span className="mt-1 w-px flex-1 bg-tick" />
                  )}
                </span>
                <span className="flex-1 pb-1">
                  <span className="block text-sm leading-snug tracking-[0.04em] uppercase">
                    {flight.originName}
                    <RouteArrow />
                    {flight.destinationName}
                  </span>
                  {(flight.airline || flight.upcoming) && (
                    <span className="mt-0.5 block text-[0.6875rem] tracking-[0.12em] text-muted uppercase">
                      {[flight.airline, flight.upcoming && "Upcoming"]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
