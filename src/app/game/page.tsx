"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { LocateFixed } from "lucide-react";
import AnswerInput from "@/components/answer-input";
import SiteNav from "@/components/site-nav";
import { useMap } from "@/context/map-context";
import { isFuzzyMatch } from "@/lib/fuzzy-match";
import MapProvider from "@/lib/mapbox/provider";
import { useCountryLayer } from "@/lib/mapbox/use-country-layer";
import { normalizeName } from "@/lib/suggest";

const CONTINENTS = {
  all: "All continents",
  AF: "Africa",
  AS: "Asia",
  EU: "Europe",
  NA: "North America",
  SA: "South America",
  OC: "Oceania",
};

const MODES = [
  { id: "countries", label: "Countries" },
  { id: "capitals", label: "Capitals" },
] as const;

export default function GamePage() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [currentCountry, setCurrentCountry] = useState<string | null>(null);
  const [userAnswer, setUserAnswer] = useState("");
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const [guessedCountries, setGuessedCountries] = useState<Set<string>>(
    new Set(),
  );
  const [wrongGuessedCountries, setWrongGuessedCountries] = useState<
    Set<string>
  >(new Set());
  const [askedCountries, setAskedCountries] = useState<Set<string>>(new Set());
  const [gameMode, setGameMode] = useState<"countries" | "capitals">(
    "countries",
  );
  const [selectedContinent, setSelectedContinent] = useState<string>("all");
  const [countryData, setCountryData] = useState<{
    coordinates: Record<string, [number, number]>;
    names: Record<string, string>;
    capitals: Record<string, string>;
    continents: Record<string, string>;
    codes: string[];
  } | null>(null);
  // Goes up on each press, telling the map to fly back to the country
  const [recentreCount, setRecentreCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Everything that could be asked in this mode and continent
  const answerOptions = useMemo(() => {
    if (!countryData) return [];
    const answers =
      gameMode === "capitals" ? countryData.capitals : countryData.names;
    return countryData.codes
      .filter(
        (code) =>
          answers[code] &&
          (selectedContinent === "all" ||
            countryData.continents[code] === selectedContinent),
      )
      .map((code) => answers[code]);
  }, [countryData, gameMode, selectedContinent]);

  // Load country data on mount
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const response = await fetch("/api/countries");
        const data = await response.json();

        if (response.ok) {
          if (data.error) {
            setError(data.error);
            console.error("API returned error:", data.error);
          } else if (data.codes && data.codes.length > 0) {
            setCountryData(data);
            setError(null);
            console.log(`Loaded ${data.codes.length} countries`);
          } else {
            setError("No countries returned from API");
            console.error("No countries returned from API. Data:", data);
          }
        } else {
          setError(
            data.error || `Failed to fetch countries: ${response.status}`,
          );
          console.error("Failed to fetch countries:", response.status, data);
        }
      } catch (error) {
        setError("Error fetching countries. Please try refreshing the page.");
        console.error("Error fetching countries:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchCountries();
  }, []);

  const selectRandomCountry = () => {
    if (!countryData || countryData.codes.length === 0) return;

    // Filter countries based on mode and continent
    let availableCodes = countryData.codes;

    // Filter by capitals if in capitals mode
    if (gameMode === "capitals") {
      availableCodes = availableCodes.filter(
        (code) => countryData.capitals[code],
      );
    }

    // Filter by continent if not "all"
    if (selectedContinent !== "all") {
      availableCodes = availableCodes.filter(
        (code) => countryData.continents[code] === selectedContinent,
      );
    }

    // Filter out already asked countries
    availableCodes = availableCodes.filter((code) => !askedCountries.has(code));

    // If no countries left, reset the game
    if (availableCodes.length === 0) {
      setAskedCountries(new Set());
      setScore(0);
      setRound(0);
      setGuessedCountries(new Set());
      setWrongGuessedCountries(new Set());

      // Re-filter to get all available countries again
      availableCodes = countryData.codes;
      if (gameMode === "capitals") {
        availableCodes = availableCodes.filter(
          (code) => countryData.capitals[code],
        );
      }
      if (selectedContinent !== "all") {
        availableCodes = availableCodes.filter(
          (code) => countryData.continents[code] === selectedContinent,
        );
      }
    }

    if (availableCodes.length === 0) return;

    const randomIndex = Math.floor(Math.random() * availableCodes.length);
    const countryCode = availableCodes[randomIndex];
    setCurrentCountry(countryCode);
    setAskedCountries((prev) => new Set(prev).add(countryCode));
    setUserAnswer("");
    setIsCorrect(null);
    setRound((prev) => prev + 1);
  };

  useEffect(() => {
    if (
      countryData &&
      !loading &&
      countryData.codes &&
      countryData.codes.length > 0 &&
      !currentCountry
    ) {
      selectRandomCountry();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countryData, loading]);

  // Reset and select new country when game mode changes
  useEffect(() => {
    if (countryData && !loading) {
      setAskedCountries(new Set());
      setCurrentCountry(null);
      setIsCorrect(null);
      setUserAnswer("");
      selectRandomCountry();
      // Focus the input after a brief delay
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMode]);

  // Restart game (reset score/round) when continent changes
  useEffect(() => {
    if (countryData && !loading && selectedContinent) {
      setScore(0);
      setRound(0);
      setAskedCountries(new Set());
      setGuessedCountries(new Set());
      setWrongGuessedCountries(new Set());
      setCurrentCountry(null);
      setIsCorrect(null);
      setUserAnswer("");
      selectRandomCountry();
      // Focus the input after a brief delay
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedContinent]);

  // Auto-focus input when currentCountry changes (new question)
  useEffect(() => {
    if (currentCountry && isCorrect === null) {
      // Small delay to ensure input is enabled
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [currentCountry, isCorrect]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Ignore repeat submits while the result is showing
    if (!currentCountry || !countryData || isCorrect !== null) return;

    let correctAnswer: string;
    if (gameMode === "capitals") {
      correctAnswer = countryData.capitals[currentCountry] || "";
    } else {
      correctAnswer = countryData.names[currentCountry];
    }

    const answer = normalizeName(userAnswer);
    const expected = normalizeName(correctAnswer);
    const allAnswers = Object.values(
      gameMode === "capitals" ? countryData.capitals : countryData.names,
    );

    // Allow a couple of typos, but not another real answer that happens to be
    // spelled similarly (Iran and Iraq, Austria and Australia)
    const correct =
      answer === expected ||
      (!allAnswers.some((name) => normalizeName(name) === answer) &&
        isFuzzyMatch(answer, expected, 2));
    setIsCorrect(correct);

    if (correct) {
      setScore((prev) => prev + 1);
      setGuessedCountries((prev) => new Set(prev).add(currentCountry));
      setTimeout(() => {
        setUserAnswer("");
        selectRandomCountry();
        setTimeout(() => {
          inputRef.current?.focus();
        }, 100);
      }, 300);
    } else {
      setWrongGuessedCountries((prev) => new Set(prev).add(currentCountry));
      setTimeout(() => {
        setUserAnswer("");
        selectRandomCountry();
        setTimeout(() => {
          inputRef.current?.focus();
        }, 100);
      }, 2000);
    }
  };

  const countryName = currentCountry && countryData?.names[currentCountry];
  const correctAnswer =
    gameMode === "capitals"
      ? currentCountry && countryData?.capitals[currentCountry]
      : countryName;

  return (
    <div className="flex h-dvh flex-col overflow-hidden wide:flex-row">
      <SiteNav active="game" />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b px-4 py-2 wide:px-6 wide:py-3">
          <div role="group" aria-label="Guess" className="flex gap-4">
            {MODES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={gameMode === id}
                onClick={() => setGameMode(id)}
                className="border-b border-transparent py-1.5 font-medium text-muted hover:text-accent aria-pressed:border-current aria-pressed:text-accent"
              >
                {label}
              </button>
            ))}
          </div>
          <select
            aria-label="Continent"
            value={selectedContinent}
            onChange={(e) => setSelectedContinent(e.target.value)}
            className="select"
          >
            {Object.entries(CONTINENTS).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div
            id="map-container"
            ref={mapContainerRef}
            className="absolute! inset-0"
          />
          {loading ? (
            <div className="label absolute inset-0 z-20 flex items-center justify-center bg-bg">
              Loading countries…
            </div>
          ) : error ? (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-bg p-6 text-center">
              <p className="font-serif text-lg">{error}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="border border-ink px-3 py-1.5 font-medium hover:border-accent hover:text-accent"
              >
                Reload
              </button>
            </div>
          ) : (
            <MapProvider
              mapContainerRef={mapContainerRef}
              initialViewState={{
                longitude: 4,
                latitude: 60,
                zoom: 3.3,
                pitch: 45,
              }}
            >
              <GameMap
                currentCountry={currentCountry}
                countryCoordinates={countryData?.coordinates || null}
                guessedCountries={guessedCountries}
                wrongGuessedCountries={wrongGuessedCountries}
                recentreCount={recentreCount}
              />
            </MapProvider>
          )}

          <button
            type="button"
            // Leave focus where it is, so typing can carry on
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setRecentreCount((count) => count + 1)}
            aria-label="Recentre on the country"
            title="Recentre on the country"
            className="icon-button absolute top-3 right-3 z-10 border bg-bg wide:top-4 wide:right-4"
          >
            <LocateFixed />
          </button>

          <form
            onSubmit={handleSubmit}
            className="absolute inset-x-0 bottom-0 z-10 border-t bg-bg p-4 wide:inset-x-auto wide:bottom-6 wide:left-1/2 wide:w-[26rem] wide:max-w-[calc(100%-3rem)] wide:-translate-x-1/2 wide:border wide:p-5"
          >
            <div className="flex items-baseline justify-between gap-4">
              {/* Announces the result in place of the question */}
              <p aria-live="polite" className="font-medium">
                {isCorrect === true ? (
                  <span className="text-good">Correct</span>
                ) : isCorrect === false ? (
                  <span className="text-bad">It’s {correctAnswer}</span>
                ) : gameMode === "capitals" ? (
                  <>Capital of {countryName}?</>
                ) : (
                  <>Which country is this?</>
                )}
              </p>
              <span className="label shrink-0">
                Round {round}, score {score}
              </span>
            </div>
            <div className="mt-3 flex gap-2">
              <AnswerInput
                inputRef={inputRef}
                value={userAnswer}
                onChange={setUserAnswer}
                // No suggestions while the result is showing
                options={isCorrect === null ? answerOptions : []}
                placeholder={
                  gameMode === "capitals" ? "Capital city" : "Country name"
                }
                disabled={isCorrect === true}
              />
              <button
                type="submit"
                disabled={!userAnswer || isCorrect !== null}
                className="border border-ink bg-ink px-4 font-medium text-bg enabled:hover:border-accent enabled:hover:bg-accent disabled:border-line disabled:bg-raised disabled:text-muted"
              >
                Guess
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

function GameMap({
  currentCountry,
  countryCoordinates,
  guessedCountries,
  wrongGuessedCountries,
  recentreCount,
}: {
  currentCountry: string | null;
  countryCoordinates: Record<string, [number, number]> | null;
  guessedCountries: Set<string>;
  wrongGuessedCountries: Set<string>;
  recentreCount: number;
}) {
  const { map, loaded } = useMap();

  useCountryLayer({
    id: "game-guessed",
    codes: [...guessedCountries],
    fill: "good",
    fillOpacity: 0.6,
    line: "good",
  });
  useCountryLayer({
    id: "game-wrong",
    codes: [...wrongGuessedCountries],
    fill: "bad",
    fillOpacity: 0.6,
    line: "bad",
  });
  useCountryLayer({
    id: "game-current",
    codes: currentCountry ? [currentCountry] : [],
    fill: "accent",
    fillOpacity: 0.15,
    line: "accent",
    lineWidth: 2,
  });

  // Labels would give the answer away
  useEffect(() => {
    if (!map || !loaded) return;
    for (const layer of map.getStyle()?.layers ?? []) {
      if (layer.type === "symbol") {
        map.setLayoutProperty(layer.id, "visibility", "none");
      }
    }
  }, [map, loaded]);

  // Fly to each new country, and back to it when recentre is pressed
  useEffect(() => {
    const coords = currentCountry && countryCoordinates?.[currentCountry];
    if (!map || !loaded || !coords) return;
    map.flyTo({
      center: coords,
      zoom: 4,
      pitch: 45,
      bearing: 0,
      duration: 1500,
    });
  }, [map, loaded, currentCountry, countryCoordinates, recentreCount]);

  return null;
}
