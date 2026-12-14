import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { useSearchParams } from "react-router";
import useSWR, { useSWRConfig } from "swr";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { setToast } from "@plane/blocks/toast";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useCurrentTime } from "@/hooks/use-current-time";
import { useMyProfileTasks } from "@/hooks/use-my-profile";
import { orderedOrganizations } from "@/hooks/use-organization-projects";
import { IssuePeekOverview } from "@/components/issues/peek-overview";
import { PageHead } from "@/components/core/page-title";
import { TaskSearch } from "@/components/common/task-search";
import { sortTasks, TaskSortMenu } from "@/components/common/task-sort";
import type { TaskSortOrder } from "@/components/common/task-sort";
import { zonedDateKey } from "@/components/home/activity-overview.helpers";
import { IssueService } from "@/services/issue/issue.service";
import { MyTasksService } from "@/services/workspace-my-tasks.service";
import { personalTaskError, personalTaskService, personalTasksKey } from "@/services/personal-task.service";
import type { TPersonalTask } from "@/services/personal-task.service";
import { ProfileCreateTaskButton } from "./create-task-button";
import { PersonalTaskDialog } from "./personal-task-dialog";
import { MyTasksBoard } from "./my-tasks-board";
import { MyTasksCalendar } from "./my-tasks-calendar";
import { MyTasksTimeline } from "./my-tasks-timeline";
import { MyTasksFiles } from "./my-tasks-files";
import { MyTasksList } from "./my-tasks-list";
import { TaskFilters } from "./my-tasks-filters";
import { EMPTY_FILTERS, filterCount, matchesTaskFilters } from "./my-tasks-filters.helpers";
import { dateForTaskGroup } from "./my-tasks-board.helpers";
import type { TTaskDateGroup, TaskRow, TTimelineDates } from "./my-tasks-board.helpers";

const taskService = new MyTasksService();
const issueService = new IssueService();

