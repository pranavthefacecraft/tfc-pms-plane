import { useId, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@makeplane/propel/components/button";
import {
  Dialog,
  DialogBody,
  DialogHeader,
  DialogHeading,
  DialogMain,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
import { setToast } from "@plane/blocks/toast";
import type { TPersonalTask, TPersonalTaskData } from "@/services/personal-task.service";
import { personalTaskError, personalTaskService } from "@/services/personal-task.service";
import { TaskFormContent } from "@/components/common/task-form-content";
import type { TTaskFormPresentation } from "@/components/common/task-form-content";
import { TaskDateField } from "./task-date-field";
import { PersonalTaskStageSelect } from "./personal-task-stage-select";
import { NewTaskPanel } from "./new-task-panel";

type Props = {
  workspaceSlug: string;
  task?: TPersonalTask;
  onClose: () => void;
  onSaved: (task: TPersonalTask) => void;
  onProjectTask?: (data: TPersonalTaskData) => void;
  canCreateProjectTask?: boolean;
  presentation?: TTaskFormPresentation;
  dismissOnOutsideClick?: boolean;
};

const fieldClass = "w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-13";

export function PersonalTaskDialog(props: Props) {
  if (props.task) {
    const task = props.task;
    return (
      <NewTaskPanel
        workspaceSlug={props.workspaceSlug}
        personalLocked
        defaults={{
          name: task.name,
          description: task.description,
          priority: task.priority,
          stage: task.stage,
          status: task.status,
          start_date: task.start_date,
          target_date: task.target_date,
        }}
        onClose={props.onClose}
        onSaved={() => {}}
        dismissOnOutsideClick={props.dismissOnOutsideClick}
        edit={{
          attachments: [],
          subtasks: [],
          errorMessage: personalTaskError,
          setCompletion: async ({ completed }) => {
            const saved = await personalTaskService.update(props.workspaceSlug, task.id, { is_completed: completed });
            props.onSaved(saved);
          },
          save: async (draft) => {
            const saved = await personalTaskService.update(props.workspaceSlug, task.id, {
              name: draft.name.trim(),
              description: draft.description,
              priority: draft.priority,
              stage: draft.stage,
              status: draft.status,
              start_date: draft.start_date,
              target_date: draft.target_date,
            });
            props.onSaved(saved);
          },
        }}
      />
    );
  }
  return <PersonalTaskCreateDialog {...props} />;
}

function PersonalTaskCreateDialog({
  workspaceSlug,
  task,
  onClose,
  onSaved,
  onProjectTask,
  canCreateProjectTask,
  presentation = "dialog",
}: Props) {
  const [name, setName] = useState(task?.name ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<TPersonalTask["priority"]>(task?.priority ?? "none");
  const [stage, setStage] = useState<TPersonalTask["stage"]>(task?.stage ?? "todo");
  const [startDate, setStartDate] = useState<string | null>(task?.start_date ?? null);
  const [targetDate, setTargetDate] = useState<string | null>(task?.target_date ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const id = useId();
  const close = () => {
    if (!pending.current) onClose();
  };
  const save = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    const data: TPersonalTaskData = {
      name: name.trim(),
      description,
      priority,
      stage,
      start_date: startDate,
      target_date: targetDate,
    };
    try {
      const saved = task
        ? await personalTaskService.update(workspaceSlug, task.id, data)
        : await personalTaskService.create(workspaceSlug, data);
      onSaved(saved);
      setToast({
        type: "success",
        title: task ? "Task updated" : "Task saved",
        message: `"${saved.name}" is saved in My tasks under Personal tasks. Personal tasks stay private unless you enable a public sharing link. Dated tasks also appear in the Activity calendar.`,
      });
      onClose();
    } catch (cause) {
      console.error("Personal task save failed", cause);
      const message = personalTaskError(cause);
      setError(message);
      setToast({ type: "error", title: "Personal task could not be saved", message });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      modal={presentation === "dialog"}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <TaskFormContent size="md" presentation={presentation}>
        {presentation === "side-panel" && (
          <div className="border-b border-subtle px-5 py-3">
            <button
              type="button"
              aria-label="Close task panel"
              disabled={busy}
              onClick={close}
              className="rounded p-1 text-secondary hover:bg-layer-1-hover disabled:opacity-50"
            >
              <ArrowRight className="size-4" />
            </button>
          </div>
        )}
        <DialogMain>
          <DialogHeader>
            <DialogHeading>
              <DialogTitle>{task ? "Edit personal task" : "Add task"}</DialogTitle>
            </DialogHeading>
          </DialogHeader>
          <DialogBody>
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <p className="text-13 text-secondary">
                No project · Private unless you enable a public sharing link. You can move this task into a project
                later.
              </p>
              <p className="text-13 text-secondary">
                Saved tasks appear in My tasks under Personal tasks. New tasks with both dates empty default to today.
                Previously undated tasks appear on their creation day in Activity and the calendar.
              </p>
              <label htmlFor={`${id}-name`} className="text-13">
                Task name
              </label>
              <input
                id={`${id}-name`}
                className={fieldClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={255}
                required
                disabled={busy}
                aria-describedby={`${id}-name-hint`}
              />
              <p id={`${id}-name-hint`} className="text-12 text-secondary">
                Enter a task name to enable Save.
              </p>
              <label htmlFor={`${id}-description`} className="text-13">
                Description
              </label>
              <textarea
                id={`${id}-description`}
                className={fieldClass}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={20000}
                rows={4}
                disabled={busy}
              />
              <label htmlFor={`${id}-priority`} className="text-13">
                Priority
              </label>
              <select
                id={`${id}-priority`}
                className={fieldClass}
                value={priority}
                disabled={busy}
                onChange={(e) => {
                  const value = e.target.value;
                  if (
                    value === "none" ||
                    value === "low" ||
                    value === "medium" ||
                    value === "high" ||
                    value === "urgent"
                  )
                    setPriority(value);
                }}
              >
                {["none", "low", "medium", "high", "urgent"].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
              <label htmlFor={`${id}-stage`} className="text-13">
                Stage
              </label>
              <PersonalTaskStageSelect
                id={`${id}-stage`}
                className={fieldClass}
                value={stage}
                disabled={busy}
                onChange={setStage}
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1 text-13">
                  <span>Start date</span>
                  <TaskDateField
                    label="Start date"
                    value={startDate}
                    max={targetDate}
                    disabled={busy}
                    onChange={setStartDate}
                  />
                </div>
                <div className="space-y-1 text-13">
                  <span>Due date</span>
                  <TaskDateField
                    label="Due date"
                    value={targetDate}
                    min={startDate}
                    disabled={busy}
                    onChange={setTargetDate}
                  />
                </div>
              </div>
              {error && (
                <p role="alert" className="text-13 text-danger-primary">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                {onProjectTask && (
                  <Button
                    variant="secondary"
                    size="md"
                    stretch="auto"
                    type="button"
                    label="Create in a project instead"
                    disabled={busy || !canCreateProjectTask}
                    onClick={() =>
                      onProjectTask({
                        name,
                        description,
                        priority,
                        start_date: startDate || null,
                        target_date: targetDate || null,
                      })
                    }
                  />
                )}
                <Button
                  variant="secondary"
                  size="md"
                  stretch="auto"
                  type="button"
                  label="Cancel"
                  disabled={busy}
                  onClick={close}
                />
                <Button
                  variant="primary"
                  size="md"
                  stretch="auto"
                  type="submit"
                  label={busy ? "Saving..." : "Save"}
                  disabled={busy || !name.trim()}
                />
              </div>
            </form>
          </DialogBody>
        </DialogMain>
      </TaskFormContent>
    </Dialog>
  );
}
