import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { toggleTheme } from "@/lib/theme";

const ITEMS = [
  { id: "gallery", label: "Gallery", href: "/" },
  { id: "scratch-map", label: "Scratch Map", href: "/?view=scratch-map" },
  { id: "flights", label: "Flights", href: "/?view=flights" },
  { id: "game", label: "Game", href: "/game" },
];

type SiteNavProps = {
  active: string;
  /** Extra buttons beside the theme switch */
  children?: React.ReactNode;
};

/** Side menu, or a bar across the top on small screens */
export default function SiteNav({ active, children }: SiteNavProps) {
  return (
    <header className="z-30 flex shrink-0 flex-wrap items-center justify-between border-b bg-bg px-4 pt-2 wide:w-40 wide:flex-col wide:flex-nowrap wide:items-start wide:justify-start wide:border-r wide:border-b-0 wide:px-7 wide:pt-8 wide:pb-4">
      <a href="https://alexgoodison.com" aria-label="alexgoodison.com">
        <span className="logo" />
      </a>

      <nav
        aria-label="Main"
        className="order-1 w-full wide:order-none wide:mt-5"
      >
        <ul className="flex gap-4 whitespace-nowrap min-[360px]:gap-5 wide:flex-col wide:gap-0">
          {ITEMS.map(({ id, label, href }) => (
            <li key={id}>
              <Link
                href={href}
                aria-current={id === active ? "page" : undefined}
                className="relative block py-2.5 leading-tight hover:text-accent aria-[current]:text-accent wide:py-1 wide:aria-[current]:before:absolute wide:aria-[current]:before:inset-y-1.5 wide:aria-[current]:before:-left-3 wide:aria-[current]:before:w-0.5 wide:aria-[current]:before:bg-current"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="-mr-3 flex wide:mt-auto wide:mr-0 wide:-ml-3">
        {children}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Switch colour theme"
          title="Switch colour theme"
          className="icon-button"
        >
          <Moon className="when-light" />
          <Sun className="when-dark" />
        </button>
      </div>
    </header>
  );
}
