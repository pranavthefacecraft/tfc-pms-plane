/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef, useState } from "react";
import { observer } from "mobx-react";
import { ChevronDown, ChevronRight, GitBranch, MessageSquare, Paperclip, Plus } from "lucide-react";
import { sortTasks, TaskSortMenu } from "@/components/common/task-sort";
import type { TaskSortOrder } from "@/components/common/task-sort";
import { IssuePeekOverview } from "@/components/issues/peek-overview";
import { useProject } from "@/hooks/store/use-project";
import type { TProjectListTask } from "@/services/project/project-task-list.service";
import { AddStage } from "./add-stage";
import { boardDueDetails, stageColors } from "./project-board.helpers";
import {
  isCompleted,
  NO_SECTION_KEY,
  PRIORITY_LABELS,
  taskPriorityColors,
  taskStatusColors,
} from "./project-list.helpers";
import type { TProjectListGroup } from "./project-list.helpers";
import {
  NoMatchingTasks,
  ProjectTaskCreateModal,
  ProjectTasksLoadState,
  ProjectTasksToolbar,
} from "./project-tasks-toolbar";
import type { TCreateTarget } from "./project-tasks-toolbar";
import { useProjectTaskList } from "./use-project-task-list";

type TCardActions = {
  today: string;
  canEdit: boolean;
  busy: Set<string>;
  projectName: string;
  subtasks: Map<string, TProjectListTask[]>;
  truncated: boolean;
  onOpen: (task: TProjectListTask) => void;
  onAdd: (target: TCreateTarget) => void;
  onToggle: (task: TProjectListTask) => Promise<void>;
  onDragStart: (task: TProjectListTask) => void;
  onDragEnd: () => void;
};

function BoardBadges({ task }: { task: TProjectListTask }) {
  const status = task.status_name;
  if (task.priority === "none" && (!status || status === "No Status")) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {task.priority !== "none" && (
        <span
          className={`rounded px-1.5 py-0.5 text-11 font-medium ${task.priority === "high" ? "bg-[#FDEFEF] text-[#A81919]" : taskPriorityColors[task.priority]}`}
        >
          {PRIORITY_LABELS[task.priority]}
        </span>
      )}
      {status && status !== "No Status" && (
        <span className={`rounded px-1.5 py-0.5 text-11 font-medium ${taskStatusColors(status)}`}>{status}</span>
      )}
    </span>
  );
}