function useMyTasks(workspaceSlug: string) {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchedPersonalTask = searchParams.get("personal_task");
  const { data: user } = useUser();
  const { allowPermissions } = useUserPermissions();
  const { currentTime } = useCurrentTime();
  const { peekIssue, setPeekIssue } = useIssueDetail();
  const { mutate: globalMutate } = useSWRConfig();
  const canEditPersonal = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.WORKSPACE,
    workspaceSlug
  );
  const personal = useSWR(user && canEditPersonal ? personalTasksKey(workspaceSlug, user.id) : null, () =>
    personalTaskService.list(workspaceSlug)
  );
  const assigned = useSWR(user ? ["my-tasks-list", workspaceSlug, user.id] : null, () =>
    taskService.all(workspaceSlug)
  );
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [editing, setEditing] = useState<TPersonalTask | null>(null);
  useEffect(() => {
    if (!searchedPersonalTask || !personal.data) return;
    const task = personal.data.find((item) => item.id === searchedPersonalTask);
    if (task) setEditing(task);
    else
      setToast({
        type: "error",
        title: "Personal task not available",
        message: "It may have been removed or moved to a project.",
      });
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("personal_task");
        return next;
      },
      { replace: true }
    );
  }, [searchedPersonalTask, personal.data, setSearchParams]);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const { mutate: refreshAssigned } = assigned;
  const wasPeekOpen = useRef(false);
  useEffect(() => {
    if (peekIssue) wasPeekOpen.current = true;
    else if (wasPeekOpen.current) {
      wasPeekOpen.current = false;
      void refreshAssigned();
    }
  }, [peekIssue, refreshAssigned]);
  const rows: TaskRow[] = [
    ...(personal.data ?? []).map((task) => ({
      key: `personal-${task.id}`,
      name: task.name,
      due: task.target_date,
      completed: Boolean(task.completed_at),
      personal: task,
    })),
    ...(assigned.data ?? []).map((task) => ({
      key: `project-${task.id}`,
      name: task.name,
      due: task.target_date,
      completed: task.state_group === "completed",
      project: task,
    })),
  ];
  const projects = Array.from(
    new Map((assigned.data ?? []).map((task) => [task.project_id, task.project_name])).entries()
  );
  const today = zonedDateKey(currentTime, user?.user_timezone);
  const scoped = rows.filter((row) => matchesTaskFilters(row, filters, today));
  const visible = scoped.filter((row) => row.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const failed = Boolean(personal.error || assigned.error);
  const loading = !user || assigned.isLoading || (canEditPersonal && personal.isLoading);
  const filtered = Boolean(query || filterCount(filters));
  const reset = () => {
    setQuery("");
    setFilters(EMPTY_FILTERS);
  };
  const refresh = async () => {
    await globalMutate((key) =>
      Array.isArray(key)
        ? key[0] === "my-profile-tasks" ||
          (["personal-tasks", "my-tasks-list", "activity-schedule"].includes(String(key[0])) &&
            key[1] === workspaceSlug)
        : typeof key === "string" &&
          (key.startsWith(`HOME_MY_TASKS_${workspaceSlug}_`) ||
            key.startsWith(`CURRENT_WORKSPACE_PROFILE_ISSUES_${workspaceSlug}_`))
    );
  };
  const runUpdate = async (row: TaskRow, success: string, update: () => Promise<void>) => {
    setBusy((previous) => new Set(previous).add(row.key));
    try {
      await update();
      await refresh();
      setToast({ type: "success", title: success });
    } catch (error) {
      setToast({
        type: "error",
        title: "Could not update task",
        message: error instanceof Error ? error.message : personalTaskError(error, "Please try again."),
      });
    } finally {
      setBusy((previous) => {
        const next = new Set(previous);
        next.delete(row.key);
        return next;
      });
    }
  };
  const canMove = (row: TaskRow) =>
    canEditPersonal && (Boolean(row.personal) || (row.project?.project_role ?? 0) >= 15);
  const move = (row: TaskRow, column: TTaskDateGroup) =>
    runUpdate(row, "Task rescheduled", async () => {
      if (!canMove(row)) throw new Error("You do not have permission to change this task.");
      const target_date = dateForTaskGroup(column, today);
      const start = row.personal?.start_date ?? row.project?.start_date;
      if (target_date && start && target_date < start)
        throw new Error("Due date must be on or after the task's start date.");
      if (row.personal) {
        await personalTaskService.update(workspaceSlug, row.personal.id, { target_date });
        return;
      }
      await issueService.patchIssue(workspaceSlug, row.project.project_id, row.project.id, { target_date });
    });
  const open = (row: TaskRow) => {
    if (row.personal) setEditing(row.personal);
    else setPeekIssue({ workspaceSlug, projectId: row.project.project_id, issueId: row.project.id });
  };
  const reschedule = (row: TaskRow, dates: TTimelineDates) =>
    runUpdate(row, "Task rescheduled", async () => {
      if (row.personal) await personalTaskService.update(workspaceSlug, row.personal.id, dates);
      else await issueService.patchIssue(workspaceSlug, row.project.project_id, row.project.id, dates);
    });
  return {
    user,
    canEditPersonal,
    personal,
    assigned,
    query,
    setQuery,
    filters,
    setFilters,
    editing,
    setEditing,
    busy,
    projects,
    scoped,
    visible,
    failed,
    loading,
    today,
    filtered,
    reset,
    refresh,
    move,
    canMove,
    open,
    reschedule,
  };
}

