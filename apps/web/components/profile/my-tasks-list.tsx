import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { setToast } from "@plane/blocks/toast";
import { renderFormattedDate } from "@plane/utils";
import { CollaboratorAvatars } from "@/components/common/collaborator-avatars";
import { zonedDateKey } from "@/components/home/activity-overview.helpers";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useUserPermissions } from "@/hooks/store/user";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { addDays } from "./my-tasks-filters.helpers";
import { PersonalTaskDialog } from "./personal-task-dialog";

const GROUPS = [
  { id: "recent", label: "Recently Added", color: "text-primary" },
  { id: "today", label: "Due Today", color: "text-[#135DDD]" },
  { id: "soon", label: "Due Soon", color: "text-primary" },
  { id: "overdue", label: "Overdue", color: "text-danger-primary" },
  { id: "later", label: "Later", color: "text-primary" },
  { id: "undated", label: "No Due Date", color: "text-primary" },
  { id: "completed", label: "Completed", color: "text-secondary" },
] as const;
type GroupId = (typeof GROUPS)[number]["id"];

function taskGroup(task: TProfileTask, today: string, timeZone?: string): GroupId {
  if (task.completed) return "completed";
  if (task.due && task.due < today) return "overdue";
  if (task.due === today) return "today";
  const created = task.personal?.created_at ?? task.project?.created_at;
  const date = created ? new Date(created) : null;
  if (date && Number.isFinite(date.getTime())) {
    const day = zonedDateKey(date, timeZone);
    if (day >= addDays(today, -1) && day <= today) return "recent";
  }
  if (!task.due) return "undated";
  return task.due <= addDays(today, 7) ? "soon" : "later";
}

export function MyTasksList({
  rows,
  today,
  timeZone,
  userId,
  busy,
  filtered,
  reset,
  toggle,
  refresh,
}: {
  rows: TProfileTask[];
  today: string;
  timeZone?: string;
  userId: string;
  busy: Set<string>;
  filtered: boolean;
  reset: () => void;
  toggle: (task: TProfileTask) => Promise<void>;
  refresh: (workspaceSlug: string) => Promise<void>;
}) {
  const { peekIssue, setPeekIssue } = useIssueDetail();
  const { fetchUserWorkspaceInfo, fetchUserProjectPermissions } = useUserPermissions();
  const [collapsed, setCollapsed] = useState<Set<GroupId>>(new Set());
  const [editing, setEditing] = useState<TProfileTask | null>(null);
  const [opening, setOpening] = useState(false);
  const openingRef = useRef(false);
  const openedWorkspace = useRef<string | null>(null);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    if (!peekIssue && openedWorkspace.current) {
      const slug = openedWorkspace.current;
      openedWorkspace.current = null;
      void refreshRef.current(slug);
    }
  }, [peekIssue]);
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
  const groups = GROUPS.map(({ id, label, color }) => ({
    id,
    label,
    color,
    tasks: rows.filter((row) => taskGroup(row, today, timeZone) === id),
  }));
  return (
    <>
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[800px] table-fixed text-left text-13">
          <thead className="bg-[#EAF2FF] text-10 text-[#536987] uppercase dark:bg-layer-1 dark:text-secondary">
            <tr>
              <th className="w-[45%] px-3 py-3 font-medium">Name</th>
              <th className="w-[13%] px-2 py-3 font-medium">Due date</th>
              <th className="w-[14%] px-2 py-3 font-medium">Assigned to</th>
              <th className="w-[14%] px-2 py-3 font-medium">Organisation</th>
              <th className="w-[14%] px-2 py-3 font-medium">Projects</th>
            </tr>
          </thead>
          {groups
            .filter((group) => group.tasks.length > 0)
            .map((group) => (
              <tbody key={group.id} aria-label={group.label}>
                <tr className="border-b border-subtle bg-surface-1">
                  <th scope="rowgroup" colSpan={5} className="px-3 py-2 text-left">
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
                      className={`inline-flex items-center gap-1.5 font-semibold ${group.color}`}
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
                    <tr key={task.key} className="border-b border-subtle bg-surface-1 hover:bg-layer-transparent-hover">
                      <td className="px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2 pl-4">
                          <button
                            type="button"
                            aria-label={`${task.completed ? "Reopen" : "Complete"} ${task.name}`}
                            aria-pressed={task.completed}
                            disabled={busy.has(task.key) || task.organization.role < 15}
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
                        </div>
                      </td>
                      <td
                        className={`px-2 py-2 text-12 ${task.due && task.due <= today && !task.completed ? "text-danger-primary" : "text-secondary"}`}
                      >
                        {task.due === today ? "Today" : task.due ? renderFormattedDate(task.due) : "Set due date"}
                      </td>
                      <td className="px-2 py-2">
                        <CollaboratorAvatars ids={task.project?.assignee_ids ?? [userId]} />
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
                    </tr>
                  ))}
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
