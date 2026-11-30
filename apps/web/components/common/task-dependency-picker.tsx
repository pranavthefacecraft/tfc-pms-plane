import { useId, useRef, useState } from "react";
import { ChevronDown, Plus, Search } from "lucide-react";
import useSWR from "swr";
import { Popover, PopoverBody, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import type { ISearchIssueResponse } from "@plane/types";
import useDebounce from "@/hooks/use-debounce";
import { ProjectService } from "@/services/project";
import { dependencyLabels } from "./task-dependency-picker.helpers";
import type { TaskDependencyType } from "./task-dependency-picker.helpers";

const projects = new ProjectService();
type TaskGroup = { name: string; tasks: ISearchIssueResponse[] };

function groupDependencyTasks(tasks: ISearchIssueResponse[]) {
  const grouped = new Map<string, TaskGroup>();
  for (const task of tasks) {
    const group = grouped.get(task.project_id);
    if (group) group.tasks.push(task);
    else grouped.set(task.project_id, { name: task.project__name, tasks: [task] });
  }
  return grouped;
}

function DependencyResults({
  loading,
  failed,
  retry,
  groups,
  selectedId,
  onSelect,
  groupId,
  disabled,
}: {
  loading: boolean;
  failed: boolean;
  retry: () => void;
  groups: Map<string, TaskGroup>;
  selectedId: string;
  onSelect: (id: string) => void;
  groupId: string;
  disabled: boolean;
}) {
  if (loading)
    return (
      <p role="status" className="text-secondary">
        Loading tasks...
      </p>
    );
  if (failed)
    return (
      <p role="alert" className="text-danger-primary">
        Tasks could not be loaded.{" "}
        <button type="button" className="underline" onClick={retry}>
          Retry
        </button>
      </p>
    );
  if (!groups.size)
    return (
      <p role="status" className="text-secondary">
        No tasks available.
      </p>
    );
  return (
    <fieldset disabled={disabled} className="max-h-48 space-y-3 overflow-y-auto">
      <legend className="sr-only">Choose a task</legend>
      {Array.from(groups, ([id, group]) => (
        <div key={id} className="space-y-2">
          <p className="text-secondary">{group.name}</p>
          {group.tasks.map((task) => (
            <label key={task.id} className="flex cursor-pointer items-center gap-2 py-1">
              <input
                type="radio"
                name={`${groupId}-task`}
                checked={selectedId === task.id}
                onChange={() => onSelect(task.id)}
                className="size-4 shrink-0 accent-[#135DDD]"
              />
              <span className="min-w-0 break-words">{task.name}</span>
            </label>
          ))}
        </div>
      ))}
    </fieldset>
  );
}

export function TaskDependencyPicker({
  workspaceSlug,
  projectId,
  issueId,
  excludedIds,
  disabled = false,
  onAdd,
}: {
  workspaceSlug: string;
  projectId: string;
  issueId?: string;
  excludedIds: string[];
  disabled?: boolean;
  onAdd: (task: ISearchIssueResponse, relationType: TaskDependencyType) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<TaskDependencyType>("blocked_by");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const groupId = useId();
  const queryText = query.trim();
  const search = useDebounce(queryText, 300);
  const searchReady = !!queryText && search === queryText;
  const { data, error, isLoading, mutate } = useSWR(
    open && !disabled && searchReady ? ["task-dependency-search", workspaceSlug, projectId, issueId, search] : null,
    () =>
      projects.projectIssuesSearch(workspaceSlug, projectId, {
        search,
        workspace_search: true,
        ...(issueId ? { issue_relation: true, issue_id: issueId } : {}),
      }),
    { shouldRetryOnError: false }
  );
  const excluded = new Set([issueId, ...excludedIds]);
  const tasks = (data ?? []).filter((task) => !excluded.has(task.id));
  const grouped = groupDependencyTasks(tasks);
  const selected = tasks.find((task) => task.id === selectedId);
  const addDependency = async () => {
    if (!selected || busy || disabled) return;
    setBusy(true);
    setSaveError("");
    try {
      await onAdd(selected, direction);
      setOpen(false);
    } catch (cause) {
      console.error("Could not add task dependency", cause);
      setSaveError("Could not add the dependency. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Popover
      open={open && !disabled}
      onOpenChange={(next) => {
        if (busy) return;
        if (next) {
          setDirection("blocked_by");
          setQuery("");
          setSelectedId("");
          setSaveError("");
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger
        disabled={disabled || busy}
        render={
          <button
            type="button"
            className="inline-flex w-fit items-center gap-1 py-1 text-13 text-accent-primary hover:underline disabled:text-placeholder"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Add dependency
          </button>
        }
      />
      <PopoverContent
        aria-label="Add Dependency"
        initialFocus={input}
        positionMethod="fixed"
        collisionPadding={12}
        data-prevent-outside-click
        onKeyDown={(event) => {
          if (event.key === "Escape") event.stopPropagation();
        }}
      >
        <div className="flex min-h-0 w-[23rem] max-w-[calc(100vw-3rem)] flex-col gap-3 text-14 text-primary">
          <h3 className="text-16 font-semibold">Add Dependency</h3>
          <PopoverBody tabIndex={0}>
            <div className="space-y-3">
              <fieldset disabled={busy} className="flex items-center gap-10">
                <legend className="sr-only">Dependency direction</legend>
                {(["blocked_by", "blocking"] as const).map((type) => (
                  <label key={type} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name={`${groupId}-direction`}
                      value={type}
                      checked={direction === type}
                      onChange={() => setDirection(type)}
                      className="size-4 accent-[#135DDD]"
                    />
                    {dependencyLabels[type]}
                  </label>
                ))}
              </fieldset>
              <p className="text-secondary">
                Blocked by: this task waits.
                <br />
                Blocking: the linked task waits.
              </p>
              <div className="flex items-center gap-2 rounded-lg border border-[#D5DBE5] bg-surface-1 px-3 py-2.5 focus-within:ring-1 focus-within:ring-[#135DDD]/15">
                <Search aria-hidden="true" className="size-4 shrink-0" />
                <input
                  ref={input}
                  type="search"
                  aria-label="Search tasks"
                  placeholder="Search tasks"
                  value={query}
                  disabled={busy}
                  className="min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-14 leading-5 text-primary shadow-none outline-none placeholder:text-[#667A98] focus:ring-0"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setSelectedId("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                />
                <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
              </div>
              {queryText && (
                <DependencyResults
                  loading={!searchReady || isLoading}
                  failed={!!error}
                  retry={() => void mutate()}
                  groups={grouped}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  groupId={groupId}
                  disabled={busy}
                />
              )}
              {saveError && (
                <p role="alert" className="text-danger-primary">
                  {saveError}
                </p>
              )}
            </div>
          </PopoverBody>
          <button
            type="button"
            disabled={!selected || busy || !!error || isLoading}
            className="w-full rounded-full bg-[#135DDD] px-4 py-2 text-14 font-medium text-white hover:bg-[#104fc4] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => void addDependency()}
          >
            {busy ? "Adding..." : "Add dependency"}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
