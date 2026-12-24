"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plane,
  RotateCcw,
  X,
} from "lucide-react";
import AirlineLogo from "@/components/airline-logo";
import {
  getProjectionView,
  type Projection,
} from "@/components/map-projection";
import RouteArrow from "@/components/route-arrow";
import { useMap } from "@/context/map-context";
import type { Coordinate } from "@/data/cities";
import type { Flight } from "@/data/flight";
import {
  buildTour,
  planeAt,
  type Tour,
  type TourStats,
} from "@/lib/flight-tour";
import { angleDelta, EARTH_CIRCUMFERENCE_KM, haversineKm } from "@/lib/geo";
import { isCompact } from "@/lib/layout";
import { themeColor, useTheme } from "@/lib/theme";
import { useCountUp } from "@/lib/use-count-up";

type FlightTourProps = {
  year: string;
  flights: Flight[];
  /** The projection to go back to afterwards */
  projection: Projection;
  onClose: () => void;
};

const INTRO = -1;
const INTRO_MS = 3200;
// Between flights, to turn round or get to another airport
const GROUND_MS = 450;
// After the last landing, before the summary
const FINAL_MS = 900;

const ROUTES = "tour-routes";
const TRAIL = "tour-trail";
const STOPS = "tour-stops";

const CARD = "rounded-lg border bg-bg/85 shadow-sm backdrop-blur-md";

const PLANE_PATH =
  "M32 3C35 3 36 9 36 14V24L60 40V45L36 37V51L44 57V61L32 58L20 61V57L28 51V37L4 45V40L28 24V14C28 9 29 3 32 3Z";

const PLANE_HTML = `
  <svg class="tour-plane-shadow" viewBox="0 0 64 64"><path d="${PLANE_PATH}" /></svg>
  <svg class="tour-plane-body" viewBox="0 0 64 64"><path d="${PLANE_PATH}" /></svg>`;

const smooth = (t: number) => t * t * (3 - 2 * t);

type Camera = {
  center: Coordinate;
  zoom: number;
  pitch: number;
  bearing: number;
  bottom: number;
  right: number;
};

