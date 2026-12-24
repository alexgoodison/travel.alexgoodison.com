import { airlines } from "@/data/airlines";

const NAMES = new Set<string>(Object.values(airlines));

type AirlineLogoProps = {
  /** Its logo is in public/airlines, named after it, like aer-lingus.webp */
  airline: string;
  className: string;
};

/** Decorative, so always show it alongside the airline's name */
export default function AirlineLogo({ airline, className }: AirlineLogoProps) {
  if (!NAMES.has(airline)) return null;
  const file = airline.toLowerCase().replaceAll(" ", "-");
  return (
    // Already tiny, so there's nothing for next/image to optimise
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/airlines/${file}.webp`}
      alt=""
      width={96}
      height={96}
      className={`shrink-0 rounded-md border border-tick bg-white object-contain ${className}`}
    />
  );
}
