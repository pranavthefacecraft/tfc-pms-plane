import { useState } from "react";
import type { TCalendarView } from "@/components/home/activity-overview.helpers";

const views = ["day", "week", "month"] as const;

export function CalendarViewSwitcher({
  view,
  onChange,
}: {
  view: TCalendarView;
  onChange: (view: TCalendarView) => void;
}) {
  const [hovered, setHovered] = useState<TCalendarView | null>(null);
  return (
    <div
      role="group"
      aria-label="Calendar view"
      className="relative flex rounded-lg bg-[#EAF2FF] p-1"
      onMouseLeave={() => setHovered(null)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHovered(null);
      }}
    >
      <span
        aria-hidden="true"
        data-calendar-hover
        className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-md bg-white transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${views.indexOf(hovered ?? view) * 100}%)` }}
      />
      {views.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={view === option}
          onClick={() => onChange(option)}
          onMouseEnter={() => setHovered(option)}
          onFocus={() => setHovered(option)}
          className={`relative z-10 w-20 cursor-pointer rounded-md py-1 text-12 hover:text-[#135DDD] focus-visible:outline-2 focus-visible:outline-[#135DDD] ${view === option ? "font-medium text-[#135DDD]" : "text-secondary"}`}
        >
          {option[0].toUpperCase() + option.slice(1)}
        </button>
      ))}
    </div>
  );
}