function BoardCardDetails({
  task,
  canEdit,
  busy,
  childTasks,
  truncated,
  onOpen,
  onAdd,
  onToggle,
}: Pick<TCardActions, "canEdit" | "busy" | "truncated" | "onOpen" | "onAdd" | "onToggle"> & {
  task: TProjectListTask;
  childTasks: TProjectListTask[];
}) {
  const [expanded, setExpanded] = useState(false);
  const counts = [
    { count: task.attachment_count ?? 0, label: "attachments", Icon: Paperclip },
    { count: task.comment_count, label: "comments", Icon: MessageSquare },
    { count: truncated ? 0 : childTasks.length, label: "subtasks", Icon: GitBranch },
  ].filter(({ count }) => count > 0);
  const countContent = counts.map(({ count, label, Icon }) => (
    <span key={label} className="inline-flex items-center gap-1" aria-label={`${count} ${label}`}>
      <Icon className="size-4" aria-hidden="true" />
      {count}
    </span>
  ));
  return (
    <>
      {counts.length > 0 && (
        <div className="px-3 pb-2">
          {!truncated && childTasks.length > 0 ? (
            <button
              type="button"
              aria-label={`${expanded ? "Collapse" : "Expand"} subtasks for ${task.name}`}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              className="flex w-full items-center justify-center rounded bg-[#EAF2FF] text-[#135DDD]"
            >
              <span className="inline-flex min-h-5 items-center gap-2 px-2 text-12 font-medium">{countContent}</span>
              {expanded ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
            </button>
          ) : (
            <div className="flex justify-center rounded bg-[#EAF2FF] text-[#135DDD]">
              <span className="inline-flex min-h-5 items-center gap-2 px-2 text-12 font-medium">{countContent}</span>
            </div>
          )}
        </div>
      )}
      {expanded && !truncated && (
        <div className="space-y-2 border-t border-subtle px-3 py-2 text-12">
          <h4 className="font-semibold">Subtasks</h4>
          <ul className="space-y-1">
            {childTasks.map((child) => (
              <li key={child.id} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  aria-label={`${isCompleted(child) ? "Reopen" : "Complete"} ${child.name}`}
                  checked={isCompleted(child)}
                  disabled={!canEdit || busy.has(child.id)}
                  onChange={() => void onToggle(child)}
                  className="size-4 shrink-0 cursor-pointer accent-[#135DDD] disabled:cursor-not-allowed disabled:opacity-50"
                />
                <button
                  type="button"
                  className={`min-w-0 flex-1 truncate text-left hover:underline ${isCompleted(child) ? "text-secondary line-through" : ""}`}
                  onClick={() => onOpen(child)}
                >
                  {child.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {canEdit && (
        <button
          type="button"
          className="px-3 pb-2 text-12 text-[#135DDD]"
          onClick={() => onAdd({ sectionId: task.section_id, parentId: task.id })}
        >
          + Add subtask
        </button>
      )}
    </>
  );
}

function BoardCard({
  task,
  today,
  canEdit,
  busy,
  projectName,
  subtasks,
  truncated,
  onOpen,
  onAdd,
  onToggle,
  onDragStart,
  onDragEnd,
}: TCardActions & { task: TProjectListTask }) {
  const due = boardDueDetails(task, today);
  const pending = busy.has(task.id);
  const draggable = canEdit && !pending;
  return (
    <article className="rounded-lg border border-subtle bg-surface-1">
      <button
        type="button"
        draggable={draggable}
        disabled={pending}
        aria-label={task.name}
        onClick={() => onOpen(task)}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", task.id);
          onDragStart(task);
        }}
        onDragEnd={onDragEnd}
        className={`flex w-full flex-col gap-2 rounded-lg p-3 text-left hover:bg-surface-2 disabled:cursor-wait disabled:opacity-60 ${draggable ? "cursor-grab" : "cursor-pointer"}`}
      >
        <span className={`text-13 font-medium ${isCompleted(task) ? "text-secondary line-through" : ""}`}>
          {task.name}
        </span>
        <span className="truncate text-11 text-secondary">{projectName}</span>
        {due && <span className={`text-11 font-medium ${due.className}`}>{due.label}</span>}
        <BoardBadges task={task} />
      </button>
      <BoardCardDetails
        task={task}
        childTasks={subtasks.get(task.id) ?? []}
        canEdit={canEdit && !pending}
        busy={busy}
        truncated={truncated}
        onOpen={onOpen}
        onAdd={onAdd}
        onToggle={onToggle}
      />
    </article>
  );
}

function BoardColumn({
  group,
  index,
  dragging,
  onDrop,
  onAdd,
  ...actions
}: TCardActions & {
  group: TProjectListGroup;
  index: number;
  dragging: { current: TProjectListTask | null };
  onDrop: (task: TProjectListTask, group: TProjectListGroup) => void;
  onAdd: (target: TCreateTarget) => void;
}) {
  const [over, setOver] = useState(false);
  const colors = stageColors(group, index);
  return (
    <section
      aria-label={group.name}
      onDragOver={(event) => {
        if (!dragging.current) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        const task = dragging.current;
        dragging.current = null;
        setOver(false);
        if (task && (task.section_id ?? null) !== group.sectionId) onDrop(task, group);
      }}
      className={`flex max-h-[calc(100vh-260px)] min-h-96 w-[280px] shrink-0 flex-col rounded-lg border border-subtle bg-surface-1 p-3 ${over ? "ring-2 ring-[#135DDD]/40" : ""}`}
    >
      <header className="mb-3 flex items-center justify-between gap-2 px-1">
        <h3 className={`truncate text-13 font-semibold ${colors.title}`}>{group.name}</h3>
        <span className={`min-w-6 rounded-full px-2 py-0.5 text-center text-11 font-medium ${colors.badge}`}>
          {group.tasks.length}
        </span>
      </header>
      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
        {group.tasks.map((task) => (
          <BoardCard key={task.id} task={task} onAdd={onAdd} {...actions} />
        ))}
      </div>
      {actions.canEdit && (
        <button
          type="button"
          onClick={() => onAdd({ sectionId: group.sectionId })}
          aria-label={`Add task in ${group.name}`}
          className={`mt-2 inline-flex items-center gap-1 text-12 font-medium text-[#135DDD] ${group.tasks.length ? "hover:underline" : "w-full rounded bg-[#EAF2FF] px-8 py-1.5 hover:bg-[#DFEBFF]"}`}
        >
          <Plus className="size-3.5" />
          Add task
        </button>
      )}
    </section>
  );
}

/** Figma project Board tab: one column per project section (stage), with drag to move, add task and add stage. */
export const ProjectBoard = observer(function ProjectBoard({
  workspaceSlug,
  projectId,
}: {
  workspaceSlug: string;
  projectId: string;
}) {
  const list = useProjectTaskList(workspaceSlug, projectId);
  const { getProjectById } = useProject();
  const [creating, setCreating] = useState<TCreateTarget | null>(null);
  const [sort, setSort] = useState<TaskSortOrder>("default");
  const dragging = useRef<TProjectListTask | null>(null);
  const subtasks = new Map<string, TProjectListTask[]>();
  for (const task of list.allTasks) {
    if (!task.parent_id) continue;
    const children = subtasks.get(task.parent_id) ?? [];
    children.push(task);
    subtasks.set(task.parent_id, children);
  }
  const groups = list.groups
    .map((group) => ({
      ...group,
      tasks: sortTasks(
        group.tasks.filter((task) => !task.parent_id),
        sort,
        list.today,
        (task) => ({
          name: task.name,
          due: task.target_date,
          completed: isCompleted(task),
          updatedAt: task.updated_at,
        })
      ),
    }))
    .filter((group) => group.key !== NO_SECTION_KEY || group.tasks.length > 0);
  const actions: TCardActions = {
    today: list.today,
    canEdit: list.canEdit,
    busy: list.busy,
    projectName: getProjectById(projectId)?.name ?? "",
    subtasks,
    truncated: list.truncated,
    onOpen: list.open,
    onAdd: setCreating,
    onToggle: list.toggle,
    onDragStart: (task) => {
      dragging.current = task;
    },
    onDragEnd: () => {
      dragging.current = null;
    },
  };
  const drop = (task: TProjectListTask, group: TProjectListGroup) => void list.move(task, group);
  return (
    <section aria-label="Project board">
      <ProjectTasksToolbar
        list={list}
        onAdd={() => setCreating({})}
        sort={<TaskSortMenu value={sort} onChange={setSort} />}
      />
      {list.failed || list.loading ? (
        <ProjectTasksLoadState failed={list.failed} onRetry={list.retry} />
      ) : (
        <>
          <div className="flex w-full gap-4 overflow-x-auto pb-4">
            {groups.map((group, index) => (
              <BoardColumn key={group.key} group={group} index={index} dragging={dragging} onDrop={drop} {...actions} />
            ))}
            {list.canEdit && (
              <div className="shrink-0">
                <AddStage onCreate={list.addSection} />
              </div>
            )}
          </div>
          {groups.every((group) => !group.tasks.length) && list.filtered && (
            <NoMatchingTasks filtered onReset={list.reset} />
          )}
          {list.truncated && (
            <p className="py-3 text-12 text-secondary">
              Showing the first 1,000 tasks. Use Work items for the full board.
            </p>
          )}
        </>
      )}
      <IssuePeekOverview />
      <ProjectTaskCreateModal
        projectId={projectId}
        target={creating}
        onClose={() => setCreating(null)}
        onCreated={list.refresh}
      />
    </section>
  );
});
