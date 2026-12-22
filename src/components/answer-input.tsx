"use client";

import { useMemo, useState, type RefObject } from "react";
import { suggestNames } from "@/lib/suggest";

const LIST_ID = "answer-suggestions";

type AnswerInputProps = {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (value: string) => void;
  /** Every possible answer, so suggestions don't give the right one away */
  options: string[];
  placeholder: string;
  disabled: boolean;
};

/** Text input with suggestions that open above the nearest positioned parent */
export default function AnswerInput({
  inputRef,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: AnswerInputProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const suggestions = useMemo(
    () => suggestNames(value, options),
    [value, options],
  );
  const showList = open && !disabled && suggestions.length > 0;

  const choose = (name: string) => {
    onChange(name);
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showList || e.nativeEvent.isComposing) return;
    const count = suggestions.length;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((index) => (index + 1) % count);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((index) => (index <= 0 ? count - 1 : index - 1));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      // Fill in the suggestion; a second Enter submits it
      e.preventDefault();
      choose(suggestions[activeIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label={placeholder}
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={showList ? LIST_ID : undefined}
        aria-activedescendant={
          showList && activeIndex >= 0 ? `${LIST_ID}-${activeIndex}` : undefined
        }
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => setOpen(false)}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="bg-transparent border border-white/20 rounded-md px-4 py-2 text-white placeholder:text-white/50 focus:outline-none focus:border-white/40 min-w-0 flex-1 md:min-w-[300px]"
        disabled={disabled}
        autoFocus
      />
      {showList && (
        <ul
          id={LIST_ID}
          role="listbox"
          aria-label="Suggestions"
          className="absolute inset-x-0 bottom-full mb-2 overflow-hidden rounded-lg border border-white/20 bg-black/85 p-1"
        >
          {suggestions.map((name, index) => (
            <li
              key={name}
              id={`${LIST_ID}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              // Keep focus (and the phone keyboard) on the input
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(name)}
              className={`cursor-pointer rounded-md px-3 py-2.5 md:py-2 text-white ${
                index === activeIndex ? "bg-white/15" : ""
              }`}
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
