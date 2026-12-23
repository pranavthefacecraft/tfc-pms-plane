import { useId, useRef, useState } from "react";
import { isEqual } from "lodash-es";
import useSWR, { useSWRConfig } from "swr";
import { Dialog, DialogTitle } from "@makeplane/propel/components/dialog";
import type { EditorRefApi } from "@plane/editor";
import { EFileAssetType, EIssuesStoreType } from "@plane/types";
import type { TIssue } from "@plane/types";
import { TaskFormContent } from "@/components/common/task-form-content";
import { RichTextEditor } from "@/components/editor/rich-text";
import { IssueActivity } from "@/components/issues/issue-detail/issue-activity";
import { NewTaskPanel } from "@/components/profile/new-task-panel";
import { saveProjectTaskDetails } from "@/components/profile/new-task.helpers";
import type { TNewTaskDraft } from "@/components/profile/new-task.helpers";
import { customFields } from "@/components/projects/custom-fields/service";
import { useEditorAsset } from "@/hooks/store/use-editor-asset";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useIssues } from "@/hooks/store/use-issues";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { FileService } from "@/services/file.service";
import { IssueService } from "@/services/issue/issue.service";
import { IssueAttachmentService } from "@/services/issue/issue_attachment.service";
import { IssueRelationService } from "@/services/issue/issue_relation.service";
import { WorkspaceService } from "@/services/workspace.service";

const issues = new IssueService();
const attachments = new IssueAttachmentService();
const relations = new IssueRelationService();
const workspaces = new WorkspaceService();
const files = new FileService();

function refreshTaskData(promise: Promise<unknown>) {
  void promise.catch((error: unknown) => console.error("Could not refresh task data after saving", error));
}

async function loadTask(
  slug: string,
  projectId: string,
  issueId: string,
  fetchIssue: (slug: string, projectId: string, issueId: string) => Promise<TIssue>
) {
  const [issue, values, related, attached, children] = await Promise.all([
    fetchIssue(slug, projectId, issueId),
    customFields.values(slug, projectId, issueId),
    relations.listIssueRelations(slug, projectId, issueId),
    attachments.getIssueAttachments(slug, projectId, issueId),
    issues.subIssues(slug, projectId, issueId),
  ]);
  return {
    issue,
    defaults: {
      projectId,
      name: issue.name,
      priority: issue.priority ?? "none",
      start_date: issue.start_date ?? null,
      target_date: issue.target_date ?? null,
      sectionId: issue.section_id ?? null,
      assignees: issue.assignee_ids,
      stateId: issue.state_id ?? "",
      fieldValues: Object.fromEntries(
        Object.entries(values).flatMap(([id, value]) => (typeof value === "string" ? [[id, value]] : []))
      ),
      dependencies: [
        ...related.blocked_by.map(({ id, name }) => ({ id, name, relationType: "blocked_by" as const })),
        ...related.blocking.map(({ id, name }) => ({ id, name, relationType: "blocking" as const })),
      ],
    } satisfies Partial<TNewTaskDraft>,
    attachments: attached.map(({ id, attributes }) => ({ id, name: attributes.name })),
    subtasks: Array.isArray(children.sub_issues) ? children.sub_issues : Object.values(children.sub_issues).flat(),
    completedSubtasks: children.state_distribution?.completed?.length ?? 0,
  };
}

type Props = {
  slug: string;
  projectId: string;
  issueId: string;
  onClose: () => void;
  dismissOnOutsideClick?: boolean;
};

export function EditTaskPanel(props: Props) {
  const { slug, projectId, issueId, onClose, dismissOnOutsideClick = false } = props;
  const {
    issue: { fetchIssue },
  } = useIssueDetail();
  const task = useSWR(["edit-task", slug, projectId, issueId], () => loadTask(slug, projectId, issueId, fetchIssue), {
    dedupingInterval: 0,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  });
  if (task.data && !task.isValidating && !task.error) return <EditTaskForm {...props} task={task.data} />;

  return (
    <Dialog open modal={false} disablePointerDismissal onOpenChange={(open) => !open && onClose()}>
      <TaskFormContent
        size="md"
        presentation="side-panel"
        onBackdropClick={dismissOnOutsideClick ? onClose : undefined}
      >
        <div className="space-y-3 p-5">
          <DialogTitle>Edit Task</DialogTitle>
          {task.error ? (
            <p role="alert">
              Could not load the task.{" "}
              <button type="button" className="underline" onClick={() => void task.mutate()}>
                Retry
              </button>
            </p>
          ) : (
            <p role="status">Loading task...</p>
          )}
          <button type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </TaskFormContent>
    </Dialog>
  );
}

