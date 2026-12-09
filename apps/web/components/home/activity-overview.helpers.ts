import { addDays, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import sortBy from "lodash-es/sortBy";
import type { TPersonalTask } from "@/services/personal-task.service";
import type { TScheduledProjectTask } from "@/services/workspace-my-tasks.service";

export type TCalendarView = "day" | "week" | "month";
export const activityFilterGroups = {
  sources: [
    ["pms", "PMS"],
    ["clevdex", "Clevdex"],
  ],
  types: [
    ["task", "Task"],
    ["meeting", "Meeting"],
    ["appointment", "Appointment"],
    ["other", "Other"],
  ],
} as const;
type TActivityFilterKey =
  | (typeof activityFilterGroups)[keyof typeof activityFilterGroups][number][0]
  | "personal"
  | "company";
export type TActivityFilter = Record<TActivityFilterKey, boolean> & Partial<Record<`workspace:${string}`, boolean>>;
export const defaultActivityFilter: TActivityFilter = {
  pms: true,
  clevdex: true,
  personal: true,
  company: true,
  task: true,
  meeting: true,
  appointment: true,
  other: true,
};
export const isActivityFilterActive = (filter: TActivityFilter) => Object.values(filter).includes(false);
// Activity currently contains only PMS tasks; Clevdex and non-task types are reserved for future sources.
export function matchesActivityFilter(task: TOverviewTask, filter: TActivityFilter) {
  if (!filter.pms || !filter.task) return false;
  return task.personal || task.personalWorkspace
    ? filter.personal
    : filter.company && (!task.workspaceSlug || filter[`workspace:${task.workspaceSlug}`] !== false);
}
export type TOverviewTask = {
  key: string;
  workspaceSlug?: string;
  workspaceName?: string;
  personalWorkspace?: boolean;
  name: string;
  start_date: string | null;
  target_date: string | null;
  completed_at: string | null;
  completed: boolean;
} & ({ personal: TPersonalTask; project?: never } | { project: TScheduledProjectTask; personal?: never });

export const activityOrganisationName = (task: TOverviewTask, workspaceName: string) =>
  task.personal || task.personalWorkspace ? "Personal" : task.workspaceName || workspaceName;

export const dateKey = (date: Date) => format(date, "yyyy-MM-dd");

export function zonedDateKey(date: Date, timeZone?: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}

export function calendarDays(anchor: Date, view: TCalendarView) {
  if (view === "day") return [anchor];
  const start = startOfWeek(view === "month" ? startOfMonth(anchor) : anchor, { weekStartsOn: 1 });
  const end = endOfWeek(view === "month" ? endOfMonth(anchor) : anchor, { weekStartsOn: 1 });
  const days: Date[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

export function overviewTasks(
  personal: TPersonalTask[],
  projects: TScheduledProjectTask[],
  timeZone?: string
): TOverviewTask[] {
  return sortBy(
    [
      ...personal.map((task) => ({
        ...task,
        target_date:
          !task.start_date && !task.target_date ? zonedDateKey(new Date(task.created_at), timeZone) : task.target_date,
        key: `personal-${task.id}`,
        completed: Boolean(task.completed_at),
        personal: task,
      })),
      ...projects.map((task) => ({
        ...task,
        key: `project-${task.id}`,
        completed: task.state_group === "completed",
        project: task,
      })),
    ],
    ["name", "key"]
  );
}

export function taskOnDate(task: TOverviewTask, day: string) {
  const start = task.start_date ?? task.target_date;
  const end = task.target_date ?? task.start_date;
  return Boolean(start && end && start <= day && day <= end);
}

// The calendar shows each task once, on its due date (or start date when no due date is set).
export const taskCalendarDate = (task: TOverviewTask) => task.target_date ?? task.start_date;

export function taskActiveToday(task: TOverviewTask, today: string, timeZone?: string) {
  const source = task.personal ?? task.project;
  const createdToday =
    !source.start_date && !source.target_date && zonedDateKey(new Date(source.created_at), timeZone) === today;
  return (
    (!task.completed &&
      (taskOnDate(task, today) || (!!source.target_date && source.target_date < today) || createdToday)) ||
    (task.completed && task.completed_at !== null && zonedDateKey(new Date(task.completed_at), timeZone) === today)
  );
}