/** The parts of the tour drawn on the map, moved on every frame */
function createScene(map: mapboxgl.Map, { legs }: Tour) {
  const compact = isCompact();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  map.addSource(ROUTES, {
    type: "geojson",
    lineMetrics: true,
    data: {
      type: "FeatureCollection",
      features: legs.map((leg, id) => ({
        type: "Feature",
        id,
        properties: {},
        geometry: { type: "LineString", coordinates: leg.path },
      })),
    },
  });
  map.addSource(STOPS, {
    type: "geojson",
    data: {
      type: "FeatureCollection",
      // Each flight's origin, then its destination
      features: legs.flatMap(({ flight }, i) =>
        [flight.origin, flight.destination].map((coordinates, end) => ({
          type: "Feature" as const,
          id: i * 2 + end,
          properties: {},
          geometry: { type: "Point" as const, coordinates },
        })),
      ),
    },
  });

  const shownIf = (state: string, opacity: number) =>
    [
      "case",
      ["boolean", ["feature-state", state], false],
      opacity,
      0,
    ] as mapboxgl.ExpressionSpecification;

  map.addLayer({
    id: ROUTES,
    type: "line",
    source: ROUTES,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-width": 1.5, "line-opacity": shownIf("flown", 0.45) },
  });
  map.addLayer({
    id: TRAIL,
    type: "line",
    source: ROUTES,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-width": 3,
      "line-opacity": shownIf("current", 1),
      "line-trim-offset": [0, 1],
    },
  });
  map.addLayer({
    id: STOPS,
    type: "circle",
    source: STOPS,
    paint: {
      "circle-radius": 4,
      "circle-stroke-width": 1.5,
      "circle-opacity": shownIf("visited", 1),
      "circle-stroke-opacity": shownIf("visited", 1),
    },
  });

  const element = document.createElement("div");
  element.className = "tour-plane";
  element.setAttribute("aria-hidden", "true");
  element.innerHTML = PLANE_HTML;
  const [shadow, body] = element.querySelectorAll("svg");
  const marker = new mapboxgl.Marker({
    element,
    pitchAlignment: "map",
    rotationAlignment: "map",
  })
    .setLngLat(legs[0].path[0])
    .addTo(map);

  let camera: Camera = readCamera();
  let visited = -1;

  function readCamera(): Camera {
    const { lng, lat } = map.getCenter();
    const { bottom = 0, right = 0 } = map.getPadding();
    return {
      center: [lng, lat],
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      bearing: map.getBearing(),
      bottom,
      right,
    };
  }

  /** Ease the camera towards where it should be, so nothing ever jumps */
  function follow(target: Camera, dt: number) {
    const k = still ? 1 : 1 - Math.exp(-dt / 380);
    const mix = (a: number, b: number) => a + (b - a) * k;
    camera = {
      center: [
        camera.center[0] + angleDelta(camera.center[0], target.center[0]) * k,
        mix(camera.center[1], target.center[1]),
      ],
      zoom: mix(camera.zoom, target.zoom),
      pitch: mix(camera.pitch, target.pitch),
      bearing: mix(camera.bearing, target.bearing),
      bottom: mix(camera.bottom, target.bottom),
      right: mix(camera.right, target.right),
    };
    // Mapbox can fail with a tilt that's nearly, but not quite, zero
    if (target.pitch === 0 && camera.pitch < 0.1) camera.pitch = 0;
    const { bottom, right, ...view } = camera;
    map.jumpTo({ ...view, padding: { top: 0, left: 0, bottom, right } });
  }

  function movePlane(
    position: Coordinate,
    rotation: number,
    altitude: number,
    opacity: number,
  ) {
    marker.setLngLat(position).setRotation(rotation);
    element.style.setProperty("--plane-opacity", String(opacity));
    body.style.transform = `scale(${0.75 + altitude * 0.4})`;
    // Always falls the same way on screen, whichever way the plane points
    const angle = (-rotation * Math.PI) / 180;
    const [x, y] = [altitude * 9, altitude * 14];
    shadow.style.transform = `translate(${x * Math.cos(angle) - y * Math.sin(angle)}px, ${x * Math.sin(angle) + y * Math.cos(angle)}px) scale(0.75)`;
  }

  return {
    /** Mark the flights before `step` as flown */
    setStep(step: number) {
      legs.forEach((_, id) =>
        map.setFeatureState(
          { source: ROUTES, id },
          { flown: id < step, current: id === step },
        ),
      );
      map.setPaintProperty(TRAIL, "line-trim-offset", [0, 1]);
      visited = -1;
      this.setVisited(step * 2);
    },
    setVisited(count: number) {
      if (count === visited) return;
      visited = count;
      for (let id = 0; id < legs.length * 2; id++) {
        map.setFeatureState({ source: STOPS, id }, { visited: id < count });
      }
    },
    /** The map may have been moved while paused, or on the summary */
    syncCamera() {
      camera = readCamera();
    },
    drawIntro(ms: number, dt: number) {
      const [lng, lat] = legs[0].path[0];
      movePlane(legs[0].path[0], planeAt(legs[0], 0).heading, 0, 0);
      follow(
        {
          center: [
            lng - (still ? 0 : 70 * (1 - smooth(Math.min(ms / INTRO_MS, 1)))),
            lat * 0.6,
          ],
          zoom: compact ? 1.1 : 1.9,
          pitch: 0,
          bearing: 0,
          bottom: 0,
          right: 0,
        },
        dt,
      );
    },
    /** Returns the distance flown so far, in km */
    drawLeg(step: number, ms: number, dt: number) {
      const leg = legs[step];
      const start = planeAt(leg, 0);
      const flying = Math.min(
        Math.max((ms - GROUND_MS) / leg.durationMs, 0),
        1,
      );
      const progress = smooth(flying);
      let plane = planeAt(leg, progress);
      let opacity = 1;

      if (flying === 0) {
        const previous = legs[step - 1];
        const t = smooth(Math.min(ms / GROUND_MS, 1));
        if (previous) {
          const landed = planeAt(previous, 1);
          const [lng, lat] = landed.position;
          plane = {
            ...start,
            position: [
              lng + angleDelta(lng, start.position[0]) * t,
              lat + (start.position[1] - lat) * t,
            ],
            heading:
              landed.heading + angleDelta(landed.heading, start.heading) * t,
          };
          // Didn't fly between these two airports
          if (haversineKm(landed.position, start.position) > 5) {
            opacity = Math.abs(1 - 2 * t);
          }
        } else {
          opacity = t;
        }
      }

      movePlane(
        plane.position,
        plane.heading,
        Math.sin(Math.PI * progress),
        opacity,
      );
      map.setPaintProperty(TRAIL, "line-trim-offset", [
        flying === 0 ? 0 : plane.lineProgress,
        1,
      ]);
      this.setVisited(step * 2 + (flying === 1 ? 2 : 1));

      // Further out for longer flights, and in the middle of each one
      const zoom =
        5.3 -
        Math.log2(Math.max(leg.km, 300) / 300) * 0.55 -
        (compact ? 0.7 : 0);
      follow(
        {
          center: still ? planeAt(leg, 0.5).position : plane.position,
          zoom: still
            ? zoom - 0.4
            : zoom + 0.4 * (1 - Math.sin(Math.PI * progress)),
          pitch: still ? 0 : compact ? 35 : 48,
          bearing: still ? 0 : Math.sin((plane.heading * Math.PI) / 180) * 12,
          bottom: compact ? 170 : 130,
          right: 0,
        },
        dt,
      );
      return leg.kmBefore + leg.km * progress;
    },
    drawSummary(dt: number) {
      const last = legs[legs.length - 1];
      const { position, heading } = planeAt(last, 1);
      movePlane(position, heading, 0, 0);
      const { clientWidth, clientHeight } = map.getContainer();
      follow(
        {
          // A slow spin
          center: [
            still ? position[0] : camera.center[0] + dt * 0.012,
            still ? position[1] * 0.6 : 25,
          ],
          zoom: compact ? 0.9 : 1.9,
          pitch: 0,
          bearing: 0,
          bottom: compact ? clientHeight * 0.5 : 0,
          right: compact ? 0 : Math.min(400, clientWidth * 0.45),
        },
        dt,
      );
    },
    remove() {
      marker.remove();
      for (const id of [STOPS, TRAIL, ROUTES]) map.removeLayer(id);
      for (const id of [STOPS, ROUTES]) map.removeSource(id);
    },
  };
}

