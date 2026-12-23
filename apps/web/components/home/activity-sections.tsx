import { format, isSameMonth, isSameYear, parseISO } from "date-fns";
import {
  CalendarDays,
  BriefcaseBusiness,
  Check,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  UserRound,
  Pencil,
  Share2,
  Trash2,
} from "lucide-react";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@makeplane/propel/components/menu";
import { Calendar } from "@makeplane/propel/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import { sortTasks, SortMenu } from "@/components/common/task-sort";
import { TaskSearch } from "@/components/common/task-search";
import type { TCalendarView, TOverviewTask } from "./activity-overview.helpers";
import { activityOrganisationName, dateKey, taskCalendarDate } from "./activity-overview.helpers";
import { ActivityFilter } from "./activity-filter";
import { defaultActivityFilter, matchesActivityFilter } from "./activity-overview.helpers";

type TaskSectionProps = {
  tasks: TOverviewTask[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onOpenTask: (task: TOverviewTask) => void;
};

const panelClass = "rounded-xl border border-[#E2E6EF] bg-surface-1 dark:border-subtle";
const panelPadding = "p-4 sm:p-5";
const calendarViews = ["day", "week", "month"] as const;
const activitySortOptions = [
  { value: "default", label: "Default order" },
  { value: "due-asc", label: "Due / time (earliest first)" },
  { value: "due-desc", label: "Due / time (latest first)" },
  { value: "name", label: "Activity name (A–Z)" },
  { value: "organization", label: "Organisation (A–Z)" },
] as const;
type ActivitySortOrder = (typeof activitySortOptions)[number]["value"];
type TaskActions = {
  onShareTask: (task: TOverviewTask) => void;
  onDeleteTask: (task: TOverviewTask) => void;
  canDeleteTask: (task: TOverviewTask) => boolean;
};

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="p-6 text-center text-13 text-danger-primary">
      Could not load your tasks.{" "}
      <button type="button" className="underline" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

function CalendarTask({
  task,
  onOpen,
  workspaceName,
}: {
  task: TOverviewTask;
  onOpen: (task: TOverviewTask) => void;
  workspaceName: string;
}) {
  const source = task.personal ?? task.project;
  return (
    <button
      type="button"
      onClick={() => onOpen(task)}
      className="dark:bg-emerald-950 dark:hover:bg-emerald-900 flex w-full min-w-0 flex-col items-start gap-1 rounded bg-[#E6F7EF] px-2 py-2 text-left text-12 hover:bg-[#D5F0E3]"
      title={task.name}
    >
      <span className="dark:text-emerald-200 text-11 text-[#00845C]">
        {source.target_date ? `Due ${format(parseISO(source.target_date), "d MMM")}` : "No due date"}
      </span>
      <span className={`flex items-start gap-1 ${task.completed ? "line-through" : ""}`}>
        {task.completed && <Check className="mt-0.5 size-3 shrink-0" aria-label="Completed" />}
        <span className="line-clamp-2 break-words">
          {activityOrganisationName(task, workspaceName)} · {task.name}
        </span>
      </span>
    </button>
  );
}

export type TActivityAssignee = { id: string; name: string };

function ActivityAssignees({
  people,
  task,
  renderAssigneePicker,
}: {
  people: TActivityAssignee[];
  task: TOverviewTask;
  renderAssigneePicker: (task: TOverviewTask) => ReactNode;
}) {
  return (
    <div className="flex items-center">
      <div className="flex -space-x-1">
        {people.slice(0, 2).map((person) => (
          <span
            key={person.id}
            title={person.name || "Team member"}
            aria-label={person.name || "Team member"}
            className="border-surface-1 flex size-6 items-center justify-center rounded-full border bg-[#135DDD] text-11 font-medium text-white"
          >
            {person.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")
              .toUpperCase() || <UserRound className="size-3" />}
          </span>
        ))}
        {people.length > 2 && (
          <span
            title={people
              .slice(2)
              .map((person) => person.name)
              .join(", ")}
            aria-label={`${people.length - 2} more assignees`}
            className="border-surface-1 flex size-6 items-center justify-center rounded-full border bg-[#EAF2FF] text-11 font-medium text-[#135DDD]"
          >
            +{people.length - 2}
          </span>
        )}
      </div>
      {task.project && renderAssigneePicker(task)}
    </div>
  );
}

function ActivityTaskRow({
  task,
  people,
  onOpenTask,
  onShareTask,
  onDeleteTask,
  canDeleteTask,
  today,
  workspaceName,
  renderAssigneePicker,
}: {
  task: TOverviewTask;
  people: TActivityAssignee[];
  onOpenTask: (task: TOverviewTask) => void;
  today: string;
  workspaceName: string;
  renderAssigneePicker: (task: TOverviewTask) => ReactNode;
} & TaskActions) {
  const source = task.personal ?? task.project;
  return (
    <tr className="border-t border-[#E8EDF5] hover:bg-layer-1-hover dark:border-subtle">
      <td className="py-3 pr-3 pl-4 sm:pl-5">
        <button type="button" className="block w-full text-left" onClick={() => onOpenTask(task)}>
          <span className={`flex items-center gap-1.5 text-13 font-medium ${task.completed ? "line-through" : ""}`}>
            {task.completed && <Check className="size-3 shrink-0" aria-label="Completed" />}
            <span className="line-clamp-2 break-words">{task.name}</span>
          </span>
          <span className="mt-0.5 block text-11 text-secondary">
            {task.project ? `Task · ${task.project.project_name}` : "Personal task"}
          </span>
        </button>
      </td>
      <td className="px-2 py-3 text-12">
        <span className={`block truncate ${task.personal ? "text-[#B65B27]" : "text-[#9147FF]"}`}>
          <span aria-hidden="true">● </span>
          {activityOrganisationName(task, workspaceName)}
        </span>
      </td>
      <td className="px-2 py-3">
        <ActivityAssignees people={people} task={task} renderAssigneePicker={renderAssigneePicker} />
      </td>
      <td className="px-2 py-3">
        <span className="dark:bg-emerald-950 dark:text-emerald-200 inline-block min-w-14 rounded-full bg-[#ECFDF5] px-3 py-0.5 text-center text-11 text-[#00664F]">
          PMS
        </span>
      </td>
      <td className="px-2 py-3 text-12 text-secondary">
        {source.target_date ? (
          <span className={!task.completed && source.target_date < today ? "text-[#E5484D]" : undefined}>
            Due{" "}
            <time dateTime={source.target_date}>
              {source.target_date === today ? "today" : format(parseISO(source.target_date), "d MMM")}
            </time>
          </span>
        ) : source.start_date ? (
          <span>
            Starts <time dateTime={source.start_date}>{format(parseISO(source.start_date), "d MMM")}</time>
          </span>
        ) : (
          <span>No due date</span>
        )}
      </td>
      <td className="py-1.5 pr-4 text-center sm:pr-5">
        <Menu>
          <MenuTrigger
            render={
              <button
                type="button"
                aria-label={`Actions for ${task.name}`}
                className="inline-flex rounded p-1 text-secondary hover:bg-layer-2"
              >
                <MoreHorizontal className="size-4" />
              </button>
            }
          />
          <MenuContent side="bottom" align="end">
            <MenuItem label="Edit" icon={<Pencil className="size-4" />} onClick={() => onOpenTask(task)} />
            <MenuItem label="Share" icon={<Share2 className="size-4" />} onClick={() => onShareTask(task)} />
            <MenuSeparator />
            <MenuItem
              label="Delete"
              icon={<Trash2 className="size-4" />}
              variant="danger"
              disabled={!canDeleteTask(task)}
              onClick={() => onDeleteTask(task)}
            />
          </MenuContent>
        </Menu>
      </td>
    </tr>
  );
}

export function TodayActivity({
  tasks,
  assignees,
  loading,
  error,
  onRetry,
  onOpenTask,
  onShareTask,
  onDeleteTask,
  canDeleteTask,
  emptyActivityActions,
  today,
  workspaceName,
  workspaces,
  renderAssigneePicker,
}: TaskSectionProps &
  TaskActions & {
    assignees: Record<string, TActivityAssignee[]>;
    emptyActivityActions?: ReactNode;
    today: string;
    workspaceName: string;
    workspaces?: { slug: string; name: string }[];
    renderAssigneePicker: (task: TOverviewTask) => ReactNode;
  }) {
  const [filter, setFilter] = useState(defaultActivityFilter);
  const [sort, setSort] = useState<ActivitySortOrder>("default");
  const [query, setQuery] = useState("");
  const filteredTasks = tasks.filter(
    (task) =>
      matchesActivityFilter(task, filter) && task.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  );
  const visibleTasks =
    sort === "organization"
      ? // oxlint-disable-next-line unicorn/no-array-sort -- sort a fresh copy; the web target lacks toSorted.
        filteredTasks.sort((a, b) =>
          activityOrganisationName(a, workspaceName).localeCompare(activityOrganisationName(b, workspaceName))
        )
      : sortTasks(filteredTasks, sort, today, (task) => ({
          name: task.name,
          due: (task.personal ?? task.project).target_date,
          completed: task.completed,
        }));
  return (
    <section aria-labelledby="todays-activity-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="todays-activity-title" className="text-16 font-semibold">
          Today&apos;s Activity
        </h2>
        {!emptyActivityActions && (
          <div className="flex flex-wrap items-center gap-2">
            <ActivityFilter workspaceName={workspaceName} workspaces={workspaces} value={filter} onApply={setFilter} />
            {tasks.length > 0 && <SortMenu value={sort} onChange={setSort} options={activitySortOptions} />}
            <TaskSearch
              query={query}
              setQuery={setQuery}
              noun="activity"
              placeholder="Search Activity Name"
              className="bg-white dark:bg-surface-1"
            />
          </div>
        )}
      </div>
      <div className={`${panelClass} min-h-40`}>
        {error ? (
          <LoadError onRetry={onRetry} />
        ) : loading ? (
          <p role="status" className="p-6 text-13 text-secondary">
            Loading today&apos;s activity...
          </p>
        ) : emptyActivityActions ? (
          <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="flex size-9 items-center justify-center rounded-full bg-[#EAF2FF] text-[#135DDD]">
              <BriefcaseBusiness className="size-4" aria-hidden="true" />
            </span>
            <h3 className="text-16 font-semibold">Let&apos;s Get Started</h3>
            <p className="text-13 text-secondary">Create your first task or project.</p>
            <div className="flex flex-wrap justify-center gap-2">{emptyActivityActions}</div>
          </div>
        ) : visibleTasks.length ? (
          <div className="overflow-x-auto py-4 sm:py-5">
            <table
              aria-label="Today's activity tasks"
              className="w-full min-w-[800px] table-fixed border-collapse text-left"
            >
              <thead>
                <tr className="font-normal text-11 text-secondary">
                  <th scope="col" className="font-normal w-[32%] pt-0 pb-4 pl-4 sm:pb-5 sm:pl-5">
                    ACTIVITY
                  </th>
                  <th scope="col" className="font-normal w-[16%] px-2 pt-0 pb-4 sm:pb-5">
                    ORGANISATION
                  </th>
                  <th scope="col" className="font-normal w-[15%] px-2 pt-0 pb-4 sm:pb-5">
                    PEOPLE
                  </th>
                  <th scope="col" className="font-normal w-[12%] px-2 pt-0 pb-4 sm:pb-5">
                    SOURCE
                  </th>
                  <th scope="col" className="font-normal w-[17%] px-2 pt-0 pb-4 sm:pb-5">
                    DUE / TIME
                  </th>
                  <th scope="col" className="font-normal w-[8%] pt-0 pr-4 pb-4 text-center sm:pr-5 sm:pb-5">
                    ACTIONS
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleTasks.map((task) => (
                  <ActivityTaskRow
                    key={task.key}
                    task={task}
                    people={assignees[task.key] ?? []}
                    today={today}
                    workspaceName={workspaceName}
                    renderAssigneePicker={renderAssigneePicker}
                    onOpenTask={onOpenTask}
                    onShareTask={onShareTask}
                    onDeleteTask={onDeleteTask}
                    canDeleteTask={canDeleteTask}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex min-h-40 flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="flex size-9 items-center justify-center rounded-full bg-[#EAF2FF] text-[#135DDD]">
              <Check className="size-4" aria-hidden="true" />
            </span>
            <h3 className="text-16 font-semibold">{tasks.length ? "No matching activity" : "No Activity Yet"}</h3>
            <p className="text-13 text-secondary">
              {tasks.length
                ? "Change your filters or search to show today's tasks."
                : "Your tasks and events will appear here."}
            </p>
            {tasks.length > 0 && (
              <button
                type="button"
                className="text-13 text-[#135DDD] underline"
                onClick={() => {
                  setFilter(defaultActivityFilter);
                  setQuery("");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function CalendarDay({
  day,
  view,
  today,
  tasks,
  onOpenTask,
  workspaceName,
}: {
  day: Date;
  view: TCalendarView;
  today: string;
  workspaceName: string;
} & Pick<TaskSectionProps, "tasks" | "onOpenTask">) {
  const [expanded, setExpanded] = useState(false);
  const key = dateKey(day);
  const limit = view === "day" ? tasks.length : 2;
  const visible = expanded ? tasks : tasks.slice(0, limit);
  return (
    <div
      aria-label={format(day, "EEEE, d MMMM yyyy")}
      className={`min-w-0 border-r border-b border-[#E8EDF5] p-2 dark:border-subtle ${view === "month" ? "min-h-36" : "min-h-56"} ${key === today ? "bg-[#F7FAFF] dark:bg-layer-1" : ""}`}
    >
      <p className="mb-2 text-12 font-bold text-[#135DDD]">{format(day, "EEE d")}</p>
      <div className="flex flex-col gap-2">
        {visible.map((task) => (
          <CalendarTask key={task.key} task={task} onOpen={onOpenTask} workspaceName={workspaceName} />
        ))}
        {!tasks.length && <span className="text-11 text-secondary">No tasks</span>}
        {tasks.length > limit && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={`${expanded ? "Show fewer tasks" : `Show ${tasks.length - limit} more tasks`} for ${format(day, "d MMMM yyyy")}`}
            className="py-0.5 text-left text-11 text-[#135DDD]"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Show less" : `+${tasks.length - limit} more`}
          </button>
        )}
      </div>
    </div>
  );
}

function CalendarGrid({
  days,
  view,
  today,
  tasks,
  todayTasks,
  onOpenTask,
  workspaceName,
}: {
  days: Date[];
  view: TCalendarView;
  today: string;
  workspaceName: string;
  todayTasks: TOverviewTask[];
} & Pick<TaskSectionProps, "tasks" | "onOpenTask">) {
  const daysWithTasks = days.map((day) => {
    const key = dateKey(day);
    const scheduled = tasks.filter((task) => taskCalendarDate(task) === key);
    const dayTasks = key === today ? [...scheduled, ...todayTasks] : scheduled;
    return { day, key, tasks: Array.from(new Map(dayTasks.map((task) => [task.key, task])).values()) };
  });
  const hasSchedule = daysWithTasks.some((day) => day.tasks.length > 0);
  return (
    <div className="relative overflow-x-auto rounded-lg border border-[#E8EDF5] dark:border-subtle">
      <div className={`grid ${view === "day" ? "grid-cols-1" : "min-w-[700px] grid-cols-7"}`}>
        {daysWithTasks.map(({ day, key, tasks: dayTasks }) => {
          return (
            <CalendarDay
              key={`${view}-${key}`}
              day={day}
              view={view}
              today={today}
              tasks={dayTasks}
              onOpenTask={onOpenTask}
              workspaceName={workspaceName}
            />
          );
        })}
      </div>
      {!hasSchedule && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-1/70 p-4 text-center">
          <CalendarDays className="size-6 text-secondary" aria-hidden="true" />
          <h3 className="text-14 font-semibold">No schedule yet</h3>
          <p className="text-13 text-secondary">Your scheduled tasks will appear here.</p>
        </div>
      )}
    </div>
  );
}

export function ActivityCalendar({
  days,
  anchor,
  view,
  today,
  tasks,
  todayTasks,
  loading,
  error,
  onRetry,
  onOpenTask,
  onNavigate,
  onToday,
  onDateChange,
  onViewChange,
  createAction,
  disabled = false,
  workspaceName,
}: {
  days: Date[];
  anchor: Date;
  view: TCalendarView;
  today: string;
  onNavigate: (direction: -1 | 1) => void;
  onToday: () => void;
  onDateChange: (date: Date) => void;
  onViewChange: (view: TCalendarView) => void;
  createAction?: ReactNode;
  disabled?: boolean;
  workspaceName: string;
  todayTasks: TOverviewTask[];
} & TaskSectionProps) {
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [hoveredView, setHoveredView] = useState<TCalendarView | null>(null);
  return (
    <section aria-labelledby="activity-calendar-title" className={`${panelClass} ${panelPadding}`}>
      {disabled && (
        <p id="calendar-disabled-reason" className="sr-only">
          Calendar is unavailable when there are no tasks today or in the displayed period.
        </p>
      )}
      <fieldset
        disabled={disabled}
        aria-describedby={disabled ? "calendar-disabled-reason" : undefined}
        className={disabled ? "w-full min-w-0 opacity-30" : "w-full min-w-0"}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="activity-calendar-title" className="text-16 font-semibold">
            User&apos;s Calendar
          </h2>
          {createAction}
        </div>
        <div className="my-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous period"
              className="flex size-8 items-center justify-center rounded-md border border-[#D9E5FF] text-[#135DDD] hover:bg-[#EAF2FF]"
              onClick={() => onNavigate(-1)}
            >
              <ChevronLeft className="size-4" />
            </button>
            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    aria-label="Choose calendar date"
                    aria-live="polite"
                    className="min-w-36 cursor-pointer rounded-md border border-[#D9E5FF] px-3 py-1.5 text-center text-12 font-bold text-[#135DDD] hover:bg-[#EAF2FF]"
                  />
                }
              >
                {view === "week"
                  ? `${format(days[0], isSameYear(days[0], days[days.length - 1]) ? "MMM d" : "MMM d, yyyy")}–${format(days[days.length - 1], isSameMonth(days[0], days[days.length - 1]) ? "d, yyyy" : "MMM d, yyyy")}`
                  : format(anchor, view === "day" ? "d MMMM yyyy" : "MMMM yyyy")}
              </PopoverTrigger>
              <PopoverContent variant="text" side="bottom" align="start" aria-label="Choose calendar date">
                <Calendar
                  mode="single"
                  selected={anchor}
                  defaultMonth={anchor}
                  weekStartsOn={1}
                  showOutsideDays
                  onSelect={(date) => {
                    if (!date) return;
                    onDateChange(date);
                    setDatePickerOpen(false);
                  }}
                />
              </PopoverContent>
            </Popover>
            <button
              type="button"
              aria-label="Next period"
              className="flex size-8 items-center justify-center rounded-md border border-[#D9E5FF] text-[#135DDD] hover:bg-[#EAF2FF]"
              onClick={() => onNavigate(1)}
            >
              <ChevronRight className="size-4" />
            </button>
            <button
              type="button"
              className="rounded-md border border-[#D9E5FF] px-3 py-1.5 text-12 font-medium text-[#135DDD] hover:bg-[#EAF2FF]"
              onClick={onToday}
            >
              Today
            </button>
          </div>
          <div
            role="group"
            aria-label="Calendar view"
            className="relative flex rounded-lg bg-[#EAF2FF] p-1"
            onMouseLeave={() => setHoveredView(null)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setHoveredView(null);
            }}
          >
            <span
              aria-hidden="true"
              data-calendar-hover
              className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-md bg-white transition-transform duration-200 ease-out motion-reduce:transition-none"
              style={{
                transform: `translateX(${calendarViews.indexOf(hoveredView ?? view) * 100}%)`,
              }}
            />
            {calendarViews.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => onViewChange(option)}
                onMouseEnter={() => setHoveredView(option)}
                onFocus={() => setHoveredView(option)}
                className={`relative z-10 w-20 cursor-pointer rounded-md py-1 text-12 hover:text-[#135DDD] focus-visible:outline-2 focus-visible:outline-[#135DDD] ${view === option ? "font-medium text-[#135DDD]" : "text-secondary"}`}
              >
                {option[0].toUpperCase() + option.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {error ? (
          <LoadError onRetry={onRetry} />
        ) : loading ? (
          <p role="status" className="p-6 text-13 text-secondary">
            Loading schedule...
          </p>
        ) : (
          <CalendarGrid
            days={days}
            view={view}
            today={today}
            tasks={tasks}
            todayTasks={todayTasks}
            onOpenTask={onOpenTask}
            workspaceName={workspaceName}
          />
        )}
        <div className="mt-2 flex items-center gap-1.5 text-11 text-secondary">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-[#00845C]" />
          PMS tasks
        </div>
      </fieldset>
    </section>
  );
}
import { useState } from "react";
import type { ReactNode } from "react";
