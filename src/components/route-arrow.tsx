/** Goes between the origin and destination of a flight */
export default function RouteArrow() {
  return (
    <span className="text-muted">
      {" "}
      <span className="sr-only">to</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 8 14"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mx-[0.1em] inline-block h-[1em] align-[-0.125em]"
      >
        <path d="M2 3l4 4-4 4" />
      </svg>{" "}
    </span>
  );
}
