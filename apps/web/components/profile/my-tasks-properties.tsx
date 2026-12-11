import { useState } from "react";
import useSWR from "swr";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@makeplane/propel/components/menu";
import type { TIssuePriorities } from "@plane/types";
import { TaskPriorityMenu } from "@/components/common/task-priority-menu";
import { customFields } from "@/components/projects/custom-fields/service";
import { PRIORITY_LABELS, taskPriorityColors, taskStatusColors } from "@/components/projects/project-list.helpers";
import type { TProfileTask } from "@/hooks/use-my-profile";
import type { TPersonalTaskStatus } from "@/services/personal-task.service";

const PERSONAL_STATUSES = [
  { id: "", name: "No Status" },
  { id: "on_track", name: "On Track" },
  { id: "needs_attention", name: "Needs Attention" },
  { id: "at_risk", name: "At Risk" },
  { id: "blocked", name: "Blocked" },
  { id: "on_hold", name: "On Hold" },
  { id: "completed", name: "Completed" },
] as const satisfies readonly { id: TPersonalTaskStatus; name: string }[];

const badge = "inline-flex min-h-6 items-center rounded-md px-2 text-12 font-medium";

export function TaskPriorityCell({
  task,
  canEdit,
  busy,
  onChange,
}: {
  task: TProfileTask;
  canEdit: boolean;
  busy: boolean;
  onChange: (value: TIssuePriorities) => void;
}) {
  const priority = task.personal?.priority ?? task.project?.priority ?? "none";
  const label = PRIORITY_LABELS[priority];
  const className = `${badge} ${taskPriorityColors[priority]}`;
  if (!canEdit) return <span className={className}>{label}</span>;
  return (
    <TaskPriorityMenu value={priority} onChange={onChange} disabled={busy}>
      <button type="button" className={className} aria-label={`Set priority for ${task.name}: ${label}`}>
        {label}
      </button>
    </TaskPriorityMenu>
  );
}

export function TaskStatusCell({
  task,
  canEdit,
  busy,
  onPersonalChange,
  onProjectChange,
}: {
  task: TProfileTask;
  canEdit: boolean;
  busy: boolean;
  onPersonalChange: (value: TPersonalTaskStatus) => void;
  onProjectChange: (fieldId: string, value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const project = task.project;
  const {
    data: fields,
    error,
    isLoading,
    mutate,
  } = useSWR(
    open && canEdit && project
      ? (["project-custom-fields", task.organization.slug, project.project_id] as const)
      : null,
    ([, slug, projectId]) => customFields.list(slug, projectId)
  );
  const field = fields?.find((item) => item.name.toLowerCase() === "status" && item.field_type === "single_select");
  const personalOption = PERSONAL_STATUSES.find((item) => item.id === (task.personal?.status ?? ""));
  const name = task.personal ? (personalOption?.name ?? "No Status") : (project?.status_name ?? "No Status");
  const className = `${badge} rounded-full ${taskStatusColors(name)}`;
  if (!canEdit) return <span className={className}>{name}</span>;

  const options = task.personal ? PERSONAL_STATUSES : field ? [{ id: "", name: "No Status" }, ...field.options] : [];
  const selected = task.personal
    ? (task.personal.status ?? "")
    : (field?.options.find((option) => option.name === project?.status_name)?.id ?? "");
  return (
    <Menu open={open} onOpenChange={setOpen}>
      <MenuTrigger
        disabled={busy}
        render={<button type="button" className={className} aria-label={`Set status for ${task.name}: ${name}`} />}
      >
        {name}
      </MenuTrigger>
      <MenuContent align="start">
        <MenuGroup>
          <MenuLabel>Set Status</MenuLabel>
          {isLoading ? (
            <p role="status" className="px-3 py-2 text-12 text-secondary">
              Loading statuses...
            </p>
          ) : error ? (
            <div role="alert" className="px-3 py-2 text-12">
              Could not load statuses.{" "}
              <button type="button" className="underline" onClick={() => void mutate()}>
                Retry
              </button>
            </div>
          ) : !options.length ? (
            <p className="px-3 py-2 text-12 text-secondary">No Status field is configured for this project.</p>
          ) : (
            <MenuRadioGroup
              value={selected}
              onValueChange={(value) => {
                if (value === selected) return;
                if (task.personal) {
                  const option = PERSONAL_STATUSES.find((item) => item.id === value);
                  if (option) onPersonalChange(option.id);
                } else if (field && options.some((option) => option.id === value)) {
                  onProjectChange(field.id, value || null);
                }
              }}
            >
              {options.map((option) => (
                <MenuRadioItem key={option.id} value={option.id} label={option.name} closeOnClick />
              ))}
            </MenuRadioGroup>
          )}
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}
