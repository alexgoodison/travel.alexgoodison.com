/** True when panels sit at the bottom. The opposite of the `wide` variant. */
export function isCompact() {
  return (
    typeof window !== "undefined" &&
    !window.matchMedia(
      "(width >= 64rem), (orientation: landscape) and (width >= 40rem)",
    ).matches
  );
}