type Scene = ReturnType<typeof createScene>;

function setInteractive(map: mapboxgl.Map, enabled: boolean) {
  for (const handler of [
    map.dragPan,
    map.dragRotate,
    map.scrollZoom,
    map.touchZoomRotate,
    map.touchPitch,
    map.doubleClickZoom,
    map.keyboard,
  ]) {
    if (enabled) handler.enable();
    else handler.disable();
  }
}

/** Flies a plane through every flight of a year in order, then sums it up */
export default function FlightTour({
  year,
  flights,
  projection,
  onClose,
}: FlightTourProps) {
  const { map, loaded } = useMap();
  const theme = useTheme();
  const tour = useMemo(() => buildTour(flights), [flights]);
  const { legs, stats } = tour;

  // INTRO, then the index of each flight, then the summary
  const [step, setStep] = useState(INTRO);
  const [playing, setPlaying] = useState(true);
  const [fast, setFast] = useState(false);

  const clockRef = useRef({ step: INTRO, ms: 0 });
  const sceneRef = useRef<Scene | null>(null);
  const kmRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const goTo = useCallback((next: number) => {
    clockRef.current = { step: next, ms: 0 };
    setStep(next);
    setPlaying(true);
  }, []);

  const goBack = useCallback(() => {
    const { step: current, ms } = clockRef.current;
    // Start this flight again first, like a music player
    goTo(ms > 1500 ? current : Math.max(current - 1, 0));
  }, [goTo]);

  useEffect(() => {
    if (!map || !loaded) return;
    map.stop();
    map.setProjection("globe");
    map.setMinZoom(0.5);
    const scene = createScene(map, tour);
    sceneRef.current = scene;

    return () => {
      sceneRef.current = null;
      // Nothing to tidy if the map itself has gone
      if (!map.getStyle()) return;
      // Before removing the sources, which Mapbox can't do just after switching
      // to the globe
      map.setProjection(projection);
      scene.remove();
      setInteractive(map, true);
      const view = getProjectionView(projection);
      map.setMinZoom(view.minZoom);
      map.jumpTo({
        center: [view.longitude, view.latitude],
        zoom: view.zoom,
        pitch: view.pitch,
        bearing: 0,
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      });
    };
  }, [map, loaded, tour, projection]);

  useEffect(() => {
    if (!map || !loaded) return;
    const accent = themeColor("accent");
    map.setPaintProperty(ROUTES, "line-color", accent);
    map.setPaintProperty(TRAIL, "line-color", accent);
    map.setPaintProperty(STOPS, "circle-color", accent);
    map.setPaintProperty(STOPS, "circle-stroke-color", themeColor("bg"));
  }, [map, loaded, theme, tour]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!map || !loaded || !scene || !playing) return;

    let raf = 0;
    let last = performance.now();
    let drawnStep: number | null = null;
    // The summary's globe spins until someone takes hold of it
    let grabbed = false;
    const onGrab = () => {
      grabbed = true;
    };
    const container = map.getCanvasContainer();
    const grabEvents = ["pointerdown", "wheel", "keydown"];
    for (const event of grabEvents) {
      container.addEventListener(event, onGrab, {
        capture: true,
        passive: true,
      });
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // Carries on from the same place after the tab was hidden
      const dt = Math.min(Math.max(now - last, 0), 64);
      last = now;

      const clock = clockRef.current;
      clock.ms += dt * (fast ? 2.5 : 1);

      const isLast = clock.step === legs.length - 1;
      const length =
        clock.step === INTRO
          ? INTRO_MS
          : clock.step < legs.length
            ? GROUND_MS + legs[clock.step].durationMs + (isLast ? FINAL_MS : 0)
            : Infinity;
      if (clock.ms >= length) {
        clock.step += 1;
        clock.ms = 0;
        setStep(clock.step);
      }

      if (clock.step !== drawnStep) {
        drawnStep = clock.step;
        grabbed = false;
        setInteractive(map, clock.step >= legs.length);
        scene.syncCamera();
        scene.setStep(clock.step);
      }

      if (clock.step === INTRO) scene.drawIntro(clock.ms, dt);
      else if (clock.step >= legs.length) {
        if (!grabbed) scene.drawSummary(dt);
      } else {
        const km = scene.drawLeg(clock.step, clock.ms, dt);
        if (kmRef.current) {
          kmRef.current.textContent = Math.round(km).toLocaleString();
        }
        if (barRef.current) {
          barRef.current.style.transform = `scaleX(${km / stats.km})`;
        }
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      for (const event of grabEvents) {
        container.removeEventListener(event, onGrab, { capture: true });
      }
      if (map.getStyle()) setInteractive(map, true);
    };
  }, [map, loaded, playing, fast, legs, stats]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") onClose();
      else if (step >= legs.length) return;
      else if (e.key === "ArrowRight") goTo(step + 1);
      else if (e.key === "ArrowLeft") goBack();
      // A focused button already responds to space
      else if (e.key === " " && !(e.target as Element).closest("button, a")) {
        e.preventDefault();
        setPlaying((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [step, legs, goTo, goBack, onClose]);

  if (step >= legs.length) {
    return (
      <Summary
        year={year}
        stats={stats}
        onReplay={() => goTo(INTRO)}
        onClose={onClose}
      />
    );
  }

  const flight = legs[Math.max(step, 0)].flight;

  return (
    <>
      {step === INTRO && (
        <div
          className="tour-intro pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center text-center"
          style={{ animationPlayState: playing ? "running" : "paused" }}
        >
          <h2 className="text-[clamp(5rem,20vw,12rem)] leading-none font-medium tracking-tighter tabular-nums">
            {year}
          </h2>
          <p className="mt-4 rounded-md bg-bg/85 px-3 py-1.5 font-mono text-sm tracking-[0.12em] uppercase">
            {stats.flights === 1
              ? "One flight"
              : `${stats.flights} flights, one by one`}
          </p>
        </div>
      )}

      <section
        aria-label={`${year} flight tour`}
        className={`absolute inset-x-3 bottom-3 z-10 overflow-hidden wide:inset-x-0 wide:bottom-6 wide:mx-auto wide:w-[min(36rem,calc(100%-3rem))] ${CARD}`}
      >
        {step !== INTRO && (
          <>
            <div className="flex items-start gap-4 px-5 pt-3.5 pb-3 font-mono">
              {flight.airline && (
                <AirlineLogo
                  // Never shows the last airline's logo while this one loads
                  key={flight.airline}
                  airline={flight.airline}
                  className="mt-0.5 size-10"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="label flex items-center gap-2 tracking-[0.12em] uppercase tabular-nums">
                  <Plane aria-hidden="true" className="size-3.5 -rotate-45" />
                  {step + 1} of {legs.length}
                  {flight.airline && (
                    <span className="truncate">{flight.airline}</span>
                  )}
                </p>
                <p className="mt-1 leading-snug tracking-[0.04em] uppercase">
                  {flight.originName}
                  <RouteArrow />
                  {flight.destinationName}
                </p>
              </div>
              <p className="shrink-0 text-right tabular-nums">
                <span className="label block tracking-[0.12em] uppercase">
                  Flown
                </span>
                <span className="mt-1 block leading-snug">
                  <span ref={kmRef}>0</span> km
                </span>
              </p>
            </div>
            <div aria-hidden="true" className="h-0.5 bg-line">
              <div
                ref={barRef}
                className="h-full origin-left bg-accent"
                style={{ transform: "scaleX(0)" }}
              />
            </div>
          </>
        )}

        <div className="flex items-center justify-between px-1.5">
          <div className="flex">
            <button
              type="button"
              onClick={goBack}
              disabled={step === INTRO}
              aria-label="Previous flight"
              className="icon-button disabled:opacity-40"
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => setPlaying((value) => !value)}
              aria-label={playing ? "Pause" : "Play"}
              className="icon-button"
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              type="button"
              onClick={() => goTo(step + 1)}
              aria-label={step === INTRO ? "Skip the intro" : "Next flight"}
              className="icon-button"
            >
              <ChevronRight />
            </button>
          </div>
          <div className="flex">
            <button
              type="button"
              onClick={() => setFast((value) => !value)}
              aria-pressed={fast}
              className="icon-button w-auto! px-3 font-mono text-xs aria-pressed:text-accent"
            >
              Fast
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close the tour"
              className="icon-button"
            >
              <X />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

type SummaryProps = {
  year: string;
  stats: TourStats;
  onReplay: () => void;
  onClose: () => void;
};

function Summary({ year, stats, onReplay, onClose }: SummaryProps) {
  const km = useCountUp(Math.round(stats.km), 1500);
  const laps = stats.km / EARTH_CIRCUMFERENCE_KM;
  const { longest, topAirline, topAirport } = stats;

  const facts: (
    | { label: string; value: React.ReactNode; detail: string; logo?: string }
    | false
    | null
  )[] = [
    {
      label: "Longest flight",
      value: (
        <span>
          {longest.flight.originName}
          <RouteArrow />
          {longest.flight.destinationName}
        </span>
      ),
      detail: `${Math.round(longest.km).toLocaleString()} km`,
    },
    // Only worth saying once something has been repeated
    topAirline &&
      topAirline.count > 1 && {
        label: "Most flown airline",
        value: topAirline.name,
        logo: topAirline.name,
        detail: `${topAirline.count} flights`,
      },
    topAirport.count > 1 && {
      label: "Busiest airport",
      value: topAirport.name,
      detail: `${topAirport.count} take-offs and landings`,
    },
  ];

  return (
    <section
      aria-label={`${year} summary`}
      className={`tour-summary absolute inset-x-3 bottom-3 z-10 max-h-[62%] overflow-y-auto p-5 wide:inset-x-auto wide:top-1/2 wide:right-6 wide:bottom-auto wide:max-h-[calc(100%-3rem)] wide:w-[min(24rem,45%)] wide:-translate-y-1/2 wide:p-7 ${CARD}`}
    >
      <h2 className="label tracking-[0.12em] uppercase">{year} in the air</h2>
      <p className="mt-1 text-4xl font-medium tracking-tight tabular-nums wide:text-5xl">
        {km.toLocaleString()} km
      </p>
      <p className="mt-1 text-muted">
        {laps >= 1
          ? `${laps.toFixed(1)} times around the Earth`
          : `${Math.max(1, Math.round(laps * 100))}% of the way around the Earth`}
      </p>

      <dl className="mt-4 grid grid-cols-3 border-y border-dashed border-tick py-3 wide:mt-6 wide:py-4">
        {[
          ["Flights", stats.flights],
          ["Airports", stats.airports],
          ["Countries", stats.countries],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="label">{label}</dt>
            <dd className="text-2xl font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <dl className="mt-3 space-y-2.5 wide:mt-4 wide:space-y-4">
        {facts
          .filter((fact) => !!fact)
          .map(({ label, value, detail, logo }) => (
            <div key={label}>
              <dt className="label">{label}</dt>
              <dd className="flex flex-wrap items-center justify-between gap-x-3 leading-snug font-medium">
                <span className="flex items-center gap-2">
                  {logo && <AirlineLogo airline={logo} className="size-6" />}
                  {value}
                </span>{" "}
                <span className="text-sm font-normal text-muted">{detail}</span>
              </dd>
            </div>
          ))}
      </dl>

      <div className="mt-4 flex gap-2 wide:mt-6">
        <button
          type="button"
          autoFocus
          onClick={onReplay}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-accent font-medium text-bg hover:opacity-90"
        >
          <RotateCcw aria-hidden="true" className="size-4" /> Play again
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-11 flex-1 rounded-md border border-tick font-medium hover:border-accent hover:text-accent"
        >
          Done
        </button>
      </div>
    </section>
  );
}
