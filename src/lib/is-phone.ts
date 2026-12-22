/** Matches Tailwind's `max-md`, where panels are docked to the bottom */
export function isPhone() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(width < 48rem)").matches
  );
}
