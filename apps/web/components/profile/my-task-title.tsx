import { useRef, useState } from "react";
import { PanelRightOpen } from "lucide-react";

export type TTaskTitleSaveResult = "saved" | "failed" | "refresh-failed" | "busy";

function focusTaskTitle(input: HTMLInputElement | null) {
  input?.focus();
}

export function MyTaskTitle({
  name,
  canEdit,
  busy,
  onSave,
  onOpen,
}: {
  name: string;
  canEdit: boolean;
  busy: boolean;
  onSave: (name: string) => Promise<TTaskTitleSaveResult>;
  onOpen: () => void;
}) {
  const [edit, setEdit] = useState<{ draft: string; error: string } | null>(null);
  const [savedName, setSavedName] = useState<{ base: string; value: string } | null>(null);
  const cancelled = useRef(false);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const displayedName = savedName?.base === name ? savedName.value : name;
  const setError = (error: string) => setEdit((current) => (current ? { ...current, error } : current));

  const save = (): Promise<boolean> => {
    if (inFlight.current) return inFlight.current;
    const trimmed = edit?.draft.trim() ?? "";
    if (!trimmed) {
      setError("Task name is required.");
      return Promise.resolve(false);
    }
    if (trimmed === displayedName) {
      setEdit(null);
      return Promise.resolve(true);
    }
    if (!canEdit || busy) {
      setError("Task cannot be updated right now. Please retry.");
      return Promise.resolve(false);
    }
    const request = onSave(trimmed)
      .then((result) => {
        if (result === "saved") {
          setSavedName({ base: name, value: trimmed });
          setEdit(null);
          return true;
        }
        setError(
          result === "refresh-failed"
            ? "Task saved, but the list could not be refreshed. Retry or cancel."
            : result === "busy"
              ? "Task is being updated. Please retry."
              : "Could not save task name. Please retry."
        );
        return false;
      })
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = request;
    return request;
  };

  return (
    <>
      <div className="min-w-0">
        {edit ? (
          <>
            <input
              ref={focusTaskTitle}
              aria-label={`Edit task name ${displayedName}`}
              aria-invalid={Boolean(edit.error)}
              className="w-full min-w-0 rounded border border-[#135DDD] bg-surface-1 px-1 py-0.5 outline-none"
              maxLength={255}
              readOnly={busy}
              value={edit.draft}
              onChange={(event) => setEdit({ draft: event.target.value, error: "" })}
              onBlur={() => {
                if (!cancelled.current) void save();
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && !inFlight.current) {
                  event.preventDefault();
                  cancelled.current = true;
                  setEdit(null);
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  void save();
                }
              }}
            />
            {edit.error && (
              <span role="alert" className="block text-11 text-danger-primary">
                {edit.error}
              </span>
            )}
          </>
        ) : (
          <button
            type="button"
            data-task-title
            disabled={canEdit && busy}
            onClick={() => {
              if (!canEdit) {
                onOpen();
                return;
              }
              cancelled.current = false;
              setEdit({ draft: displayedName, error: "" });
            }}
            className="block max-w-full truncate text-left hover:underline disabled:opacity-50"
          >
            {displayedName}
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label={`Open details for ${displayedName}`}
        title="Open details"
        className="shrink-0 rounded p-1 text-secondary hover:bg-layer-1 hover:text-primary"
        onClick={() => {
          if (!edit) onOpen();
          else void save().then((saved) => saved && onOpen());
        }}
      >
        <PanelRightOpen className="size-3.5" aria-hidden="true" />
      </button>
    </>
  );
}
