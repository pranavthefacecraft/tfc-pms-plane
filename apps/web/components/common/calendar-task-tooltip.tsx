import { useId, useState } from "react";
import type { ReactElement } from "react";
import { Tooltip } from "@base-ui/react/tooltip";
import { format, parseISO } from "date-fns";
import { CalendarDays, Folder } from "lucide-react";

export type TCalendarTaskDetails = {
  name: string;
  due: string | null;
  organisation?: string;
  project?: string;
  assignees: { id: string; name: string }[];
};

export function CalendarTaskTooltip({
  children,
  name,
  due,
  organisation,
  project,
  assignees,
}: TCalendarTaskDetails & { children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Tooltip.Provider>
      <Tooltip.Root open={open} onOpenChange={setOpen}>
        <Tooltip.Trigger render={children} aria-describedby={open ? id : undefined} />
        <Tooltip.Portal>
          <Tooltip.Positioner side="left" sideOffset={8} positionMethod="fixed" className="z-50">
            <Tooltip.Popup
              id={id}
              role="tooltip"
              className="shadow-lg w-56 rounded-md border border-[#E2E6EF] bg-surface-1 p-3 text-12 text-primary"
            >
              <div className="font-medium break-words">{name}</div>
              <div className="mt-2 flex items-center justify-between text-11 text-secondary">
                <span>Task</span>
                <span className="rounded-full bg-[#ECFDF5] px-3 py-0.5 text-[#00664F]">PMS</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <CalendarDays className="size-3.5 shrink-0" />
                {due ? `Due ${format(parseISO(due), "EEE, MMM d, yyyy")}` : "No due date"}
              </div>
              {organisation && <div className="mt-2 text-[#9147FF]">▪ {organisation}</div>}
              {project && (
                <div className="mt-2 flex items-center gap-2">
                  <Folder className="size-3.5 shrink-0" />
                  <span className="break-words">{project}</span>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-secondary">Assigned To</span>
                {assignees.length ? (
                  <span className="flex -space-x-1">
                    {assignees.map((person) => (
                      <span
                        key={person.id}
                        aria-label={person.name || "Team member"}
                        className="border-surface-1 grid size-6 place-items-center rounded-full border bg-[#135DDD] text-10 text-white"
                      >
                        {person.name
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join("")
                          .toUpperCase() || "?"}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="text-secondary">Unassigned</span>
                )}
              </div>
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
