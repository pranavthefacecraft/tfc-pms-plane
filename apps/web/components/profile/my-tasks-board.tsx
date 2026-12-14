import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { renderFormattedDate } from "@plane/utils";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { TASK_DATE_GROUPS, taskDateGroup } from "./my-tasks-board.helpers";
import type { TTaskDateGroup } from "./my-tasks-board.helpers";

function dueDetails(row: TProfileTask, today: string) {
  if (!row.due) return null;
  if (row.due === today) return { label: "Due today", className: "text-[#E5484D]" };
  const overdue = !row.completed && row.due < today;
  return { label: renderFormattedDate(row.due) ?? row.due, className: overdue ? "text-[#E5484D]" : "text-secondary" };
}

function BoardCard({
  row,
  today,
  busy,
  canMove,
  onOpen,
  onDragStart,
  onDragEnd,
}: {
  row: TProfileTask;
  today: string;
  busy: boolean;
  canMove: boolean;
  onOpen: (row: TProfileTask) => void;
  onDragStart: (row: TProfileTask) => void;
  onDragEnd: () => void;
}) {
  const due = dueDetails(row, today);
  return (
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
      className={`flex w-full flex-col gap-2 rounded-lg border border-subtle bg-surface-1 p-3 text-left shadow-raised-100 hover:border-strong disabled:cursor-wait disabled:opacity-60 ${canMove ? "cursor-grab" : "cursor-pointer"}`}
    >
      <span className={`text-13 font-medium ${row.completed ? "text-secondary line-through" : ""}`}>{row.name}</span>
      <span className="flex items-center gap-1.5 text-11 text-secondary">
        <span className={`size-2 rounded-sm ${row.personal ? "bg-[#C4ADF2]" : "bg-[#009E79]"}`} />
        {row.project?.project_name ?? "Personal task"}
      </span>
      {due && <span className={`text-11 font-medium ${due.className}`}>{due.label}</span>}
    </button>
  );
}

export function MyTasksBoard({
  rows,
  today,
  busy,
  onOpen,
  onMove,
  canMove,
  renderAddTask,
}: {
  rows: TProfileTask[];
  today: string;
  busy: Set<string>;
  onOpen: (row: TProfileTask) => void;
  onMove: (row: TProfileTask, column: TTaskDateGroup) => Promise<void>;
  canMove: (row: TProfileTask) => boolean;
  renderAddTask?: (column: (typeof TASK_DATE_GROUPS)[number]) => ReactNode;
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
            className={`flex max-h-[calc(100vh-260px)] w-[280px] shrink-0 flex-col rounded-lg bg-[#F4F6FA] p-3 ${over === column.id ? "ring-2 ring-[#135DDD]/40" : ""}`}
          >
            <header className="mb-3 flex items-center justify-between gap-2 px-1">
              <h3 className={`text-13 font-semibold ${column.title}`}>{column.label}</h3>
              <span className={`min-w-6 rounded-full px-2 py-0.5 text-center text-11 font-medium ${column.badge}`}>
                {items.length}
              </span>
            </header>
            <div className="flex min-h-16 flex-col gap-2 overflow-y-auto">
              {items.map((row) => (
                <BoardCard
                  key={row.key}
                  row={row}
                  today={today}
                  busy={busy.has(row.key)}
                  canMove={canMove(row)}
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
            {renderAddTask && <div className="mt-2">{renderAddTask(column)}</div>}
          </section>
        );
      })}
    </div>
  );
}
