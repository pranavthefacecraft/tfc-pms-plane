import { useState } from "react";
import type { ComponentProps } from "react";
import useSWR from "swr";
import { Plus } from "lucide-react";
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
import { DateSelect } from "@plane/blocks/property-select";
import { getDate, renderFormattedDate, renderFormattedPayloadDate } from "@plane/utils";
import { CollaboratorAvatars } from "@/components/common/collaborator-avatars";
import { TaskPriorityMenu } from "@/components/common/task-priority-menu";
import { MemberSelect } from "@/components/dropdowns/member/member-select";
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

export function TaskDueDateCell({
  task,
  today,
  canEdit,
  busy,
  weekStartsOn,
  onChange,
}: {
  task: TProfileTask;
  today: string;
  canEdit: boolean;
  busy: boolean;
  weekStartsOn: ComponentProps<typeof DateSelect>["weekStartsOn"];
  onChange: (date: string | null) => void;
}) {
  if (!canEdit) return task.due === today ? "Today" : task.due ? renderFormattedDate(task.due) : "Set due date";
  return (
    <div role="group" aria-label={`Due date for ${task.name}`}>
      <DateSelect
        variant="table-cell"
        className="w-full cursor-pointer text-12! text-inherit! disabled:cursor-wait"
        value={getDate(task.due) ?? null}
        defaultMonth={getDate(today)}
        minDate={getDate(task.personal?.start_date ?? task.project?.start_date)}
        placeholder="Set due date"
        formatToken={task.due === today ? "'Today'" : "MMM dd, yyyy"}
        disabled={busy}
        clearable
        clearLabel="Clear due date"
        weekStartsOn={weekStartsOn}
        onChange={(date) => {
          const next = date ? renderFormattedPayloadDate(date) : null;
          if (next !== undefined && next !== task.due) onChange(next);
        }}
      />
    </div>
  );
}

export function TaskAssigneesCell({
  task,
  userId,
  canEdit,
  busy,
  onAdd,
}: {
  task: TProfileTask;
  userId: string;
  canEdit: boolean;
  busy: boolean;
  onAdd: (memberId: string) => void;
}) {
  const project = task.project;
  return (
    <div className="flex items-center gap-1">
      <CollaboratorAvatars ids={project?.assignee_ids ?? [userId]} />
      {project && canEdit && (
        <MemberSelect
          workspaceSlug={task.organization.slug}
          projectId={project.project_id}
          excludeIds={project.assignee_ids}
          value={null}
          onChange={onAdd}
          variant="icon-sm"
          placeholder={`Add assignee to ${task.name}`}
          searchPlaceholder="Name or email"
          emptyMessage="No additional team members found"
          emptyTriggerIcon={<Plus aria-hidden="true" className="size-3" />}
          disabled={busy}
          className="grid size-6 shrink-0 place-items-center rounded-full border border-dashed border-[#135DDD] bg-[#EAF2FF] p-0 text-[#135DDD] hover:bg-[#DCEAFF] disabled:cursor-wait"
        />
      )}
    </div>
  );
}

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
