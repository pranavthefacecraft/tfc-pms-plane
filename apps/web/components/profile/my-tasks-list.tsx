import { Fragment, useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Check, ChevronDown, ChevronRight, GripVertical } from "lucide-react";
import { setToast } from "@plane/blocks/toast";
import { customFields } from "@/components/projects/custom-fields/service";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useUserPermissions, useUserProfile } from "@/hooks/store/user";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { IssueService } from "@/services/issue/issue.service";
import { personalTaskError, personalTaskService } from "@/services/personal-task.service";
import { projectTaskListKey } from "@/services/project/project-task-list.service";
import { MyTasksService } from "@/services/workspace-my-tasks.service";
import { TASK_DATE_GROUPS, dateForTaskGroup, taskDateGroup } from "./my-tasks-board.helpers";
import type { TTaskDateGroup } from "./my-tasks-board.helpers";
import { TaskAssigneesCell, TaskDueDateCell, TaskPriorityCell, TaskStatusCell } from "./my-tasks-properties";
import { PersonalTaskDialog } from "./personal-task-dialog";
import { ProfileCreateTaskButton } from "./create-task-button";
import { MySubtasks, MyTaskCounts, MyTaskExpand } from "./my-task-counts";
import { dropEdge, setTaskDragPreview } from "./my-tasks-drag";
import type { TDropEdge } from "./my-tasks-drag";

