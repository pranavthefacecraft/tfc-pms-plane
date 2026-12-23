import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { useSearchParams } from "react-router";
import { useSWRConfig } from "swr";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { setToast } from "@plane/blocks/toast";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProject } from "@/hooks/store/use-project";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useCurrentTime } from "@/hooks/use-current-time";
import { useMyProfileTasks } from "@/hooks/use-my-profile";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { orderedOrganizations } from "@/hooks/use-organization-projects";
import { IssuePeekOverview } from "@/components/issues/peek-overview";
import { EditTaskPanel } from "@/components/issues/issue-modal/edit-task-panel";
import { PageHead } from "@/components/core/page-title";
import { TaskSearch } from "@/components/common/task-search";
import { sortTasks, TaskSortMenu } from "@/components/common/task-sort";
import type { TaskSortOrder } from "@/components/common/task-sort";
import { zonedDateKey } from "@/components/home/activity-overview.helpers";
import { IssueService } from "@/services/issue/issue.service";
import { personalTaskError, personalTaskService } from "@/services/personal-task.service";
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
import type { TTaskDateGroup, TTimelineDates } from "./my-tasks-board.helpers";

const issueService = new IssueService();

const canMove = (row: TProfileTask) =>
  row.organization.role >= 15 && (Boolean(row.personal) || (row.project?.project_role ?? 0) >= 15);

