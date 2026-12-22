import { ChevronDown } from "lucide-react";

type CollapseButtonProps = {
  collapsed: boolean;
  onToggle: () => void;
  /** What is shown or hidden, for screen readers */
  label: string;
};

/** Only on small screens, where a panel covers part of the map */
export default function CollapseButton({
  collapsed,
  onToggle,
  label,
}: CollapseButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      aria-label={`${collapsed ? "Show" : "Hide"} ${label}`}
      className="icon-button wide:hidden"
    >
      <ChevronDown className={collapsed ? "rotate-180" : ""} />
    </button>
  );
}