function EditTaskForm({
  slug,
  projectId,
  issueId,
  onClose,
  dismissOnOutsideClick = false,
  task,
}: Props & { task: Awaited<ReturnType<typeof loadTask>> }) {
  const [initial] = useState(() => task);
  const { defaults } = initial;
  const savedStateId = useRef(defaults.stateId);
  const { mutate } = useSWRConfig();
  const { issues: projectIssues } = useIssues(EIssuesStoreType.PROJECT);
  const { fetchRelations, fetchAttachments, fetchSubIssues, fetchActivities, fetchComments } = useIssueDetail();
  const { getWorkspaceBySlug } = useWorkspace();
  const { uploadEditorAsset, duplicateEditorAsset } = useEditorAsset();
  const editor = useRef<EditorRefApi>(null);
  const editorId = useId();
  const originalHTML = initial.issue.description_html || "<p></p>";
  const description = useRef<string | undefined>(undefined);
  const uploaded = useRef<string[]>([]);
  const activity = useSWR(
    ["edit-task-activity", slug, projectId, issueId],
    () => Promise.all([fetchActivities(slug, projectId, issueId), fetchComments(slug, projectId, issueId)]),
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );
  const refreshLists = () => {
    refreshTaskData(
      mutate(
        (key) =>
          Array.isArray(key) &&
          key[1] === slug &&
          (["project-task-list", "my-tasks-list", "activity-schedule"].includes(String(key[0])) ||
            (key[0] === "task-custom-field-values" && key[2] === projectId && key[3] === issueId))
      )
    );
    refreshTaskData(fetchActivities(slug, projectId, issueId));
  };
  const refresh = (draft: TNewTaskDraft) => {
    refreshLists();
    if (!isEqual(defaults.dependencies, draft.dependencies)) refreshTaskData(fetchRelations(slug, projectId, issueId));
    if (draft.files.length) refreshTaskData(fetchAttachments(slug, projectId, issueId));
    if (draft.subtasks.length) refreshTaskData(fetchSubIssues(slug, projectId, issueId));
  };
  return (
    <NewTaskPanel
      workspaceSlug={slug}
      dismissOnOutsideClick={dismissOnOutsideClick}
      defaults={defaults}
      projectLocked
      onClose={onClose}
      onSaved={() => {}}
      edit={{
        issueId,
        attachments: initial.attachments,
        subtasks: initial.subtasks,
        completedSubtasks: initial.completedSubtasks,
        setCompletion: async ({ stateId }) => {
          if (!stateId) throw new Error("A project state is required to update completion.");
          await projectIssues.updateIssue(slug, projectId, issueId, { state_id: stateId });
          savedStateId.current = stateId;
          refreshLists();
        },
        activity: activity.error ? (
          <p role="alert">
            Could not load comments and activity.{" "}
            <button type="button" className="underline" onClick={() => void activity.mutate()}>
              Retry
            </button>
          </p>
        ) : activity.isLoading ? (
          <p role="status">Loading comments and activity...</p>
        ) : (
          <IssueActivity
            workspaceSlug={slug}
            projectId={projectId}
            issueId={issueId}
            presentation="drawer"
            includeActivity
          />
        ),
        descriptionEditor: (disabled) => (
          <RichTextEditor
            ref={editor}
            id={editorId}
            initialValue={originalHTML}
            editable={!disabled}
            placeholder="Add a description..."
            containerClassName="min-h-24 pl-0"
            workspaceId={getWorkspaceBySlug(slug)?.id ?? ""}
            workspaceSlug={slug}
            projectId={projectId}
            onChange={(_, html, meta) => {
              if (!meta?.isMigrationUpdate) description.current = html;
            }}
            searchMentionCallback={(payload) => workspaces.searchEntity(slug, { ...payload, project_id: projectId })}
            uploadFile={async (blockId, file) => {
              const { asset_id } = await uploadEditorAsset({
                blockId,
                data: { entity_identifier: issueId, entity_type: EFileAssetType.ISSUE_DESCRIPTION },
                file,
                projectId,
                workspaceSlug: slug,
              });
              uploaded.current.push(asset_id);
              return asset_id;
            }}
            duplicateFile={async (assetId) => {
              const { asset_id } = await duplicateEditorAsset({
                assetId,
                entityId: issueId,
                entityType: EFileAssetType.ISSUE_DESCRIPTION,
                projectId,
                workspaceSlug: slug,
              });
              uploaded.current.push(asset_id);
              return asset_id;
            }}
          />
        ),
        save: async (draft, progress) => {
          if (editor.current && !editor.current.isEditorReadyToDiscard()) {
            throw { description: "Wait for the description upload to finish, then save again." };
          }
          if (!progress.completed.has("issue-update")) {
            const name = draft.name.trim();
            const payload: Partial<TIssue> = {
              ...(name !== defaults.name ? { name } : {}),
              ...(draft.priority !== defaults.priority ? { priority: draft.priority } : {}),
              ...(draft.target_date !== defaults.target_date ? { target_date: draft.target_date } : {}),
              ...(draft.sectionId !== defaults.sectionId ? { section_id: draft.sectionId ?? null } : {}),
              ...(draft.stateId && draft.stateId !== savedStateId.current ? { state_id: draft.stateId } : {}),
              ...(!isEqual(draft.assignees, defaults.assignees) ? { assignee_ids: draft.assignees } : {}),
              ...(description.current !== undefined && description.current !== originalHTML
                ? { description_html: description.current }
                : {}),
            };
            if (Object.keys(payload).length) {
              await projectIssues.updateIssue(slug, projectId, issueId, payload);
            }
            progress.completed.add("issue-update");
          }
          try {
            if (uploaded.current.length && !progress.completed.has("description-assets")) {
              await files.updateBulkProjectAssetsUploadStatus(slug, projectId, issueId, {
                asset_ids: uploaded.current,
              });
              progress.completed.add("description-assets");
            }
            await saveProjectTaskDetails(slug, draft, issueId, progress, defaults);
          } finally {
            refresh(draft);
          }
        },
      }}
    />
  );
}