function useMyTasks(workspaceSlug: string) {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchedPersonalTask = searchParams.get("personal_task");
  const { data: user } = useUser();
  const { allowPermissions, fetchUserWorkspaceInfo, fetchUserProjectPermissions } = useUserPermissions();
  const { fetchProjectDetails } = useProject();
  const { mutate } = useSWRConfig();
  const { workspaces } = useWorkspace();
  const organizations = orderedOrganizations(workspaces);
  const allTasks = useMyProfileTasks(organizations, user?.id);
  const { currentTime } = useCurrentTime();
  const { peekIssue, setPeekIssue } = useIssueDetail();
  const canEditPersonal = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.WORKSPACE,
    workspaceSlug
  );
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [editing, setEditing] = useState<TProfileTask | null>(null);
  const [openingTask, setOpeningTask] = useState(false);
  useEffect(() => {
    if (!searchedPersonalTask || !allTasks.data) return;
    const task = allTasks.data.find(
      (item) => item.organization.slug === workspaceSlug && item.personal?.id === searchedPersonalTask
    );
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
  }, [searchedPersonalTask, allTasks.data, setSearchParams, workspaceSlug]);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const openedWorkspace = useRef<string | null>(null);
  const opening = useRef(false);
  const { refresh: refreshTasks } = allTasks;
  const refreshRef = useRef(refreshTasks);
  useEffect(() => {
    refreshRef.current = refreshTasks;
  }, [refreshTasks]);
  useEffect(() => {
    if (!peekIssue && openedWorkspace.current) {
      const slug = openedWorkspace.current;
      openedWorkspace.current = null;
      void Promise.all([
        refreshRef.current(slug),
        mutate((key) => Array.isArray(key) && key[0] === "my-task-subtasks" && key[1] === slug),
      ]).catch((error: unknown) => console.error("Could not refresh task data", error));
    }
  }, [peekIssue, mutate]);
  const rows = allTasks.data ?? [];
  const today = zonedDateKey(currentTime, user?.user_timezone);
  const scoped = rows.filter((row) => matchesTaskFilters(row, filters, today, user?.id));
  const visible = scoped.filter((row) => row.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const filtered = Boolean(query || filterCount(filters));
  const reset = () => {
    setQuery("");
    setFilters(EMPTY_FILTERS);
  };
  const runUpdate = async (row: TProfileTask, success: string, update: () => Promise<void>) => {
    setBusy((previous) => new Set(previous).add(row.key));
    try {
      await update();
      await allTasks.refresh(row.organization.slug);
      setToast({ type: "success", title: success });
      return true;
    } catch (error) {
      setToast({
        type: "error",
        title: "Could not update task",
        message: error instanceof Error ? error.message : personalTaskError(error, "Please try again."),
      });
      return false;
    } finally {
      setBusy((previous) => {
        const next = new Set(previous);
        next.delete(row.key);
        return next;
      });
    }
  };
  const move = (row: TProfileTask, column: TTaskDateGroup) =>
    runUpdate(row, "Task rescheduled", async () => {
      if (!canMove(row)) throw new Error("You do not have permission to change this task.");
      const target_date = dateForTaskGroup(column, today);
      const start = row.personal?.start_date ?? row.project?.start_date;
      if (target_date && start && target_date < start)
        throw new Error("Due date must be on or after the task's start date.");
      if (row.personal) {
        await personalTaskService.update(row.organization.slug, row.personal.id, { target_date });
        return;
      }
      await issueService.patchIssue(row.organization.slug, row.project.project_id, row.project.id, { target_date });
    });
  const open = async (row: TProfileTask) => {
    if (opening.current) return;
    if (row.personal) {
      if (peekIssue) setPeekIssue(undefined);
      setEditing(row);
      return;
    }
    opening.current = true;
    setOpeningTask(true);
    try {
      const slug = row.organization.slug;
      await Promise.all([
        fetchUserWorkspaceInfo(slug, { background: true }),
        fetchUserProjectPermissions(slug),
        ...(canMove(row) ? [fetchProjectDetails(slug, row.project.project_id)] : []),
      ]);
      if (canMove(row)) {
        if (peekIssue) setPeekIssue(undefined);
        setEditing(row);
      } else {
        setEditing(null);
        openedWorkspace.current = slug;
        setPeekIssue({ workspaceSlug: slug, projectId: row.project.project_id, issueId: row.project.id });
      }
    } catch (error) {
      console.error("Could not load task permissions", error);
      setToast({ type: "error", title: "Could not open task", message: "Please try again." });
    } finally {
      opening.current = false;
      setOpeningTask(false);
    }
  };
  const closeEditing = () => {
    if (!editing) return;
    const slug = editing.organization.slug;
    setEditing(null);
    void Promise.all([
      allTasks.refresh(slug),
      mutate((key) => Array.isArray(key) && key[0] === "my-task-subtasks" && key[1] === slug),
    ]).catch((error: unknown) => console.error("Could not refresh task data", error));
  };
  const reschedule = (row: TProfileTask, dates: TTimelineDates) =>
    runUpdate(row, "Task rescheduled", async () => {
      if (!canMove(row)) throw new Error("You do not have permission to change this task.");
      if (row.personal) await personalTaskService.update(row.organization.slug, row.personal.id, dates);
      else await issueService.patchIssue(row.organization.slug, row.project.project_id, row.project.id, dates);
    }).then(() => undefined);
  return {
    user,
    canEditPersonal,
    allTasks,
    organizations,
    query,
    setQuery,
    filters,
    setFilters,
    editing,
    closeEditing,
    openingTask,
    busy,
    scoped,
    visible,
    today,
    filtered,
    reset,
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
  refresh,
}: {
  workspaceSlug: string;
  userId?: string;
  rows: TProfileTask[];
  filtered: boolean;
  reset: () => void;
  today: string;
  busy: Set<string>;
  onOpen: (row: TProfileTask) => void;
  onMove: (row: TProfileTask, column: TTaskDateGroup) => Promise<boolean>;
  canMove: (row: TProfileTask) => boolean;
  refresh: (workspaceSlug: string) => Promise<void>;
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
        refresh={refresh}
        renderAddTask={
          userId
            ? (column, isEmpty) => (
                <ProfileCreateTaskButton
                  workspaceSlug={workspaceSlug}
                  userId={userId}
                  label="Add task"
                  appearance={isEmpty ? "inline" : "link"}
                  className={isEmpty ? "justify-start bg-[#EAF2FF] px-8 hover:bg-[#DFEBFF]" : undefined}
                  ariaLabel={`Add task in ${column.label}`}
                  defaultDueDate={dateForTaskGroup(column.id, today)}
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
  workspaceSlugs: string[];
  userId?: string;
  canEditPersonal: boolean;
  rows: TProfileTask[];
  scopedRows: TProfileTask[];
  query: string;
  filtered: boolean;
  reset: () => void;
  today: string;
  busy: Set<string>;
  onOpen: (row: TProfileTask) => void;
  onMove: (row: TProfileTask, column: TTaskDateGroup) => Promise<boolean>;
  canMove: (row: TProfileTask) => boolean;
  onReschedule: (row: TProfileTask, dates: TTimelineDates) => Promise<void>;
  refresh: (workspaceSlug: string) => Promise<void>;
}) {
  if (layout === "files")
    return (
      <MyTasksFiles
        workspaceSlugs={props.workspaceSlugs}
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
        canEdit={(row) => !props.busy.has(row.key) && props.canMove(row)}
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
    allTasks,
    organizations,
    query,
    setQuery,
    filters,
    setFilters,
    editing,
    closeEditing,
    openingTask,
    busy,
    scoped,
    visible,
    today,
    filtered,
    reset,
    move,
    canMove,
    open,
    reschedule,
  } = useMyTasks(workspaceSlug);
  const [layout, setLayout] = useState<TLayout>("list");
  const [sort, setSort] = useState<TaskSortOrder>("default");
  const projectOrganizationIds = new Set(
    (allTasks.data ?? []).filter((row) => row.project).map((row) => row.organization.id)
  );
  const filterOrganizations = organizations.filter(
    (organization) => !organization.is_personal || projectOrganizationIds.has(organization.id)
  );
  const organizationNameCounts = new Map<string, number>();
  for (const organization of filterOrganizations) {
    const name = organization.name.toLocaleLowerCase();
    organizationNameCounts.set(name, (organizationNameCounts.get(name) ?? 0) + 1);
  }
  const listRows = sortTasks(visible, sort, today, (row) => ({
    name: row.name,
    due: row.due,
    completed: row.completed,
    updatedAt: row.personal?.updated_at ?? row.project?.updated_at,
  }));
  return (
    <div className="relative h-full">
      {/* The shared timeline's full-screen mode renders into this container. */}
      <div id="full-screen-portal" className="absolute inset-0 w-full empty:hidden" />
      <main className="bg-pms-content h-full overflow-y-auto px-5 py-6 md:px-8 dark:bg-surface-1" aria-label="My Tasks">
        <PageHead title="My Tasks" />
        <div className="w-full">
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
                organizations={filterOrganizations.map((organization) => ({
                  id: organization.id,
                  label:
                    (organizationNameCounts.get(organization.name.toLocaleLowerCase()) ?? 0) > 1
                      ? `${organization.name} (${organization.slug})`
                      : organization.is_personal || organization.name.toLocaleLowerCase() === "personal"
                        ? `${organization.name} (organisation)`
                        : organization.name,
                }))}
              />
              {(layout === "list" || layout === "board") && <TaskSortMenu value={sort} onChange={setSort} />}
              <TaskSearch
                query={query}
                setQuery={setQuery}
                placeholder="Search Task Name"
                className="bg-white dark:bg-surface-1"
              />
            </div>
          </div>
          {allTasks.error && allTasks.data && (
            <div role="alert" className="py-2 text-13">
              Could not refresh your tasks. Showing previously loaded data.{" "}
              <button type="button" className="text-[#135DDD] underline" onClick={() => void allTasks.mutate()}>
                Retry
              </button>
            </div>
          )}
          {!allTasks.data || !user ? (
            <TaskLoadState failed={!!allTasks.error} onRetry={() => void allTasks.mutate()} />
          ) : layout === "list" ? (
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
              onMove={move}
              onOpen={(row) => void open(row)}
              manualOrder={sort === "default"}
            />
          ) : (
            <TaskViews
              layout={layout}
              workspaceSlug={workspaceSlug}
              workspaceSlugs={organizations.map((organization) => organization.slug)}
              userId={user?.id}
              canEditPersonal={canEditPersonal}
              rows={layout === "board" ? listRows : visible}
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
              refresh={allTasks.refresh}
            />
          )}
        </div>
        <IssuePeekOverview />
        {openingTask && (
          <p role="status" className="py-3 text-12 text-secondary">
            Opening task...
          </p>
        )}
        {editing?.project && (
          <EditTaskPanel
            key={editing.key}
            slug={editing.organization.slug}
            projectId={editing.project.project_id}
            issueId={editing.project.id}
            onClose={closeEditing}
            dismissOnOutsideClick
          />
        )}
        {editing?.personal && (
          <PersonalTaskDialog
            key={editing.key}
            workspaceSlug={editing.organization.slug}
            task={editing.personal}
            presentation="side-panel"
            onClose={closeEditing}
            dismissOnOutsideClick
            onSaved={() =>
              void allTasks
                .refresh(editing.organization.slug)
                .catch((error: unknown) => console.error("Could not refresh task data", error))
            }
          />
        )}
      </main>
    </div>
  );
});
