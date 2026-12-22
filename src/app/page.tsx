"use client";

import { useEffect, useRef, useState } from "react";
import MapProvider from "@/lib/mapbox/provider";
import LocationMarkers from "@/components/location-markers";
import FlightPaths from "@/components/flight-paths";
import ScratchMapLayer from "@/components/scratch-map-layer";
import ScratchMapCounter from "@/components/scratch-map-counter";
import MapProjection, {
  getProjectionView,
  type Projection,
} from "@/components/map-projection";
import FlightList from "@/components/flight-list";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plane, Map, Images, Gamepad2, Globe } from "lucide-react";
import { useRouter } from "next/navigation";

const DEFAULT_PROJECTION: Projection = "mercator";

type ViewMode = "gallery" | "scratch-map" | "flights";

export default function Home() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const [viewMode, setViewMode] = useState<ViewMode>("gallery");
  const [projection, setProjection] = useState<Projection>(DEFAULT_PROJECTION);
  const [selectedYear, setSelectedYear] = useState<string>("2026");
  const [hoveredFlightKey, setHoveredFlightKey] = useState<string | null>(null);
  const [selectedFlightKey, setSelectedFlightKey] = useState<string | null>(
    null,
  );

  const isGlobe = projection === "globe";
  const projectionLabel = isGlobe ? "Switch to flat map" : "Switch to globe";

  const handleTabChange = (value: string) => {
    if (value === "game") {
      router.push("/game");
    } else {
      setViewMode(value as ViewMode);
    }
  };

  // Clear flight selection when leaving the flights tab or switching year
  useEffect(() => {
    setHoveredFlightKey(null);
    setSelectedFlightKey(null);
  }, [selectedYear, viewMode]);

  return (
    <div className="w-full h-dvh relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 z-10 pointer-events-none">
        {/* Mode Tabs */}
        <div className="p-3 md:p-6 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 *:pointer-events-auto md:max-w-[calc(100%-308px)]">
            <Tabs
              value={viewMode}
              onValueChange={handleTabChange}
              className="w-auto"
            >
              <TabsList className="max-md:h-11! bg-black/40 backdrop-blur-sm border border-white/20">
                <TabsTrigger
                  value="gallery"
                  className="max-md:px-1.5 max-[359px]:text-xs text-white/80 hover:text-white data-[state=active]:bg-white/20 data-[state=active]:text-white"
                >
                  <Images className="h-4 w-4 max-md:hidden" />
                  Gallery
                </TabsTrigger>
                <TabsTrigger
                  value="scratch-map"
                  className="max-md:px-1.5 max-[359px]:text-xs text-white/80 hover:text-white data-[state=active]:bg-white/20 data-[state=active]:text-white"
                >
                  <Map className="h-4 w-4 max-md:hidden" />
                  Scratch Map
                </TabsTrigger>
                <TabsTrigger
                  value="flights"
                  className="max-md:px-1.5 max-[359px]:text-xs text-white/80 hover:text-white data-[state=active]:bg-white/20 data-[state=active]:text-white"
                >
                  <Plane className="h-4 w-4 max-md:hidden" />
                  Flights
                </TabsTrigger>
                <TabsTrigger
                  value="game"
                  className="max-md:px-1.5 max-[359px]:text-xs text-white/80 hover:text-white data-[state=active]:bg-white/20 data-[state=active]:text-white"
                >
                  <Gamepad2 className="h-4 w-4 max-md:hidden" />
                  Game
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <button
              type="button"
              onClick={() => setProjection(isGlobe ? "mercator" : "globe")}
              aria-label={projectionLabel}
              title={projectionLabel}
              className="flex size-9 max-md:size-11 cursor-pointer items-center justify-center rounded-lg bg-black/40 backdrop-blur-sm border border-white/20 text-white/80 outline-none transition-colors hover:text-white hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/50"
            >
              {isGlobe ? (
                <Map className="h-4 w-4" />
              ) : (
                <Globe className="h-4 w-4" />
              )}
            </button>

            {viewMode === "flights" && (
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="h-9! max-md:h-11! w-[120px] bg-black/40! backdrop-blur-sm border-white/20! text-white/80 hover:text-white data-placeholder:text-white/80 px-2 py-1 [&_svg]:text-white/80">
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent className="bg-black/40 backdrop-blur-sm border border-white/20">
                  <SelectItem
                    value="2026"
                    className="text-white/80 hover:text-white hover:bg-white/20 focus:bg-white/20"
                  >
                    2026
                  </SelectItem>
                  <SelectItem
                    value="2025"
                    className="text-white/80 hover:text-white hover:bg-white/20 focus:bg-white/20"
                  >
                    2025
                  </SelectItem>
                  <SelectItem
                    value="2024"
                    className="text-white/80 hover:text-white hover:bg-white/20 focus:bg-white/20"
                  >
                    2024
                  </SelectItem>
                  <SelectItem
                    value="2023"
                    className="text-white/80 hover:text-white hover:bg-white/20 focus:bg-white/20"
                  >
                    2023
                  </SelectItem>
                  <SelectItem
                    value="2022"
                    className="text-white/80 hover:text-white hover:bg-white/20 focus:bg-white/20"
                  >
                    2022
                  </SelectItem>
                  <SelectItem
                    value="2021"
                    className="text-white/80 hover:text-white hover:bg-white/20 focus:bg-white/20"
                  >
                    2021
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>

          <ScratchMapCounter active={viewMode === "scratch-map"} />
        </div>
      </div>

      <FlightList
        active={viewMode === "flights"}
        selectedYear={selectedYear}
        hoveredKey={hoveredFlightKey}
        selectedKey={selectedFlightKey}
        onHover={setHoveredFlightKey}
        onSelect={(key) =>
          setSelectedFlightKey((prev) => (prev === key ? null : key))
        }
      />

      {/* Map - full screen container */}
      <div
        id="map-container"
        ref={mapContainerRef}
        className="absolute inset-0 w-full h-full"
      />
      <MapProvider
        mapContainerRef={mapContainerRef}
        initialViewState={getProjectionView(DEFAULT_PROJECTION)}
        initialProjection={DEFAULT_PROJECTION}
      >
        <MapProjection projection={projection} />
        <LocationMarkers viewMode={viewMode} />
        <FlightPaths
          viewMode={viewMode}
          selectedYear={selectedYear}
          hoveredKey={hoveredFlightKey}
          selectedKey={selectedFlightKey}
          onHoverChange={setHoveredFlightKey}
        />
        <ScratchMapLayer viewMode={viewMode} />
      </MapProvider>
    </div>
  );
}