const issueService = new IssueService();
const tasksService = new MyTasksService();
export function MyTasksList({
  rows,
  today,
  workspaceSlug,
  userId,
  canCreate,
  busy,
  filtered,
  reset,
  toggle,
  refresh,
  onMove,
  manualOrder,
}: {
  rows: TProfileTask[];
  today: string;
  workspaceSlug: string;
  userId: string;
  canCreate: boolean;
  busy: Set<string>;
  filtered: boolean;
  reset: () => void;
  toggle: (task: TProfileTask) => Promise<void>;
  refresh: (workspaceSlug: string) => Promise<void>;
  onMove: (task: TProfileTask, group: TTaskDateGroup) => Promise<boolean>;
  manualOrder: boolean;
}) {
  const { peekIssue, setPeekIssue } = useIssueDetail();
  const { mutate } = useSWRConfig();
  const { fetchUserWorkspaceInfo, fetchUserProjectPermissions } = useUserPermissions();
  const { data: profile } = useUserProfile();
  const [collapsed, setCollapsed] = useState<Set<TTaskDateGroup>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<TProfileTask | null>(null);
  const [opening, setOpening] = useState(false);
  const [updating, setUpdating] = useState<Set<string>>(new Set());
  const [ordering, setOrdering] = useState(false);
  const [dropTarget, setDropTarget] = useState<
    | { type: "group"; group: TTaskDateGroup }
    | { type: "task"; key: string; edge: TDropEdge }
    | { type: "parent"; key: string }
    | { type: "subtask"; key: string; childId: string; edge: TDropEdge }
    | null
  >(null);
  const {
    data: order,
    error: orderError,
    mutate: mutateOrder,
  } = useSWR(["my-task-order", userId], () => tasksService.order());
  const dragging = useRef<
    | { type: "task"; task: TProfileTask }
    | { type: "subtask"; task: TProfileTask; childId: string; siblings: string[] }
    | null
  >(null);
  const pendingRef = useRef<Set<string> | null>(null);
  if (!pendingRef.current) pendingRef.current = new Set();
  const pending = pendingRef.current;
  const openingRef = useRef(false);
  const openedWorkspace = useRef<string | null>(null);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    if (!peekIssue && openedWorkspace.current) {
      const slug = openedWorkspace.current;
      openedWorkspace.current = null;
      void refreshRef.current(slug);
      void mutate((key) => Array.isArray(key) && key[0] === "my-task-subtasks" && key[1] === slug);
    }
  }, [peekIssue, mutate]);
  const open = async (task: TProfileTask) => {
    if (openingRef.current) return;
    if (task.personal) {
      if (peekIssue) setPeekIssue(undefined);
      setEditing(task);
      return;
    }
    setEditing(null);
    openingRef.current = true;
    setOpening(true);
    try {
      const slug = task.organization.slug;
      await Promise.all([fetchUserWorkspaceInfo(slug, { background: true }), fetchUserProjectPermissions(slug)]);
      openedWorkspace.current = slug;
      setPeekIssue({ workspaceSlug: slug, projectId: task.project.project_id, issueId: task.project.id });
    } catch (error) {
      console.error("Could not load task permissions", error);
      setToast({ type: "error", title: "Could not open task", message: "Please try again." });
    } finally {
      openingRef.current = false;
      setOpening(false);
    }
  };
  const updateProperty = async (task: TProfileTask, save: () => Promise<unknown>) => {
    if (pending.has(task.key)) return;
    pending.add(task.key);
    setUpdating(new Set(pending));
    try {
      await save();
      await Promise.all([
        refresh(task.organization.slug),
        ...(task.project
          ? [
              mutate(projectTaskListKey(task.organization.slug, task.project.project_id)),
              mutate(["task-custom-field-values", task.organization.slug, task.project.project_id, task.project.id]),
            ]
          : []),
      ]);
    } catch (error) {
      console.error("Could not update task", error);
      setToast({
        type: "error",
        title: "Could not update task",
        message: error instanceof Error ? error.message : personalTaskError(error, "Please try again."),
      });
    } finally {
      pending.delete(task.key);
      setUpdating(new Set(pending));
    }
  };
  const canDrag = (task: TProfileTask) =>
    manualOrder &&
    Boolean(order) &&
    !ordering &&
    !busy.has(task.key) &&
    !updating.has(task.key) &&
    task.organization.role >= 15 &&
    (Boolean(task.personal) || (task.project?.project_role ?? 0) >= 15);
  const savePosition = async (source: string, before: string | null, known: string[]) => {
    if (!order) throw new Error("Task order has not loaded.");
    const next = [...order];
    const seen = new Set(next);
    for (const key of known) {
      if (!seen.has(key)) {
        next.push(key);
        seen.add(key);
      }
    }
    const withoutSource = next.filter((key) => key !== source);
    const index = before ? withoutSource.indexOf(before) : -1;
    withoutSource.splice(index < 0 ? withoutSource.length : index, 0, source);
    await mutateOrder(await tasksService.saveOrder(withoutSource, order), { revalidate: false });
  };
  const dropTask = async (task: TProfileTask, group: TTaskDateGroup, before: TProfileTask | null) => {
    if (!canDrag(task) || before?.key === task.key) return;
    setOrdering(true);
    try {
      if (taskDateGroup(task.due, today) !== group && !(await onMove(task, group))) return;
      await savePosition(
        task.key,
        before?.key ?? null,
        rows.map((row) => row.key)
      );
    } catch (error) {
      console.error("Could not save task order", error);
      void mutateOrder();
      setToast({
        type: "error",
        title: "Could not save task order",
        message: "Order may have changed elsewhere. Please try again.",
      });
    } finally {
      setOrdering(false);
    }
  };
  const dropSubtask = async (
    source: Extract<NonNullable<typeof dragging.current>, { type: "subtask" }>,
    target: TProfileTask,
    before: string | null,
    siblings: string[]
  ) => {
    const from = source.task.project;
    const to = target.project;
    if (!from || !to || !canDrag(source.task) || !canDrag(target)) return;
    if (source.task.organization.id !== target.organization.id || from.project_id !== to.project_id) {
      setToast({ type: "error", title: "Subtasks can only move within the same project" });
      return;
    }
    if (source.childId === before || source.childId === to.id) return;
    const key = (id: string) => `${target.organization.id}:subtask:${id}`;
    setOrdering(true);
    try {
      if (from.id !== to.id) {
        await issueService.patchIssue(target.organization.slug, to.project_id, source.childId, { parent_id: to.id });
        await Promise.all([
          refresh(target.organization.slug),
          mutate(
            (cacheKey) =>
              Array.isArray(cacheKey) && cacheKey[0] === "my-task-subtasks" && cacheKey[1] === target.organization.slug
          ),
          mutate(projectTaskListKey(target.organization.slug, to.project_id)),
        ]);
      }
      await savePosition(key(source.childId), before ? key(before) : null, [...source.siblings, ...siblings].map(key));
    } catch (error) {
      console.error("Could not move subtask", error);
      void mutateOrder();
      setToast({
        type: "error",
        title: "Could not complete subtask move",
        message: "The parent may have changed. Please refresh and try again.",
      });
    } finally {
      setOrdering(false);
    }
  };
  const rank = new Map((order ?? []).map((key, index) => [key, index]));
  const byGroup = new Map<TTaskDateGroup, TProfileTask[]>();
  const sortedRows = [...rows];
  if (manualOrder) {
    // oxlint-disable-next-line unicorn/no-array-sort -- Sort a copy; the web target lacks toSorted.
    sortedRows.sort((a, b) => (rank.get(a.key) ?? Infinity) - (rank.get(b.key) ?? Infinity));
  }
  for (const task of sortedRows) {
    const id = taskDateGroup(task.due, today);
    const tasks = byGroup.get(id) ?? [];
    tasks.push(task);
    byGroup.set(id, tasks);
  }
  const groups = TASK_DATE_GROUPS.map(({ id, label, title }) => ({ id, label, title, tasks: byGroup.get(id) ?? [] }));
  return (
    <>
      <div className="w-full overflow-x-auto">
        <table
          className="w-full min-w-[1050px] table-fixed text-left text-13"
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))
              setDropTarget(null);
          }}
        >
          <thead className="bg-[#EAF2FF] text-10 text-[#536987] uppercase dark:bg-layer-1 dark:text-secondary">
            <tr>
              <th className="w-[32%] px-3 py-3 font-medium">Name</th>
              <th className="w-[10%] px-2 py-3 font-medium">Due date</th>
              <th className="w-[12%] px-2 py-3 font-medium">Assigned to</th>
              <th className="w-[13%] px-2 py-3 font-medium">Organisation</th>
              <th className="w-[15%] px-2 py-3 font-medium">Projects</th>
              <th className="w-[9%] px-2 py-3 font-medium">Priority</th>
              <th className="w-[9%] px-2 py-3 font-medium">Status</th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody
              key={group.id}
              aria-label={group.label}
              onDragOver={(event) => {
                if (dragging.current?.type === "task") {
                  event.preventDefault();
                  setDropTarget((previous) =>
                    previous?.type === "group" && previous.group === group.id
                      ? previous
                      : { type: "group", group: group.id }
                  );
                }
              }}
              onDrop={(event) => {
                if (dragging.current?.type !== "task") return;
                event.preventDefault();
                const source = dragging.current.task;
                dragging.current = null;
                setDropTarget(null);
                void dropTask(source, group.id, null);
              }}
            >
              <tr className="border-b border-subtle bg-surface-1">
                <th scope="rowgroup" colSpan={7} className="px-3 py-2 text-left">
                  <button
                    type="button"
                    aria-expanded={!collapsed.has(group.id)}
                    onClick={() =>
                      setCollapsed((previous) => {
                        const next = new Set(previous);
                        if (next.has(group.id)) next.delete(group.id);
                        else next.add(group.id);
                        return next;
                      })
                    }
                    className={`inline-flex items-center gap-1.5 font-semibold ${group.title}`}
                  >
                    {collapsed.has(group.id) ? (
                      <ChevronRight className="size-3.5" />
                    ) : (
                      <ChevronDown className="size-3.5" />
                    )}
                    {group.label}
                  </button>
                </th>
              </tr>
              {!collapsed.has(group.id) &&
                group.tasks.map((task, index) => (
                  <Fragment key={task.key}>
                    <tr
                      className={`border-b border-subtle bg-surface-1 hover:bg-layer-transparent-hover ${
                        dropTarget?.type === "task" && dropTarget.key === task.key
                          ? dropTarget.edge === "before"
                            ? "shadow-[inset_0_2px_0_#135DDD]"
                            : expanded.has(task.key) && task.project?.subtask_count
                              ? ""
                              : "shadow-[inset_0_-2px_0_#135DDD]"
                          : dropTarget?.type === "parent" && dropTarget.key === task.key
                            ? "bg-[#EAF2FF] outline outline-1 outline-[#135DDD]"
                            : ""
                      }`}
                      onDragOver={(event) => {
                        const source = dragging.current;
                        if (!source) return;
                        event.preventDefault();
                        event.stopPropagation();
                        if (source.type === "task") {
                          const edge = dropEdge(event.currentTarget, event.clientY);
                          setDropTarget((previous) =>
                            source.task.key === task.key
                              ? null
                              : previous?.type === "task" && previous.key === task.key && previous.edge === edge
                                ? previous
                                : { type: "task", key: task.key, edge }
                          );
                        } else {
                          const from = source.task.project;
                          const to = task.project;
                          const valid =
                            from &&
                            to &&
                            canDrag(task) &&
                            source.task.organization.id === task.organization.id &&
                            from.project_id === to.project_id &&
                            source.childId !== to.id;
                          setDropTarget((previous) =>
                            valid
                              ? previous?.type === "parent" && previous.key === task.key
                                ? previous
                                : { type: "parent", key: task.key }
                              : null
                          );
                        }
                      }}
                      onDrop={(event) => {
                        const source = dragging.current;
                        if (!source) return;
                        event.preventDefault();
                        event.stopPropagation();
                        dragging.current = null;
                        setDropTarget(null);
                        if (source.type === "task")
                          void dropTask(
                            source.task,
                            group.id,
                            dropEdge(event.currentTarget, event.clientY) === "before"
                              ? task
                              : (group.tasks[index + 1] ?? null)
                          );
                        else void dropSubtask(source, task, null, []);
                      }}
                    >
                      <td className="px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Drag task ${task.name}`}
                            draggable={canDrag(task)}
                            disabled={!canDrag(task)}
                            title={manualOrder ? "Drag to reorder or reschedule" : "Choose Default order to drag"}
                            className="cursor-grab text-secondary disabled:cursor-not-allowed disabled:opacity-40"
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = "move";
                              event.dataTransfer.setData("text/plain", task.key);
                              setTaskDragPreview(event.dataTransfer, event.currentTarget, task.name);
                              dragging.current = { type: "task", task };
                            }}
                            onDragEnd={() => {
                              dragging.current = null;
                              setDropTarget(null);
                            }}
                          >
                            <GripVertical className="size-3.5" />
                          </button>
                          <MyTaskExpand
                            task={task}
                            expanded={expanded.has(task.key)}
                            onExpand={() =>
                              setExpanded((previous) => {
                                const next = new Set(previous);
                                if (next.has(task.key)) next.delete(task.key);
                                else next.add(task.key);
                                return next;
                              })
                            }
                          />
                          <button
                            type="button"
                            aria-label={`${task.completed ? "Reopen" : "Complete"} ${task.name}`}
                            aria-pressed={task.completed}
                            disabled={busy.has(task.key) || updating.has(task.key) || task.organization.role < 15}
                            onClick={() => void toggle(task)}
                            className={`grid size-4 shrink-0 place-items-center rounded-full border disabled:opacity-50 ${task.completed ? "border-[#009E79] bg-[#009E79] text-white" : "border-[#A8B5C9]"}`}
                          >
                            {task.completed && <Check className="size-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void open(task)}
                            className="min-w-0 truncate text-left hover:underline"
                          >
                            {task.name}
                          </button>
                          <MyTaskCounts task={task} />
                        </div>
                      </td>
                      <td
                        className={`px-2 py-2 text-12 ${task.due && task.due <= today && !task.completed ? "text-danger-primary" : "text-secondary"}`}
                      >
                        <TaskDueDateCell
                          task={task}
                          today={today}
                          canEdit={
                            task.organization.role >= 15 &&
                            (Boolean(task.personal) || (task.project?.project_role ?? 0) >= 15)
                          }
                          busy={busy.has(task.key) || updating.has(task.key)}
                          weekStartsOn={profile?.start_of_the_week}
                          onChange={(target_date) =>
                            void updateProperty(task, () =>
                              task.personal
                                ? personalTaskService.update(task.organization.slug, task.personal.id, { target_date })
                                : issueService.patchIssue(
                                    task.organization.slug,
                                    task.project.project_id,
                                    task.project.id,
                                    {
                                      target_date,
                                    }
                                  )
                            )
                          }
                        />
                      </td>
                      <td className="px-2 py-2">
                        <TaskAssigneesCell
                          task={task}
                          userId={userId}
                          canEdit={
                            task.organization.role >= 15 &&
                            (Boolean(task.personal) || (task.project?.project_role ?? 0) >= 15)
                          }
                          busy={busy.has(task.key) || updating.has(task.key)}
                          onAdd={(memberId) => {
                            const project = task.project;
                            if (project)
                              void updateProperty(task, () =>
                                issueService.patchIssue(task.organization.slug, project.project_id, project.id, {
                                  assignee_ids: [...project.assignee_ids, memberId],
                                })
                              );
                          }}
                        />
                      </td>
                      <td className="truncate px-2 py-2 text-12">
                        <span className={task.organization.is_personal ? "text-[#C45716]" : "text-[#9855FF]"}>
                          • {task.organization.is_personal ? "Personal" : task.organization.name}
                        </span>
                      </td>
                      <td className="truncate px-2 py-2 text-12">
                        {task.project ? (
                          <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded bg-layer-1 px-2 py-1">
                            <span className="size-2 shrink-0 rounded-sm bg-[#009E79]" />
                            <span className="truncate">{task.project.project_name}</span>
                          </span>
                        ) : (
                          <span className="text-secondary">No Project</span>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <TaskPriorityCell
                          task={task}
                          canEdit={
                            task.organization.role >= 15 &&
                            (Boolean(task.personal) || (task.project?.project_role ?? 0) >= 15)
                          }
                          busy={busy.has(task.key) || updating.has(task.key)}
                          onChange={(priority) =>
                            void updateProperty(task, () =>
                              task.personal
                                ? personalTaskService.update(task.organization.slug, task.personal.id, { priority })
                                : issueService.patchIssue(
                                    task.organization.slug,
                                    task.project.project_id,
                                    task.project.id,
                                    { priority }
                                  )
                            )
                          }
                        />
                      </td>
                      <td className="px-2 py-2">
                        <TaskStatusCell
                          task={task}
                          canEdit={
                            task.organization.role >= 15 &&
                            (Boolean(task.personal) || (task.project?.project_role ?? 0) >= 15)
                          }
                          busy={busy.has(task.key) || updating.has(task.key)}
                          onPersonalChange={(status) => {
                            const personal = task.personal;
                            if (personal)
                              void updateProperty(task, () =>
                                personalTaskService.update(task.organization.slug, personal.id, { status })
                              );
                          }}
                          onProjectChange={(fieldId, value) => {
                            const project = task.project;
                            if (project)
                              void updateProperty(task, () =>
                                customFields.setValue(
                                  task.organization.slug,
                                  project.project_id,
                                  project.id,
                                  fieldId,
                                  value
                                )
                              );
                          }}
                        />
                      </td>
                    </tr>
                    {expanded.has(task.key) && Boolean(task.project?.subtask_count) && (
                      <MySubtasks
                        task={task}
                        open={(child) => void open(child)}
                        order={order ?? []}
                        draggable={canDrag(task)}
                        onDragStart={(childId, siblings) => {
                          dragging.current = { type: "subtask", task, childId, siblings };
                        }}
                        onDragOver={(childId, edge) => {
                          const source = dragging.current;
                          if (source?.type !== "subtask") return false;
                          const from = source.task.project;
                          const to = task.project;
                          const valid =
                            from &&
                            to &&
                            canDrag(task) &&
                            source.task.organization.id === task.organization.id &&
                            from.project_id === to.project_id &&
                            source.childId !== childId;
                          setDropTarget((previous) =>
                            !valid
                              ? null
                              : previous?.type === "subtask" &&
                                  previous.key === task.key &&
                                  previous.childId === childId &&
                                  previous.edge === edge
                                ? previous
                                : { type: "subtask", key: task.key, childId, edge }
                          );
                          return true;
                        }}
                        onDrop={(childId, siblings) => {
                          const source = dragging.current;
                          if (source?.type !== "subtask") return false;
                          dragging.current = null;
                          setDropTarget(null);
                          void dropSubtask(source, task, childId, siblings);
                          return true;
                        }}
                        onDragEnd={() => {
                          dragging.current = null;
                          setDropTarget(null);
                        }}
                        dropIndicator={
                          dropTarget?.type === "subtask" && dropTarget.key === task.key ? dropTarget : null
                        }
                        afterParentIndicator={
                          dropTarget?.type === "task" && dropTarget.key === task.key && dropTarget.edge === "after"
                        }
                      />
                    )}
                  </Fragment>
                ))}
              {dropTarget?.type === "group" && dropTarget.group === group.id && (
                <tr aria-hidden="true">
                  <td colSpan={7} className="p-0">
                    <div className="h-0.5 bg-[#135DDD]" />
                  </td>
                </tr>
              )}
              {!collapsed.has(group.id) && canCreate && (
                <tr className="border-b border-subtle bg-surface-1">
                  <td colSpan={7} className="px-3 py-2 pl-7">
                    <ProfileCreateTaskButton
                      workspaceSlug={workspaceSlug}
                      userId={userId}
                      label="Add Task"
                      appearance="link"
                      ariaLabel={`Add task in ${group.label}`}
                      defaultDueDate={dateForTaskGroup(group.id, today)}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          ))}
        </table>
        {orderError && (
          <p role="alert" className="py-2 text-12 text-danger-primary">
            Could not load task order.{" "}
            <button type="button" className="underline" onClick={() => void mutateOrder()}>
              Retry
            </button>
          </p>
        )}
        {!rows.length && (
          <div className="py-10 text-center text-13 text-secondary">
            {filtered ? "No matching tasks." : "No tasks yet."}
            {filtered && (
              <button type="button" className="ml-2 text-[#135DDD] underline" onClick={reset}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
      {opening && (
        <p role="status" className="py-3 text-12 text-secondary">
          Opening task...
        </p>
      )}
      {editing?.personal && (
        <PersonalTaskDialog
          key={editing.key}
          workspaceSlug={editing.organization.slug}
          task={editing.personal}
          presentation="side-panel"
          onClose={() => setEditing(null)}
          onSaved={() => void refresh(editing.organization.slug)}
        />
      )}
    </>
  );
}
