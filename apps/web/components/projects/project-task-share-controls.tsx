import { useRef, useState, useSyncExternalStore } from "react";
import useSWR from "swr";
import { Link2, LockKeyhole } from "lucide-react";
import { setToast } from "@plane/blocks/toast";
import { generateWorkItemLink } from "@plane/utils";
import { issueSharingService } from "@/services/issue/issue-sharing.service";
import type { TScheduledProjectTask } from "@/services/workspace-my-tasks.service";

const subscribeOrigin = () => () => {};
const browserOrigin = () => window.location.origin;
const serverOrigin = () => "";

export function useProjectTaskSharing(workspaceSlug: string, task?: TScheduledProjectTask) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const status = useSWR(
    task ? ["project-task-share", workspaceSlug, task.project_id, task.id] : null,
    () => issueSharingService.status(workspaceSlug, task!.project_id, task!.id),
    { shouldRetryOnError: false }
  );
  const perform = async (operation: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch (cause) {
      console.error("Project task sharing failed", cause);
      const message = "Could not complete the sharing action. Check your connection and permissions, then retry.";
      setError(message);
      setToast({ type: "error", title: "Sharing action failed", message });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const setPublic = (enabled: boolean) =>
    perform(async () => {
      if (!task) throw new Error("A project task is required.");
      const result = enabled
        ? await issueSharingService.enable(workspaceSlug, task.project_id, task.id)
        : await issueSharingService.revoke(workspaceSlug, task.project_id, task.id).then(() => ({ token: null }));
      await status.mutate(result, { revalidate: false });
      setToast({
        type: "success",
        title: enabled ? "Public link enabled" : "Public link revoked",
        message: enabled ? "Anyone with the link can view this task." : "The previous public link no longer works.",
      });
    });
  const copyLink = () =>
    perform(async () => {
      if (!task || !status.data || status.error) throw new Error("Sharing settings are unavailable.");
      const path = status.data.token
        ? `/shared/project-tasks/${status.data.token}/`
        : generateWorkItemLink({
            workspaceSlug,
            projectId: task.project_id,
            issueId: task.id,
            projectIdentifier: task.project_identifier,
            sequenceId: task.sequence_id,
          });
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setToast({
        type: "success",
        title: "Task link copied",
        message: status.data.token
          ? "Anyone with this link can view this task."
          : "Existing project permissions still apply.",
      });
    });
  return { status, busy, pending, error, setPublic, copyLink };
}

export function ProjectTaskShareSettings({
  sharing,
  canManage,
  disabled,
}: {
  sharing: ReturnType<typeof useProjectTaskSharing>;
  canManage: boolean;
  disabled: boolean;
}) {
  const origin = useSyncExternalStore(subscribeOrigin, browserOrigin, serverOrigin);
  return (
    <div className="flex flex-col gap-2 border-t border-subtle pt-4">
      <label htmlFor="task-share-access" className="text-13 font-medium">
        Access settings
      </label>
      {sharing.status.error ? (
        <p role="alert" className="text-12 text-danger-primary">
          Could not load sharing settings.{" "}
          <button type="button" className="underline" onClick={() => void sharing.status.mutate()}>
            Retry
          </button>
        </p>
      ) : !sharing.status.data ? (
        <p role="status" className="text-12 text-secondary">
          Loading sharing settings...
        </p>
      ) : (
        <>
          <div className="flex items-center gap-2 rounded-lg border border-subtle px-3 py-2">
            <LockKeyhole className="size-4 shrink-0 text-secondary" aria-hidden="true" />
            <select
              id="task-share-access"
              value={sharing.status.data.token ? "anyone" : "project"}
              disabled={disabled || !canManage}
              onChange={(event) => void sharing.setPublic(event.target.value === "anyone")}
              className="min-w-0 flex-1 bg-surface-1 text-13 outline-none disabled:cursor-not-allowed"
            >
              <option value="project">People with project access</option>
              <option value="anyone">Anyone with the link (view only)</option>
            </select>
          </div>
          <p className="text-12 text-secondary">
            Public links show only this task&apos;s name, description, priority, dates, and completion status without
            signing in. They do not expose other tasks or allow editing.
          </p>
          {sharing.status.data.token && (
            <label className="flex flex-col gap-1 text-12 text-secondary">
              Public task link
              <input
                readOnly
                value={`${origin}/shared/project-tasks/${sharing.status.data.token}/`}
                onFocus={(event) => event.target.select()}
                className="w-full rounded border border-subtle bg-surface-1 px-2 py-1 text-primary"
              />
            </label>
          )}
        </>
      )}
      {!canManage && <p className="text-12 text-secondary">Only project admins can change link access.</p>}
      {sharing.error && (
        <p role="alert" className="text-12 text-danger-primary">
          {sharing.error}
        </p>
      )}
    </div>
  );
}

export function CopyTaskLinkButton({
  sharing,
  disabled,
}: {
  sharing: ReturnType<typeof useProjectTaskSharing>;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled || !sharing.status.data || Boolean(sharing.status.error)}
      onClick={() => void sharing.copyLink()}
      className="ml-auto inline-flex items-center gap-2 rounded-lg border border-subtle px-3 py-2 text-13 hover:bg-layer-1 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Link2 className="size-4" aria-hidden="true" />
      Copy task link
    </button>
  );
}
