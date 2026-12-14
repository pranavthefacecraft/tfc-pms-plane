/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TProfileTask } from "@/hooks/use-my-profile";

export const TASK_FILTER_OPTIONS = [
  { id: "completion", label: "Completion Status", description: "Not completed" },
  { id: "assigned", label: "Assigned To", description: "Assigned to me, including my private tasks" },
  { id: "status", label: "Status", description: "Has a status set" },
  { id: "due", label: "Due Date", description: "Due in the next 1–3 days" },
  { id: "project", label: "Project", description: "Belongs to a project" },
] as const;
export type TTaskFilterId = (typeof TASK_FILTER_OPTIONS)[number]["id"];

export type TTaskFilters = {
  excludePersonal: boolean;
  excludedOrganizations: string[];
  taskFilters: TTaskFilterId[];
};

export const EMPTY_FILTERS: TTaskFilters = { excludePersonal: false, excludedOrganizations: [], taskFilters: [] };

export function toggleValue<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function filterCount(filters: TTaskFilters): number {
  return Number(filters.excludePersonal) + filters.excludedOrganizations.length + filters.taskFilters.length;
}

export function matchesTaskFilters(row: TProfileTask, filters: TTaskFilters, today: string, userId?: string): boolean {
  if (row.personal ? filters.excludePersonal : filters.excludedOrganizations.includes(row.organization.id))
    return false;
  const selected = filters.taskFilters;
  if (selected.includes("completion") && row.completed) return false;
  if (selected.includes("assigned") && (!userId || (row.project && !row.project.assignee_ids.includes(userId))))
    return false;
  const status = row.personal ? row.personal.status : row.project.status_name;
  if (selected.includes("status") && (!status?.trim() || status.trim().toLowerCase() === "no status")) return false;
  if (selected.includes("due") && (!row.due || row.due <= today || row.due > addDays(today, 3))) return false;
  return !selected.includes("project") || Boolean(row.project);
}
