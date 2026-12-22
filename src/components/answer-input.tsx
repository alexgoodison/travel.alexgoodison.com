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
        className="h-11 min-w-0 flex-1 border border-tick bg-transparent px-3 font-serif text-lg placeholder:text-muted focus:border-accent focus:outline-none"
        disabled={disabled}
        autoFocus
      />
      {showList && (
        <ul
          id={LIST_ID}
          role="listbox"
          aria-label="Suggestions"
          className="absolute -inset-x-px bottom-full border bg-bg"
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
              className={`cursor-pointer border-b px-4 py-2.5 font-serif text-lg leading-snug last:border-b-0 wide:px-5 wide:py-2 ${
                index === activeIndex ? "bg-raised text-accent" : ""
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
