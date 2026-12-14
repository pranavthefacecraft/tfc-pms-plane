import type { TMyTaskListItem } from "@/services/workspace-my-tasks.service";
import type { TPersonalTask } from "@/services/personal-task.service";
import { addDays } from "./my-tasks-filters.helpers";
export type TaskRow = { key: string; name: string; due: string | null; completed: boolean } & (
  | { personal: TPersonalTask; project?: never }
  | { project: TMyTaskListItem; personal?: never }
);

export const TASK_DATE_GROUPS = [
  { id: "overdue", label: "Overdue", badge: "bg-[#FDEBEC] text-[#C2410C]", title: "text-danger-primary" },
  { id: "today", label: "Due Today", badge: "bg-[#FDEBEC] text-[#C2410C]", title: "text-danger-primary" },
  { id: "soon", label: "Due Soon", badge: "bg-[#E6F6F1] text-[#009E79]", title: "text-[#00875A]" },
  { id: "later", label: "Later", badge: "bg-[#E7F0FF] text-[#135DDD]", title: "text-[#135DDD]" },
  { id: "undated", label: "No Due Date", badge: "bg-[#EEF1F5] text-[#536175]", title: "text-primary" },
] as const;
export type TTaskDateGroup = (typeof TASK_DATE_GROUPS)[number]["id"];

export function taskDateGroup(due: string | null, today: string): TTaskDateGroup {
  if (!due) return "undated";
  if (due < today) return "overdue";
  if (due === today) return "today";
  return due <= addDays(today, 3) ? "soon" : "later";
}

export function dateForTaskGroup(group: TTaskDateGroup, today: string): string | null {
  const offsets: Record<TTaskDateGroup, number | null> = { overdue: -1, today: 0, soon: 1, later: 4, undated: null };
  const offset = offsets[group];
  return offset === null ? null : addDays(today, offset);
}

/** Maps project section names independently of My Tasks date groups. */
export function sectionColumn(name: string | null | undefined): "todo" | "progress" | "review" | "done" | null {
  const normalized = (name ?? "").toLocaleLowerCase().replace(/[^a-z]/g, "");
  if (!normalized) return null;
  if (normalized.includes("review")) return "review";
  if (normalized.includes("progress")) return "progress";
  if (normalized === "todo" || normalized === "todos") return "todo";
  if (normalized === "done" || normalized === "complete" || normalized === "completed") return "done";
  return null;
}

/** The fields the task calendar needs; My Tasks rows and project List/Board tasks both fit it. */
export type TCalendarRow = {
  key: string;
  name: string;
  due: string | null;
  completed: boolean;
  personal?: { start_date: string | null } | null;
  project?: { start_date: string | null } | null;
};

export function taskStart(row: TCalendarRow) {
  const start = row.personal?.start_date ?? row.project?.start_date ?? null;
  return start ?? row.due;
}

/** A task appears on every day from its start date through its due date. */
export function rowOnDate(row: TCalendarRow, day: string) {
  const start = taskStart(row);
  const end = row.due ?? start;
  return Boolean(start && end && start <= day && day <= end);
}

export type TTimelineDates = { start_date?: string; target_date?: string };

/** The fields the task timeline needs; My Tasks rows and project tasks both fit it. */
export type TTimelineRow = TCalendarRow & {
  project?: {
    start_date: string | null;
    project_id?: string | null;
    project_identifier?: string | null;
    sequence_id?: number | null;
    state_color?: string | null;
  } | null;
};

/** Converts a task row into the block data shape the shared Gantt timeline store expects. */
export function timelineBlock(row: TTimelineRow, index: number) {
  return {
    id: row.key,
    name: row.name,
    sort_order: index,
    start_date: row.personal?.start_date ?? row.project?.start_date ?? null,
    target_date: row.due,
    project_id: row.project?.project_id ?? null,
  };
}

export function timelineColor(row: TTimelineRow) {
  if (row.personal) return "#135DDD";
  return row.project?.state_color || "#00845C";
}

/** Keeps only the dates the timeline changed, ignoring empty values. */
export function timelineDates(update: { start_date?: string | null; target_date?: string | null }): TTimelineDates {
  const dates: TTimelineDates = {};
  if (update.start_date) dates.start_date = update.start_date;
  if (update.target_date) dates.target_date = update.target_date;
  return dates;
}
