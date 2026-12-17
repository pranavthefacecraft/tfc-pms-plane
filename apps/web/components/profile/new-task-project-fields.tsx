import type { ReactNode } from "react";
import { useEffect } from "react";
import { Plus, X } from "lucide-react";
import useSWR from "swr";
import type { IState } from "@plane/types";
import { SidebarPropertyListItem } from "@/components/common/layout/sidebar/property-list-item";
import { TaskDependencyPicker } from "@/components/common/task-dependency-picker";
import { dependencyLabels } from "@/components/common/task-dependency-picker.helpers";
import { TaskStatusMenu } from "@/components/common/task-status-menu";
import { taskStatusColors } from "@/components/projects/project-list.helpers";
import { SectionSelect } from "@/components/project-sections/section-select";
import { TaskAssigneeSelect } from "./task-assignee-select";
import { useProjectState } from "@/hooks/store/use-project-state";
import { customFields } from "@/components/projects/custom-fields/service";
import type { CustomField } from "@/components/projects/custom-fields/service";
import type { TNewTaskDraft } from "./new-task.helpers";
import { taskValueClass } from "./new-task.helpers";

export function TaskProperty({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <SidebarPropertyListItem appearance="task-detail" label={label} childrenClassName="min-h-7.5 min-w-0">
        {children}
      </SidebarPropertyListItem>
    </div>
  );
}

export function PrivateProjectFields({
  disabled,
  onChooseProject,
  workspaceSelected = false,
}: {
  disabled: boolean;
  onChooseProject: () => void;
  workspaceSelected?: boolean;
}) {
  return (
    <>
      <TaskProperty label="Assigned to">
        <button
          type="button"
          disabled={disabled}
          aria-label="Choose a project to assign teammates"
          title={
            workspaceSelected
              ? "Choose a project to assign teammates"
              : "Private task; choose a project to assign teammates"
          }
          className="grid size-6 place-items-center rounded-full border border-dashed border-[#135DDD] bg-[#EAF2FF] text-[#135DDD] disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onChooseProject}
        >
          <Plus aria-hidden="true" className="size-3" />
        </button>
      </TaskProperty>
    </>
  );
}