function BoardView({
  workspaceSlug,
  userId,
  rows,
  filtered,
  reset,
  today,
  busy,
  onOpen,
  onMove,
  canMove,
}: {
  workspaceSlug: string;
  userId?: string;
  rows: TaskRow[];
  filtered: boolean;
  reset: () => void;
  today: string;
  busy: Set<string>;
  onOpen: (row: TaskRow) => void;
  onMove: (row: TaskRow, column: TTaskDateGroup) => Promise<void>;
  canMove: (row: TaskRow) => boolean;
}) {
  return (
    <>
      {filtered && !rows.length && (
        <p className="mb-3 text-13 text-secondary">
          No matching tasks.
          <button type="button" className="ml-2 text-[#135DDD] underline" onClick={reset}>
            Clear filters
          </button>
        </p>
      )}
      <MyTasksBoard
        rows={rows}
        today={today}
        busy={busy}
        onOpen={onOpen}
        onMove={onMove}
        canMove={canMove}
        renderAddTask={
          userId
            ? (column) => (
                <ProfileCreateTaskButton
                  workspaceSlug={workspaceSlug}
                  userId={userId}
                  label="Add task"
                  appearance="inline"
                  ariaLabel={`Add task in ${column.label}`}
                />
              )
            : undefined
        }
      />
    </>
  );
}
const VIEW_TABS = [
  { id: "list", label: "List" },
  { id: "board", label: "Board" },
  { id: "calendar", label: "Task Calendar" },
  { id: "timeline", label: "Timeline" },
  { id: "files", label: "Files" },
] as const;
type TLayout = (typeof VIEW_TABS)[number]["id"];

