"use client";

import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Globe, Map } from "lucide-react";
import AirportCard from "@/components/airport-card";
import CountriesPanel from "@/components/countries-panel";
import FlightList from "@/components/flight-list";
import FlightPaths from "@/components/flight-paths";
import FlightTour from "@/components/flight-tour";
import LatitudeRuler from "@/components/latitude-ruler";
import LocationMarkers from "@/components/location-markers";
import MapProjection, {
  getProjectionView,
  type Projection,
} from "@/components/map-projection";
import ScratchMapLayer from "@/components/scratch-map-layer";
import SiteNav from "@/components/site-nav";
import flights from "@/data/flights";
import MapProvider from "@/lib/mapbox/provider";

const DEFAULT_PROJECTION: Projection = "mercator";

const VIEWS = ["gallery", "scratch-map", "flights"];

export default function Page() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}

function Home() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const param = useSearchParams().get("view") ?? "";
  const view = VIEWS.includes(param) ? param : "gallery";
  const [projection, setProjection] = useState<Projection>(DEFAULT_PROJECTION);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);

  const [touring, setTouring] = useState(false);
  // Leaving the page ends the tour
  if (touring && view !== "flights") setTouring(false);

  const isGlobe = projection === "globe";
  const projectionLabel = isGlobe ? "Switch to flat map" : "Switch to globe";

  return (
    <div className="flex h-dvh flex-col overflow-hidden wide:flex-row">
      <SiteNav active={view}>
        {/* The tour is always on the globe */}
        {!touring && (
          <button
            type="button"
            onClick={() => setProjection(isGlobe ? "mercator" : "globe")}
            aria-label={projectionLabel}
            title={projectionLabel}
            className="icon-button"
          >
            {isGlobe ? <Map /> : <Globe />}
          </button>
        )}
      </SiteNav>

      <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
        <div
          id="map-container"
          ref={mapContainerRef}
          className="absolute! inset-0"
        />
        <MapProvider
          mapContainerRef={mapContainerRef}
          initialViewState={getProjectionView(DEFAULT_PROJECTION)}
          initialProjection={DEFAULT_PROJECTION}
        >
          <MapProjection projection={projection} />
          {/* Only when there's no panel in its place */}
          {view === "gallery" && !selectedCity && <LatitudeRuler />}
          {view === "gallery" && (
            <LocationMarkers
              selected={selectedCity}
              onSelect={setSelectedCity}
            />
          )}
          {view === "scratch-map" && (
            <>
              <ScratchMapLayer />
              <CountriesPanel />
            </>
          )}
          {view === "flights" && (
            <Flights
              projection={projection}
              touring={touring}
              onTouringChange={setTouring}
            />
          )}
        </MapProvider>
      </main>
    </div>
  );
}

/** The flight list and its routes, which highlight together */
function Flights({
  projection,
  touring,
  onTouringChange,
}: {
  projection: Projection;
  touring: boolean;
  onTouringChange: (touring: boolean) => void;
}) {
  const [selectedYear, setSelectedYear] = useState("2026");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const flown = useMemo(
    () => flights[selectedYear].filter((flight) => !flight.upcoming),
    [selectedYear],
  );
  const endTour = useCallback(() => onTouringChange(false), [onTouringChange]);

  if (touring && flown.length > 0) {
    return (
      <FlightTour
        year={selectedYear}
        flights={flown}
        projection={projection}
        onClose={endTour}
      />
    );
  }

  return (
    <>
      <FlightPaths
        selectedYear={selectedYear}
        hoveredKey={hoveredKey}
        selectedKey={selectedKey}
        onHoverChange={setHoveredKey}
      />
      <AirportCard year={selectedYear} />
      <FlightList
        selectedYear={selectedYear}
        onYearChange={(year) => {
          setSelectedYear(year);
          setHoveredKey(null);
          setSelectedKey(null);
        }}
        hoveredKey={hoveredKey}
        selectedKey={selectedKey}
        onHover={setHoveredKey}
        onSelect={(key) =>
          setSelectedKey((prev) => (prev === key ? null : key))
        }
        onPlay={() => {
          setHoveredKey(null);
          setSelectedKey(null);
          onTouringChange(true);
        }}
      />
    </>
  );
}
