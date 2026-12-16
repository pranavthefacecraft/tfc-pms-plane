import { useRef, useState } from "react";
import type { ReactNode } from "react";
import useSWR from "swr";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { setToast } from "@plane/blocks/toast";
import { renderFormattedDate } from "@plane/utils";
import { PRIORITY_LABELS, taskPriorityColors, taskStatusColors } from "@/components/projects/project-list.helpers";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { IssueService } from "@/services/issue/issue.service";
import { MyTasksService } from "@/services/workspace-my-tasks.service";
import type { TMySubtask } from "@/services/workspace-my-tasks.service";
import { MyTaskCounts } from "./my-task-counts";
import { PERSONAL_STATUSES } from "./my-tasks-properties.helpers";
import { TASK_DATE_GROUPS, taskDateGroup } from "./my-tasks-board.helpers";
import type { TTaskDateGroup } from "./my-tasks-board.helpers";

const issues = new IssueService();
const tasks = new MyTasksService();

function dueDetails(row: TProfileTask, today: string) {
  if (!row.due) return null;
  if (row.due === today) return { label: "Due today", className: "text-[#E5484D]" };
  const overdue = !row.completed && row.due < today;
  return { label: renderFormattedDate(row.due) ?? row.due, className: overdue ? "text-[#E5484D]" : "text-[#00875A]" };
}

