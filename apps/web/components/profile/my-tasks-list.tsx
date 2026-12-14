import { Fragment, useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { setToast } from "@plane/blocks/toast";
import { customFields } from "@/components/projects/custom-fields/service";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useUserPermissions, useUserProfile } from "@/hooks/store/user";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { IssueService } from "@/services/issue/issue.service";
import { personalTaskError, personalTaskService } from "@/services/personal-task.service";
import { projectTaskListKey } from "@/services/project/project-task-list.service";
import { TASK_DATE_GROUPS, dateForTaskGroup, taskDateGroup } from "./my-tasks-board.helpers";
import type { TTaskDateGroup } from "./my-tasks-board.helpers";
import { TaskAssigneesCell, TaskDueDateCell, TaskPriorityCell, TaskStatusCell } from "./my-tasks-properties";
import { PersonalTaskDialog } from "./personal-task-dialog";
import { ProfileCreateTaskButton } from "./create-task-button";
import { MySubtasks, MyTaskCounts, MyTaskExpand } from "./my-task-counts";

const issueService = new IssueService();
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
      await Promise.all([fetchUserWorkspaceInfo(slug), fetchUserProjectPermissions(slug)]);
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
  const byGroup = new Map<TTaskDateGroup, TProfileTask[]>();
  for (const task of rows) {
    const id = taskDateGroup(task.due, today);
    const tasks = byGroup.get(id) ?? [];
    tasks.push(task);
    byGroup.set(id, tasks);
  }
  const groups = TASK_DATE_GROUPS.map(({ id, label, title }) => ({ id, label, title, tasks: byGroup.get(id) ?? [] }));
  return (
    <>
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[1050px] table-fixed text-left text-13">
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
            <tbody key={group.id} aria-label={group.label}>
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
                group.tasks.map((task) => (
                  <Fragment key={task.key}>
                    <tr className="border-b border-subtle bg-surface-1 hover:bg-layer-transparent-hover">
                      <td className="px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2">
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
                      <MySubtasks task={task} open={(child) => void open(child)} />
                    )}
                  </Fragment>
                ))}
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
