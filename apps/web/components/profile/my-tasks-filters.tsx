/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { Filter } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import { EMPTY_FILTERS, TASK_FILTER_OPTIONS, filterCount, toggleValue } from "./my-tasks-filters.helpers";
import type { TTaskFilterId, TTaskFilters } from "./my-tasks-filters.helpers";

type TOption = { readonly id: string; readonly label: string };

export function CheckboxGroup({
  title,
  options,
  selected,
  onToggle,
  hideTitle = false,
}: {
  title: string;
  options: readonly TOption[];
  selected: readonly string[];
  onToggle: (id: string) => void;
  hideTitle?: boolean;
}) {
  const checked = new Set(selected);
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className={hideTitle ? "sr-only" : "mb-2 text-14 font-semibold text-primary"}>{title}</legend>
      {options.map(({ id, label }) => (
        <label key={id} className="flex cursor-pointer items-center gap-3 text-13 text-primary">
          <input
            type="checkbox"
            className="size-4 cursor-pointer rounded border-subtle accent-[#135DDD]"
            checked={checked.has(id)}
            onChange={() => onToggle(id)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

export function TaskFilters({
  filters,
  onApply,
  organizations,
}: {
  filters: TTaskFilters;
  onApply: (filters: TTaskFilters) => void;
  organizations: { id: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const count = filterCount(filters);
  const excludedOrganizations = new Set(draft.excludedOrganizations);
  const toggleTaskFilter = (id: TTaskFilterId) =>
    setDraft((previous) => ({ ...previous, taskFilters: toggleValue(previous.taskFilters, id) }));
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(filters);
        setOpen(next);
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={count ? `Filter (${count} active)` : "Filter"}
            className={`flex cursor-pointer items-center gap-2 rounded border bg-white px-3 py-1.5 text-12 hover:bg-layer-1-hover dark:bg-surface-1 ${count ? "border-[#135DDD] text-[#135DDD]" : "border-subtle"}`}
          />
        }
      >
        <Filter className="size-3.5" />
        Filter
        {count > 0 && (
          <span className="grid size-4 place-items-center rounded-full bg-[#135DDD] text-10 text-white">{count}</span>
        )}
      </PopoverTrigger>
      <PopoverContent variant="text" align="end" sideOffset={8} aria-label="Filter My Tasks">
        <div className="flex max-h-[70vh] w-[280px] flex-col">
          <h2 className="mb-3 text-14 font-semibold text-primary">Filter My Tasks</h2>
          <div className="flex flex-col gap-4 overflow-y-auto pb-3">
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2 text-12 font-semibold text-secondary uppercase">Organisation</legend>
              <label className="flex cursor-pointer items-center gap-3 text-13 text-primary">
                <input
                  type="checkbox"
                  className="size-4 cursor-pointer rounded border-subtle accent-[#135DDD]"
                  checked={!draft.excludePersonal}
                  onChange={() => setDraft((previous) => ({ ...previous, excludePersonal: !previous.excludePersonal }))}
                />
                Personal
              </label>
              {organizations.map(({ id, label }) => (
                <label key={id} className="flex cursor-pointer items-center gap-3 text-13 text-primary">
                  <input
                    type="checkbox"
                    className="size-4 cursor-pointer rounded border-subtle accent-[#135DDD]"
                    checked={!excludedOrganizations.has(id)}
                    onChange={() =>
                      setDraft((previous) => ({
                        ...previous,
                        excludedOrganizations: toggleValue(previous.excludedOrganizations, id),
                      }))
                    }
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2 text-12 font-semibold text-secondary uppercase">Task Filters</legend>
              {TASK_FILTER_OPTIONS.map(({ id, label, description }) => (
                <div key={id}>
                  <label title={description} className="flex cursor-pointer items-center gap-3 text-13 text-primary">
                    <input
                      type="checkbox"
                      aria-describedby={`task-filter-${id}`}
                      className="size-4 cursor-pointer rounded border-subtle accent-[#135DDD]"
                      checked={draft.taskFilters.includes(id)}
                      onChange={() => toggleTaskFilter(id)}
                    />
                    {label}
                  </label>
                  <span id={`task-filter-${id}`} className="sr-only">
                    {description}
                  </span>
                </div>
              ))}
            </fieldset>
            <fieldset className="flex flex-col gap-2.5" aria-describedby="task-source-unavailable">
              <legend className="mb-2 text-12 font-semibold text-secondary uppercase">Sources</legend>
              {["PMS", "Clevdex"].map((source) => (
                <label key={source} className="flex items-center gap-3 text-13 text-secondary">
                  <input type="checkbox" className="size-4 accent-[#135DDD]" checked disabled readOnly />
                  {source}
                </label>
              ))}
              <p id="task-source-unavailable" className="text-11 text-secondary">
                Source filtering is unavailable.
              </p>
            </fieldset>
          </div>
          <div className="flex items-center justify-between border-t border-subtle pt-3">
            <button
              type="button"
              className="text-13 text-secondary underline hover:text-primary"
              onClick={() => setDraft(EMPTY_FILTERS)}
            >
              Reset
            </button>
            <button
              type="button"
              className="rounded bg-[#135DDD] px-4 py-1.5 text-13 font-medium text-white hover:bg-[#0F4FC0]"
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