function BoardSubtasks({
  row,
  canEdit,
  onOpen,
  refresh,
}: {
  row: TProfileTask;
  canEdit: boolean;
  onOpen: (row: TProfileTask) => void;
  refresh: (workspaceSlug: string) => Promise<void>;
}) {
  const project = row.project;
  const slug = row.organization.slug;
  const { data, error, mutate } = useSWR(project ? ["my-task-subtasks", slug, project.id] : null, () =>
    tasks.subtasks(slug, project!.id)
  );
  const [adding, setAdding] = useState(!project?.subtask_count);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const run = async (action: () => Promise<unknown>) => {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    try {
      try {
        await action();
      } catch (cause) {
        console.error("Subtask update failed", cause);
        setToast({ type: "error", title: "Could not save subtask", message: "Please try again." });
        return false;
      }
      try {
        await Promise.all([mutate(), refresh(slug)]);
      } catch (cause) {
        console.error("Subtask refresh failed", cause);
        setToast({ type: "error", title: "Subtask saved", message: "Could not refresh tasks. Reload to see changes." });
      }
      return true;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const addSubtask = async () => {
    const trimmed = name.trim();
    if (!project || !trimmed) return;
    const saved = await run(() =>
      issues.createIssue(slug, project.project_id, { name: trimmed, parent_id: project.id })
    );
    if (saved) {
      setName("");
      setAdding(false);
    }
  };
  const toggle = async (child: TMySubtask) => {
    if (!project) return;
    const stateId = child.state_group === "completed" ? project.default_state_id : project.completed_state_id;
    if (!stateId) {
      setToast({
        type: "error",
        title: "Could not update subtask",
        message: "This project needs a default and a completed state to change completion.",
      });
      return;
    }
    await run(() => issues.patchIssue(slug, project.project_id, child.id, { state_id: stateId }));
  };

  return (
    <div className="space-y-2 border-t border-subtle px-3 py-2 text-12">
      <h4 className="font-semibold">Subtasks</h4>
      {error ? (
        <p role="alert">
          Could not load subtasks.{" "}
          <button type="button" className="text-[#135DDD] underline" onClick={() => void mutate()}>
            Retry
          </button>
        </p>
      ) : !data ? (
        <p role="status">Loading subtasks...</p>
      ) : (
        <ul className="space-y-1">
          {data.map((child) => (
            <li key={child.id} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                aria-label={`${child.state_group === "completed" ? "Reopen" : "Complete"} ${child.name}`}
                checked={child.state_group === "completed"}
                disabled={!canEdit || busy}
                onChange={() => void toggle(child)}
                className="size-4 shrink-0 cursor-pointer accent-[#135DDD] disabled:cursor-not-allowed disabled:opacity-50"
              />
              <button
                type="button"
                className={`min-w-0 flex-1 truncate text-left hover:underline ${child.state_group === "completed" ? "text-secondary line-through" : ""}`}
                onClick={() => project && onOpen({ ...row, name: child.name, project: { ...project, id: child.id } })}
              >
                {child.name}
              </button>
              {child.priority && child.priority !== "none" && (
                <span className={`rounded px-1.5 py-0.5 text-11 ${taskPriorityColors[child.priority]}`}>
                  {PRIORITY_LABELS[child.priority]}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit &&
        (adding ? (
          <form
            className="flex gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              void addSubtask();
            }}
          >
            <input
              aria-label={`New subtask for ${row.name}`}
              className="min-w-0 flex-1 rounded border border-subtle px-1"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={busy}
              required
            />
            <button type="submit" disabled={busy || !name.trim()} className="text-[#135DDD] disabled:opacity-50">
              Save
            </button>
            <button type="button" disabled={busy} onClick={() => setAdding(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[#135DDD]"
            onClick={() => setAdding(true)}
          >
            <Plus className="size-3" /> Add subtask
          </button>
        ))}
    </div>
  );
}

function BoardBadges({ row }: { row: TProfileTask }) {
  const priority = row.personal?.priority ?? row.project?.priority ?? "none";
  const status = row.project?.status_name ?? PERSONAL_STATUSES.find((item) => item.id === row.personal?.status)?.name;
  if (priority === "none" && (!status || status === "No Status")) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {priority !== "none" && (
        <span
          className={`rounded px-1.5 py-0.5 text-11 font-medium ${priority === "high" ? "bg-[#FDEFEF] text-[#A81919]" : taskPriorityColors[priority]}`}
        >
          {PRIORITY_LABELS[priority]}
        </span>
      )}
      {status && status !== "No Status" && (
        <span className={`rounded px-1.5 py-0.5 text-11 font-medium ${taskStatusColors(status)}`}>{status}</span>
      )}
    </span>
  );
}

function BoardProjectDetails({
  row,
  expanded,
  setExpanded,
  canEdit,
  onOpen,
  refresh,
}: {
  row: TProfileTask;
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
  canEdit: boolean;
  onOpen: (row: TProfileTask) => void;
  refresh: (workspaceSlug: string) => Promise<void>;
}) {
  const project = row.project;
  if (!project) return null;
  const hasCounts = Boolean(project.attachment_count || project.comment_count || project.subtask_count);
  return (
    <>
      {hasCounts && (
        <div className="px-3 pb-2">
          {project.subtask_count ? (
            <button
              type="button"
              aria-label={`${expanded ? "Collapse" : "Expand"} subtasks for ${row.name}`}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              className="flex w-full items-center justify-center rounded bg-[#EAF2FF] text-[#135DDD]"
            >
              <MyTaskCounts task={row} centered />
              {expanded ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
            </button>
          ) : (
            <div className="flex justify-center rounded bg-[#EAF2FF]">
              <MyTaskCounts task={row} centered />
            </div>
          )}
        </div>
      )}
      {!project.subtask_count && canEdit && !expanded && (
        <button type="button" className="px-3 pb-2 text-12 text-[#135DDD]" onClick={() => setExpanded(true)}>
          + Add subtask
        </button>
      )}
      {expanded && <BoardSubtasks row={row} canEdit={canEdit} onOpen={onOpen} refresh={refresh} />}
    </>
  );
}

function BoardCard({
  row,
  today,
  busy,
  canMove,
  onOpen,
  onDragStart,
  onDragEnd,
  refresh,
}: {
  row: TProfileTask;
  today: string;
  busy: boolean;
  canMove: boolean;
  onOpen: (row: TProfileTask) => void;
  onDragStart: (row: TProfileTask) => void;
  onDragEnd: () => void;
  refresh: (workspaceSlug: string) => Promise<void>;
}) {
  const due = dueDetails(row, today);
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="rounded-lg border border-subtle bg-surface-1">
      <button
        type="button"
        draggable={!busy && canMove}
        disabled={busy}
        aria-label={row.name}
        onClick={() => onOpen(row)}
        onDragStart={(event) => {
          if (busy || !canMove) {
            event.preventDefault();
            return;
          }
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", row.key);
          onDragStart(row);
        }}
        onDragEnd={onDragEnd}
        className={`flex w-full flex-col gap-2 rounded-lg p-3 text-left hover:bg-surface-2 disabled:cursor-wait disabled:opacity-60 ${canMove ? "cursor-grab" : "cursor-pointer"}`}
      >
        <span className={`text-13 font-medium ${row.completed ? "text-secondary line-through" : ""}`}>{row.name}</span>
        <span className="flex items-center gap-1.5 text-11 text-secondary">
          {row.project?.project_name ?? "Personal task"}
        </span>
        {due && <span className={`text-11 font-medium ${due.className}`}>{due.label}</span>}
        <BoardBadges row={row} />
      </button>
      <BoardProjectDetails
        row={row}
        expanded={expanded}
        setExpanded={setExpanded}
        canEdit={canMove && !busy}
        onOpen={onOpen}
        refresh={refresh}
      />
    </article>
  );
}

export function MyTasksBoard({
  rows,
  today,
  busy,
  onOpen,
  onMove,
  canMove,
  refresh,
  renderAddTask,
}: {
  rows: TProfileTask[];
  today: string;
  busy: Set<string>;
  onOpen: (row: TProfileTask) => void;
  onMove: (row: TProfileTask, column: TTaskDateGroup) => Promise<boolean>;
  canMove: (row: TProfileTask) => boolean;
  refresh: (workspaceSlug: string) => Promise<void>;
  renderAddTask?: (column: (typeof TASK_DATE_GROUPS)[number], isEmpty: boolean) => ReactNode;
}) {
  const dragging = useRef<TProfileTask | null>(null);
  const [over, setOver] = useState<TTaskDateGroup | null>(null);
  const grouped = new Map<TTaskDateGroup, TProfileTask[]>(TASK_DATE_GROUPS.map((column) => [column.id, []]));
  for (const row of rows) {
    grouped.get(taskDateGroup(row.due, today))?.push(row);
  }
  return (
    <div className="flex w-full gap-4 overflow-x-auto pb-4" aria-label="My Tasks board">
      {TASK_DATE_GROUPS.map((column) => {
        const items = grouped.get(column.id) ?? [];
        return (
          <section
            key={column.id}
            aria-label={column.label}
            onDragOver={(event) => {
              if (!dragging.current) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setOver(column.id);
            }}
            onDragLeave={() => setOver((current) => (current === column.id ? null : current))}
            onDrop={(event) => {
              event.preventDefault();
              const row = dragging.current;
              dragging.current = null;
              setOver(null);
              if (row && taskDateGroup(row.due, today) !== column.id) void onMove(row, column.id);
            }}
            className={`flex max-h-[calc(100vh-260px)] min-h-96 w-[280px] shrink-0 flex-col rounded-lg border border-subtle bg-surface-1 p-3 ${over === column.id ? "ring-2 ring-[#135DDD]/40" : ""}`}
          >
            <header className="mb-3 flex items-center justify-between gap-2 px-1">
              <h3 className={`text-13 font-semibold ${column.title}`}>{column.label}</h3>
              <span className={`min-w-6 rounded-full px-2 py-0.5 text-center text-11 font-medium ${column.badge}`}>
                {items.length}
              </span>
            </header>
            {items.length > 0 && (
              <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
                {items.map((row) => (
                  <BoardCard
                    key={row.key}
                    row={row}
                    today={today}
                    busy={busy.has(row.key)}
                    canMove={canMove(row)}
                    refresh={refresh}
                    onOpen={onOpen}
                    onDragStart={(item) => {
                      dragging.current = item;
                    }}
                    onDragEnd={() => {
                      dragging.current = null;
                      setOver(null);
                    }}
                  />
                ))}
              </div>
            )}
            {renderAddTask && (
              <div className={items.length ? "mt-2" : undefined}>{renderAddTask(column, !items.length)}</div>
            )}
          </section>
        );
      })}
    </div>
  );
}
