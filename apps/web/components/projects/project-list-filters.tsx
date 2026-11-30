/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useId, useState } from "react";
import { Filter } from "lucide-react";
import { Checkbox } from "@makeplane/propel/components/checkbox";
import {
  Popover,
  PopoverBody,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@makeplane/propel/components/popover";
import { CheckboxGroup } from "@/components/profile/my-tasks-filters";
import { toggleValue } from "@/components/profile/my-tasks-filters.helpers";
import {
  EMPTY_LIST_FILTERS,
  LIST_ASSIGNEE_OPTIONS,
  LIST_DUE_OPTIONS,
  LIST_PRIORITY_OPTIONS,
  LIST_STATUS_OPTIONS,
  listFilterCount,
} from "./project-list.helpers";
import type { TProjectListFilterKey, TProjectListFilters } from "./project-list.helpers";

const GROUPS = [
  { key: "statuses", title: "Completion Status", options: LIST_STATUS_OPTIONS },
  { key: "assignees", title: "Assigned To", options: LIST_ASSIGNEE_OPTIONS },
  { key: "priorities", title: "Priority", options: LIST_PRIORITY_OPTIONS },
  { key: "due", title: "Due date", options: LIST_DUE_OPTIONS },
] as const satisfies readonly { key: TProjectListFilterKey; title: string; options: readonly unknown[] }[];

export function ProjectListFilters({
  filters,
  onApply,
  spacious = false,
}: {
  filters: TProjectListFilters;
  onApply: (filters: TProjectListFilters) => void;
  spacious?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const [expanded, setExpanded] = useState<TProjectListFilterKey[]>([]);
  const groupId = useId();
  const expandedGroups = new Set(expanded);
  const count = listFilterCount(filters);
  const toggle = (key: TProjectListFilterKey, id: string) =>
    setDraft((previous) => ({ ...previous, [key]: toggleValue(previous[key], id) }));
  const changeOpen = (next: boolean) => {
    if (next) {
      setDraft(filters);
      setExpanded(GROUPS.filter((group) => filters[group.key].length > 0).map((group) => group.key));
    }
    setOpen(next);
  };
  const toggleGroup = (key: TProjectListFilterKey) => {
    setExpanded((previous) => toggleValue(previous, key));
    if (expandedGroups.has(key)) setDraft((previous) => ({ ...previous, [key]: [] }));
  };
  const apply = () => {
    onApply(draft);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={count ? `Filter (${count} active)` : "Filter"}
            className={`inline-flex items-center justify-center gap-1 rounded-md border bg-white px-3 hover:bg-layer-1-hover dark:bg-surface-1 ${spacious ? "h-9 min-w-[100px] text-14" : "h-8 text-12"} ${count ? "border-[#135DDD] text-[#135DDD]" : "border-subtle"}`}
          />
        }
      >
        <Filter className="size-3.5" />
        Filter
        {count > 0 && (
          <span className="grid size-4 place-items-center rounded-full bg-[#135DDD] text-10 text-white">{count}</span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={4} aria-label="Filter project tasks">
        <div className="flex max-h-[70vh] min-h-0 w-[286px] max-w-[calc(100vw-4rem)] flex-col gap-2">
          <PopoverTitle>
            <span className="text-16 font-semibold text-primary">Filter Tasks</span>
          </PopoverTitle>
          <PopoverBody tabIndex={0}>
            {GROUPS.map((group) => (
              <div key={group.key}>
                <label
                  htmlFor={`${groupId}-${group.key}`}
                  className="flex min-h-[34px] cursor-pointer items-center justify-between gap-3 text-14 text-primary"
                >
                  {group.title}
                  <Checkbox
                    id={`${groupId}-${group.key}`}
                    aria-expanded={expandedGroups.has(group.key)}
                    aria-controls={expandedGroups.has(group.key) ? `${groupId}-${group.key}-options` : undefined}
                    checked={expandedGroups.has(group.key)}
                    onCheckedChange={() => toggleGroup(group.key)}
                  />
                </label>
                {expandedGroups.has(group.key) && (
                  <div id={`${groupId}-${group.key}-options`} className="border-l border-subtle py-2 pl-3">
                    <CheckboxGroup
                      title={group.title}
                      options={group.options}
                      selected={draft[group.key]}
                      onToggle={(id) => toggle(group.key, id)}
                      hideTitle
                    />
                  </div>
                )}
              </div>
            ))}
          </PopoverBody>
          <div className="mt-1 flex shrink-0 items-center justify-between border-t border-subtle pt-3">
            <button
              type="button"
              className="text-14 text-secondary underline hover:text-primary"
              onClick={() => {
                setDraft(EMPTY_LIST_FILTERS);
                setExpanded([]);
              }}
            >
              Reset
            </button>
            <button
              type="button"
              className="rounded-md bg-[#135DDD] px-3 py-1 text-14 font-medium text-white hover:bg-[#0F4FC0]"
              onClick={apply}
            >
              Apply
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