function CustomChoice({
  field,
  value,
  disabled,
  placeholder,
  onChange,
}: {
  field?: CustomField;
  value: string;
  disabled: boolean;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <select
      aria-label={field?.name ?? "Status"}
      className={taskValueClass}
      value={value}
      disabled={disabled || !field}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{placeholder}</option>
      {field?.options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </select>
  );
}

export function TaskStatusSelect({
  value,
  options,
  disabled,
  onChange,
}: {
  value: string;
  options: readonly { id: string; name: string }[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const name = options.find((option) => option.id === value)?.name ?? "No Status";
  return (
    <TaskStatusMenu value={value} options={options} disabled={disabled} onChange={onChange}>
      <button
        type="button"
        aria-label="Status"
        className="focus-visible:ring-accent-primary inline-flex w-fit rounded-full outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-70"
      >
        <span
          className={`inline-flex min-h-7 items-center rounded-full px-2 text-14 font-medium ${
            value ? taskStatusColors(name) : "bg-[#E4E8EF] text-[#3A4D66]"
          }`}
        >
          {name}
        </span>
      </button>
    </TaskStatusMenu>
  );
}

export function NewTaskProjectFields({
  slug,
  draft,
  disabled,
  onChange,
  onReady,
  scheduleFields,
  priorityField,
  trailingFields,
  issueId,
  schedule,
}: {
  slug: string;
  draft: TNewTaskDraft;
  disabled: boolean;
  onChange: (patch: Partial<TNewTaskDraft>) => void;
  onReady: (ready: boolean) => void;
  scheduleFields: ReactNode;
  priorityField: ReactNode;
  trailingFields: ReactNode;
  issueId?: string;
  schedule?: { projectPicker: ReactNode; advancedToggle: ReactNode; advanced: boolean };
}) {
  const { states, fields, loading, ready, error, retry } = useNewTaskProjectData(slug, draft.projectId);
  return (
    <ProjectFieldsContent ready={ready} onReady={onReady} error={error} loading={loading} retry={retry}>
      <TaskProperty label="Assigned to">
        <TaskAssigneeSelect slug={slug} draft={draft} onChange={onChange} disabled={disabled || !ready} />
      </TaskProperty>
      {scheduleFields}
      {schedule && !schedule.advanced && schedule.projectPicker}
      {schedule?.advancedToggle}
      {(!schedule || schedule.advanced) && (
        <>
          {priorityField}
          {!schedule && (
            <TaskProperty label="Section">
              <SectionSelect
                workspaceSlug={slug}
                projectId={draft.projectId}
                value={draft.sectionId}
                onChange={(sectionId) => onChange({ sectionId })}
                disabled={disabled || !ready}
                useProjectDefault
              />
            </TaskProperty>
          )}
          <TaskStageStatus
            draft={draft}
            fields={fields.data ?? []}
            states={states.data ?? []}
            defaultState={states.data?.find((state) => state.default)?.id ?? ""}
            disabled={disabled || !ready}
            ready={ready}
            onChange={onChange}
          />
          {schedule ? schedule.projectPicker : trailingFields}
          <TaskDependencies
            slug={slug}
            draft={draft}
            disabled={disabled}
            ready={ready}
            onChange={onChange}
            issueId={issueId}
          />
        </>
      )}
    </ProjectFieldsContent>
  );
}

function useNewTaskProjectData(slug: string, projectId: string) {
  const { fetchProjectStates } = useProjectState();
  const states = useSWR(["new-task-states", slug, projectId], () => fetchProjectStates(slug, projectId));
  const fields = useSWR(["project-custom-fields", slug, projectId], () => customFields.list(slug, projectId));
  const loading = !states.data || !fields.data;
  return {
    states,
    fields,
    loading,
    ready: !loading && !states.error && !fields.error,
    error: Boolean(states.error || fields.error),
    retry: () => {
      void states.mutate();
      void fields.mutate();
    },
  };
}

function TaskDependencies({
  slug,
  draft,
  disabled,
  ready,
  onChange,
  issueId,
}: {
  slug: string;
  draft: TNewTaskDraft;
  disabled: boolean;
  ready: boolean;
  onChange: (patch: Partial<TNewTaskDraft>) => void;
  issueId?: string;
}) {
  return (
    <TaskProperty label="Dependencies">
      <div className="w-full space-y-1.5">
        {draft.dependencies.map((dependency) => (
          <div key={`${dependency.relationType}-${dependency.id}`} className="flex items-center gap-2 text-13">
            <span className="shrink-0 rounded-md border border-subtle px-1.5 text-11">
              {dependencyLabels[dependency.relationType]}
            </span>
            <span aria-hidden="true" className="border-tertiary size-3 shrink-0 rounded-full border" />
            <span className="min-w-0 grow truncate">{dependency.name}</span>
            <button
              type="button"
              aria-label={`Remove dependency ${dependency.name}`}
              disabled={disabled}
              onClick={() => onChange({ dependencies: draft.dependencies.filter((task) => task.id !== dependency.id) })}
            >
              <X aria-hidden="true" className="size-3 text-tertiary" />
            </button>
          </div>
        ))}
        <TaskDependencyPicker
          key={draft.projectId}
          workspaceSlug={slug}
          projectId={draft.projectId}
          issueId={issueId}
          disabled={disabled || !ready}
          excludedIds={draft.dependencies.map((task) => task.id)}
          onAdd={(task, relationType) =>
            onChange({ dependencies: [...draft.dependencies, { id: task.id, name: task.name, relationType }] })
          }
        />
      </div>
    </TaskProperty>
  );
}

function TaskStageStatus({
  draft,
  fields,
  states,
  defaultState,
  disabled,
  ready,
  onChange,
}: {
  draft: TNewTaskDraft;
  fields: CustomField[];
  states: IState[];
  defaultState: string;
  disabled: boolean;
  ready: boolean;
  onChange: (patch: Partial<TNewTaskDraft>) => void;
}) {
  const stage = fields.find((field) => field.name.toLowerCase() === "stage" && field.field_type === "single_select");
  const status = fields.find((field) => field.name.toLowerCase() === "status" && field.field_type === "single_select");
  return (
    <>
      <TaskProperty label="Stage">
        {stage ? (
          <CustomChoice
            field={stage}
            value={draft.fieldValues[stage.id] ?? ""}
            placeholder="No stage"
            disabled={disabled}
            onChange={(value) => onChange({ fieldValues: { ...draft.fieldValues, [stage.id]: value } })}
          />
        ) : (
          <select
            aria-label="Stage"
            className={taskValueClass}
            disabled={disabled}
            value={draft.stateId || defaultState}
            onChange={(event) => onChange({ stateId: event.target.value })}
          >
            <option value="">Project default</option>
            {states.map((state) => (
              <option key={state.id} value={state.id}>
                {state.name}
              </option>
            ))}
          </select>
        )}
      </TaskProperty>
      <TaskProperty label="Status">
        <TaskStatusSelect
          options={[{ id: "", name: "No Status" }, ...(status?.options ?? [])]}
          value={status ? (draft.fieldValues[status.id] ?? "") : ""}
          disabled={disabled || !status}
          onChange={(value) => {
            if (status) onChange({ fieldValues: { ...draft.fieldValues, [status.id]: value } });
          }}
        />
        {ready && !status && <p className="text-11 text-secondary">No Status field is configured for this project.</p>}
      </TaskProperty>
    </>
  );
}

function ProjectFieldsContent({
  ready,
  onReady,
  error,
  loading,
  retry,
  children,
}: {
  ready: boolean;
  onReady: (ready: boolean) => void;
  error: boolean;
  loading: boolean;
  retry: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    onReady(ready);
  }, [ready, onReady]);
  return (
    <>
      {error ? (
        <p role="alert" className="text-13 text-danger-primary">
          Project fields could not be loaded.{" "}
          <button type="button" onClick={retry} className="underline">
            Retry
          </button>
        </p>
      ) : (
        loading && (
          <p role="status" className="text-12 text-secondary">
            Loading project fields...
          </p>
        )
      )}
      {children}
    </>
  );
}
