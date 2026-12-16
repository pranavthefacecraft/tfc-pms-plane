import useSWR from "swr";
import { ChevronDown, ChevronRight, GitBranch, GripVertical, MessageSquare, Paperclip } from "lucide-react";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { MyTasksService } from "@/services/workspace-my-tasks.service";
import { dropEdge, setTaskDragPreview } from "./my-tasks-drag";
import type { TDropEdge } from "./my-tasks-drag";

const service = new MyTasksService();

export function MyTaskExpand({
  task,
  expanded,
  onExpand,
}: {
  task: TProfileTask;
  expanded: boolean;
  onExpand: () => void;
}) {
  if (!task.project?.subtask_count) return <span aria-hidden="true" className="size-4 shrink-0" />;
  return (
    <button
      type="button"
      className="grid size-4 shrink-0 place-items-center text-secondary"
      aria-label={`${expanded ? "Collapse" : "Expand"} subtasks for ${task.name}`}
      aria-expanded={expanded}
      onClick={onExpand}
    >
      {expanded ? (
        <ChevronDown className="size-3.5" aria-hidden="true" />
      ) : (
        <ChevronRight className="size-3.5" aria-hidden="true" />
      )}
    </button>
  );
}

export function MyTaskCounts({ task, centered = false }: { task: TProfileTask; centered?: boolean }) {
  if (!task.project) return null;
  const { attachment_count, comment_count, subtask_count } = task.project;
  if (!attachment_count && !comment_count && !subtask_count) return null;
  return (
    <span
      className={`${centered ? "" : "ml-auto"} inline-flex min-h-5 shrink-0 items-center gap-2 rounded-md bg-[#EAF2FF] px-2 text-12 font-medium text-[#135DDD]`}
    >
      {Boolean(attachment_count) && (
        <span className="inline-flex items-center gap-1" aria-label={`${attachment_count} attachments`}>
          <Paperclip className="size-4" aria-hidden="true" /> {attachment_count}
        </span>
      )}
      {Boolean(comment_count) && (
        <span className="inline-flex items-center gap-1" aria-label={`${comment_count} comments`}>
          <MessageSquare className="size-4" aria-hidden="true" /> {comment_count}
        </span>
      )}
      {Boolean(subtask_count) && (
        <span className="inline-flex items-center gap-1" aria-label={`${subtask_count} subtasks`}>
          <GitBranch className="size-4" aria-hidden="true" /> {subtask_count}
        </span>
      )}
    </span>
  );
}

export function MySubtasks({
  task,
  open,
  order,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  dropIndicator,
  afterParentIndicator = false,
}: {
  task: TProfileTask;
  open: (task: TProfileTask) => void;
  order: string[];
  draggable: boolean;
  onDragStart: (childId: string, siblings: string[]) => void;
  onDragOver: (childId: string, edge: TDropEdge) => boolean;
  onDrop: (before: string | null, siblings: string[]) => boolean;
  onDragEnd: () => void;
  dropIndicator: { childId: string; edge: TDropEdge } | null;
  afterParentIndicator?: boolean;
}) {
  const project = task.project;
  const { data, error, mutate } = useSWR(
    project ? ["my-task-subtasks", task.organization.slug, project.id] : null,
    () => service.subtasks(task.organization.slug, project!.id)
  );
  const rank = new Map(order.map((key, index) => [key, index]));
  const sortedChildren = data && [...data];
  if (sortedChildren) {
    // oxlint-disable-next-line unicorn/no-array-sort -- Sort a copy; the web target lacks toSorted.
    sortedChildren.sort((a, b) => {
      const aRank = rank.get(`${task.organization.id}:subtask:${a.id}`) ?? Infinity;
      const bRank = rank.get(`${task.organization.id}:subtask:${b.id}`) ?? Infinity;
      return aRank - bRank;
    });
  }
  return (
    <tr
      className={`border-b border-subtle bg-surface-1 ${afterParentIndicator ? "shadow-[inset_0_-2px_0_#135DDD]" : ""}`}
    >
      <td colSpan={7} className="py-2 pl-12 text-12">
        {error ? (
          <span role="alert">
            Could not load subtasks.{" "}
            <button type="button" className="text-[#135DDD] underline" onClick={() => void mutate()}>
              Retry
            </button>
          </span>
        ) : !data ? (
          <span role="status">Loading subtasks...</span>
        ) : data.length ? (
          <ul className="space-y-2">
            {sortedChildren?.map((child, index) => (
              <li
                key={child.id}
                className={
                  dropIndicator?.childId === child.id
                    ? dropIndicator.edge === "before"
                      ? "shadow-[inset_0_2px_0_#135DDD]"
                      : "shadow-[inset_0_-2px_0_#135DDD]"
                    : undefined
                }
                onDragOver={(event) => {
                  if (onDragOver(child.id, dropEdge(event.currentTarget, event.clientY))) {
                    event.preventDefault();
                    event.stopPropagation();
                  }
                }}
                onDrop={(event) => {
                  const before =
                    dropEdge(event.currentTarget, event.clientY) === "before"
                      ? child.id
                      : (sortedChildren[index + 1]?.id ?? null);
                  if (
                    onDrop(
                      before,
                      data.map((item) => item.id)
                    )
                  ) {
                    event.preventDefault();
                    event.stopPropagation();
                  }
                }}
              >
                <button
                  type="button"
                  aria-label={`Drag subtask ${child.name}`}
                  draggable={draggable}
                  disabled={!draggable}
                  title={draggable ? "Drag to reorder or move" : "Choose Default order to drag"}
                  className="mr-1 cursor-grab text-secondary disabled:cursor-not-allowed disabled:opacity-40"
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", child.id);
                    setTaskDragPreview(event.dataTransfer, event.currentTarget, child.name);
                    onDragStart(
                      child.id,
                      data.map((item) => item.id)
                    );
                  }}
                  onDragEnd={onDragEnd}
                >
                  <GripVertical className="size-3.5" />
                </button>
                <button
                  type="button"
                  className="text-left hover:underline"
                  onClick={() => project && open({ ...task, name: child.name, project: { ...project, id: child.id } })}
                >
                  {child.name}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-secondary">No subtasks available.</span>
        )}
      </td>
    </tr>
  );
}