function ViewTabs({ layout, onChange }: { layout: TLayout; onChange: (layout: TLayout) => void }) {
  return (
    <div className="mb-5 flex border-b border-subtle" role="tablist" aria-label="My Tasks views">
      {VIEW_TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={layout === id}
          onClick={() => onChange(id)}
          className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2 text-13 ${layout === id ? "border-[#135DDD] text-[#135DDD]" : "border-transparent text-secondary hover:text-primary"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function TaskLoadState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return failed ? (
    <div role="alert" className="py-8 text-13">
      Could not load your tasks.{" "}
      <button type="button" className="text-[#135DDD] underline" onClick={onRetry}>
        Retry
      </button>
    </div>
  ) : (
    <p role="status" className="py-8 text-13 text-secondary">
      Loading tasks...
    </p>
  );
}

function TaskViews({
  layout,
  canEditPersonal,
  userId,
  ...props
}: {
  layout: TLayout;
  workspaceSlug: string;
  userId?: string;
  canEditPersonal: boolean;
  rows: TaskRow[];
  scopedRows: TaskRow[];
  query: string;
  filtered: boolean;
  reset: () => void;
  today: string;
  busy: Set<string>;
  onOpen: (row: TaskRow) => void;
  onMove: (row: TaskRow, column: TTaskDateGroup) => Promise<void>;
  canMove: (row: TaskRow) => boolean;
  onReschedule: (row: TaskRow, dates: TTimelineDates) => Promise<void>;
}) {
  if (layout === "files")
    return (
      <MyTasksFiles
        workspaceSlug={props.workspaceSlug}
        userId={userId}
        rows={props.scopedRows}
        query={props.query}
        onOpen={props.onOpen}
      />
    );
  if (layout === "calendar") return <MyTasksCalendar rows={props.rows} today={props.today} onOpen={props.onOpen} />;
  if (layout === "timeline")
    return (
      <MyTasksTimeline
        rows={props.rows}
        canEdit={(row) => !props.busy.has(row.key) && (Boolean(row.project) || canEditPersonal)}
        onOpen={props.onOpen}
        onReschedule={props.onReschedule}
      />
    );
  if (layout === "board") return <BoardView {...props} userId={canEditPersonal ? userId : undefined} />;
  return null;
}
export const MyTasksPage = observer(function MyTasksPage({ workspaceSlug }: { workspaceSlug: string }) {
  const {
    user,
    canEditPersonal,
    personal,
    assigned,
    query,
    setQuery,
    filters,
    setFilters,
    editing,
    setEditing,
    busy,
    projects,
    scoped,
    visible,
    failed,
    loading,
    today,
    filtered,
    reset,
    refresh,
    move,
    canMove,
    open,
    reschedule,
  } = useMyTasks(workspaceSlug);
  const [layout, setLayout] = useState<TLayout>("list");
  const [sort, setSort] = useState<TaskSortOrder>("default");
  const { workspaces } = useWorkspace();
  const allTasks = useMyProfileTasks(orderedOrganizations(workspaces), user?.id);
  const listRows = sortTasks(
    (allTasks.data ?? []).filter(
      (row) =>
        matchesTaskFilters(row, filters, today) &&
        row.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
    ),
    sort,
    today,
    (row) => ({
      name: row.name,
      due: row.due,
      completed: row.completed,
      updatedAt: row.personal?.updated_at ?? row.project?.updated_at,
    })
  );
  const listProjects = Array.from(
    new Map(
      (allTasks.data ?? []).flatMap((row) =>
        row.project ? [[row.project.project_id, row.project.project_name] as const] : []
      )
    ).entries()
  );
  return (
    <div className="relative h-full">
      {/* The shared timeline's full-screen mode renders into this container. */}
      <div id="full-screen-portal" className="absolute inset-0 w-full empty:hidden" />
      <main className="bg-pms-content h-full overflow-y-auto px-5 py-6 md:px-8 dark:bg-surface-1" aria-label="My Tasks">
        <PageHead title="My Tasks" />
        <div className="mx-auto max-w-[1400px]">
          <header className="mb-5 flex items-center gap-3">
            <span
              className="grid size-8 place-items-center rounded-full bg-[#135DDD] text-12 text-white"
              aria-hidden="true"
            >
              {(user?.display_name || user?.first_name || "My").slice(0, 2).toUpperCase()}
            </span>
            <h1 className="text-24 font-semibold">My Tasks</h1>
          </header>
          <ViewTabs layout={layout} onChange={setLayout} />
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            {user && canEditPersonal ? (
              <ProfileCreateTaskButton
                workspaceSlug={workspaceSlug}
                userId={user.id}
                label="Add task"
                className="rounded-full! bg-[#135DDD]!"
              />
            ) : (
              <span />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <TaskFilters
                filters={filters}
                onApply={setFilters}
                projects={layout === "list" ? listProjects : projects}
              />
              {layout === "list" && <TaskSortMenu value={sort} onChange={setSort} />}
              <TaskSearch query={query} setQuery={setQuery} />
            </div>
          </div>
          {layout === "list" ? (
            allTasks.error || allTasks.isLoading || !allTasks.data || !user ? (
              <TaskLoadState failed={!!allTasks.error} onRetry={() => void allTasks.mutate()} />
            ) : (
              <MyTasksList
                rows={listRows}
                today={today}
                workspaceSlug={workspaceSlug}
                userId={user.id}
                canCreate={canEditPersonal}
                busy={allTasks.busy}
                filtered={filtered}
                reset={reset}
                toggle={allTasks.toggle}
                refresh={allTasks.refresh}
              />
            )
          ) : failed || loading ? (
            <TaskLoadState
              failed={failed}
              onRetry={() => {
                void assigned.mutate();
                void personal.mutate();
              }}
            />
          ) : (
            <TaskViews
              layout={layout}
              workspaceSlug={workspaceSlug}
              userId={user?.id}
              canEditPersonal={canEditPersonal}
              rows={visible}
              scopedRows={scoped}
              query={query}
              filtered={filtered}
              reset={reset}
              today={today}
              busy={busy}
              onOpen={open}
              onMove={move}
              canMove={canMove}
              onReschedule={reschedule}
            />
          )}
        </div>
        <IssuePeekOverview />
        {editing && (
          <PersonalTaskDialog
            workspaceSlug={workspaceSlug}
            task={editing}
            onClose={() => setEditing(null)}
            onSaved={async () => {
              setEditing(null);
              await refresh();
            }}
          />
        )}
      </main>
    </div>
  );
});
