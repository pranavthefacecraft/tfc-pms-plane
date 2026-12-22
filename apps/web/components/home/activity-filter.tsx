import { useState } from "react";
import { Filter } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import type { TActivityFilter } from "./activity-overview.helpers";
import { activityFilterGroups, defaultActivityFilter, isActivityFilterActive } from "./activity-overview.helpers";

type TFilterKey = keyof TActivityFilter;

function FilterSection({
  title,
  options,
  draft,
  onToggle,
}: {
  title: string;
  options: readonly (readonly [TFilterKey, string])[];
  draft: TActivityFilter;
  onToggle: (key: TFilterKey) => void;
}) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1 text-12 font-semibold tracking-wide text-tertiary uppercase">{title}</legend>
      {options.map(([key, label]) => (
        <label key={key} className="flex cursor-pointer items-center gap-3 py-2 text-14 text-primary">
          <input
            type="checkbox"
            className="size-4 shrink-0 cursor-pointer rounded accent-[#135DDD]"
            checked={draft[key] !== false}
            onChange={() => onToggle(key)}
          />
          <span className="truncate">{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function ActivityFilter({
  workspaceName,
  workspaces,
  value,
  onApply,
}: {
  workspaceName: string;
  workspaces?: { slug: string; name: string }[];
  value: TActivityFilter;
  onApply: (value: TActivityFilter) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const active = isActivityFilterActive(value);
  const toggle = (key: TFilterKey) => setDraft((current) => ({ ...current, [key]: current[key] === false }));
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(value);
        setOpen(next);
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={active ? "Filter (active)" : "Filter"}
            className={`flex cursor-pointer items-center gap-2 rounded border bg-white px-3 py-1.5 text-12 hover:bg-layer-1-hover dark:bg-surface-1 ${active ? "border-[#135DDD] text-[#135DDD]" : "border-subtle"}`}
          />
        }
      >
        <Filter className="size-3.5 shrink-0" aria-hidden="true" />
        Filter{active && <span className="sr-only"> (active)</span>}
      </PopoverTrigger>
      <PopoverContent
        variant="text"
        side="bottom"
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Filter Activity"
      >
        <div className="flex max-h-[min(560px,75vh)] flex-col gap-3 overflow-y-auto px-1 pt-2 pb-1">
          <h3 className="text-16 font-semibold text-primary">Filter Activity</h3>
          <FilterSection title="Sources" options={activityFilterGroups.sources} draft={draft} onToggle={toggle} />
          <FilterSection
            title="Organisation"
            options={[
              ["personal", "Personal"],
              ...(workspaces
                ? workspaces.map(({ slug, name }): [TFilterKey, string] => [`workspace:${slug}`, name])
                : ([["company", workspaceName]] as const)),
            ]}
            draft={draft}
            onToggle={toggle}
          />
          <FilterSection title="Activity Types" options={activityFilterGroups.types} draft={draft} onToggle={toggle} />
          <div className="mt-1 flex items-center justify-between border-t border-subtle pt-3">
            <button
              type="button"
              className="text-14 text-primary underline underline-offset-2"
              onClick={() => setDraft(defaultActivityFilter)}
            >
              Reset
            </button>
            <button
              type="button"
              className="rounded-md bg-[#135DDD] px-4 py-1.5 text-14 font-medium text-white hover:bg-[#0F4FBF]"
              onClick={() => {
                onApply(draft);
                setOpen(false);
              }}
            >
              Apply
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
