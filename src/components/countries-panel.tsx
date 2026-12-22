"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import Panel from "@/components/panel";
import visitedCountries from "@/data/visited-countries.json";
import { useCountUp } from "@/lib/use-count-up";

const TOTAL_COUNTRIES = 195;

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const VISITED_NAMES = visitedCountries
  .map((code) => regionNames.of(code) ?? code)
  .sort((a, b) => a.localeCompare(b));

export default function CountriesPanel() {
  const count = useCountUp(visitedCountries.length, 1800);
  const [listOpen, setListOpen] = useState(false);
  const percent = (count / TOTAL_COUNTRIES) * 100;

  return (
    <Panel
      ticket
      title="Countries visited"
      actions={
        <span className="label pr-3 tabular-nums">{percent.toFixed(1)}%</span>
      }
    >
      <button
        type="button"
        onClick={() => setListOpen((open) => !open)}
        aria-expanded={listOpen}
        aria-label={`${visitedCountries.length} of ${TOTAL_COUNTRIES} countries visited, ${
          listOpen ? "hide" : "show"
        } list`}
        className="group shrink-0 px-5 pt-4 pb-5 text-left -outline-offset-2 hover:bg-raised"
      >
        <span className="flex items-center justify-between">
          <span className="font-mono text-5xl leading-none tracking-tight tabular-nums">
            {count}
            <span className="text-3xl text-muted"> / {TOTAL_COUNTRIES}</span>
          </span>
          <ChevronDown
            className={`size-5 text-muted group-hover:text-accent ${
              listOpen ? "rotate-180" : ""
            }`}
          />
        </span>
        <span className="mt-4 block h-1.5 overflow-hidden rounded-full bg-line">
          <span
            className="block h-full rounded-full bg-accent"
            style={{ width: `${percent}%` }}
          />
        </span>
      </button>
      {listOpen && (
        <ul
          tabIndex={0}
          aria-label="Countries visited"
          className="max-h-[50vh] min-h-0 overflow-y-auto overscroll-contain border-t border-dashed border-tick px-5 py-3 font-mono text-sm tracking-[0.04em] uppercase -outline-offset-2"
        >
          {VISITED_NAMES.map((name) => (
            <li key={name} className="py-1">
              {name}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
