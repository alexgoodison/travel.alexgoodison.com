import { Plane } from "lucide-react";

type PanelProps = {
  title: string;
  /** Small ticket-style heading, with a perforated edge under it */
  ticket?: boolean;
  /** Controls at the right of the title */
  actions?: React.ReactNode;
  /** A separate card underneath */
  footer?: React.ReactNode;
  children: React.ReactNode;
};

export const PANEL_ID = "panel";

const CARD =
  "pointer-events-auto rounded-lg border bg-bg/85 shadow-sm backdrop-blur-md";

/** Floats over the right of the map, or the bottom on small screens */
export default function Panel({
  title,
  ticket,
  actions,
  footer,
  children,
}: PanelProps) {
  return (
    <div
      id={PANEL_ID}
      className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex max-h-[48%] flex-col gap-2 wide:gap-3 wide:inset-x-auto wide:top-6 wide:right-6 wide:bottom-auto wide:max-h-[calc(100%-3rem)] wide:w-(--panel-width)"
    >
      <section
        aria-label={title}
        className={`flex min-h-0 flex-col overflow-hidden ${CARD}`}
      >
        <div className="flex min-h-12 shrink-0 items-center justify-between gap-3 pr-2 pl-5">
          {ticket ? (
            <h2 className="label flex items-center gap-2 tracking-[0.12em] whitespace-nowrap uppercase">
              <Plane aria-hidden="true" className="size-3.5 -rotate-45" />
              {title}
            </h2>
          ) : (
            <h2 className="text-xl font-medium tracking-tight">{title}</h2>
          )}
          <div className="flex items-center">{actions}</div>
        </div>
        {ticket && (
          <div aria-hidden="true" className="relative shrink-0">
            <i className="absolute -top-2 -left-2 size-4 rounded-full bg-line" />
            <i className="absolute -top-2 -right-2 size-4 rounded-full bg-line" />
            <div className="border-t border-dashed border-tick" />
          </div>
        )}
        {children}
      </section>
      {footer && <div className={`shrink-0 px-5 py-2.5 ${CARD}`}>{footer}</div>}
    </div>
  );
}
