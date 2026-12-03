import { useState } from "react";
import { Plus } from "lucide-react";
import { setToast } from "@plane/blocks/toast";
import { inviteTaskAssignees } from "@/components/profile/new-task.helpers";
import { TaskAssigneePicker } from "@/components/profile/task-assignee-select";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useMember } from "@/hooks/store/use-member";
import { IssueService } from "@/services/issue/issue.service";
import type { TScheduledProjectTask } from "@/services/workspace-my-tasks.service";

const issueService = new IssueService();

export function ActivityAssigneePicker({
  workspaceSlug,
  task,
  disabled,
  onUpdated,
}: {
  workspaceSlug: string;
  task: TScheduledProjectTask;
  disabled: boolean;
  onUpdated: (assigneeIds?: string[]) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const { rootIssueStore, fetchIssue } = useIssueDetail();
  const {
    project: { fetchProjectMembers },
  } = useMember();

  const refresh = async (assigneeIds?: string[]) => {
    try {
      await onUpdated(assigneeIds);
    } catch (error) {
      console.error("Could not refresh activity assignees", error);
      setToast({
        type: "warning",
        title: "Assignees saved",
        message: "Could not refresh the task. Reload the page to see the latest assignees.",
      });
    }
  };

  const updateAssignees = async (assigneeIds: string[]) => {
    if (saving || disabled) return;
    setSaving(true);
    try {
      await issueService.patchIssue(workspaceSlug, task.project_id, task.id, { assignee_ids: assigneeIds });
      rootIssueStore.issues.updateIssue(task.id, { assignee_ids: assigneeIds });
      await refresh(assigneeIds);
    } catch (error) {
      console.error("Could not update task assignees", error);
      setToast({ type: "error", title: "Could not update assignees", message: "Please try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <TaskAssigneePicker
      slug={workspaceSlug}
      projectId={task.project_id}
      value={task.assignee_ids}
      onChange={(ids) => void updateAssignees(ids)}
      disabled={disabled || saving}
      placeholder={`Edit assignees for ${task.name}`}
      triggerIcon={<Plus className="size-3" aria-hidden="true" />}
      triggerClassName="ml-1 size-6 rounded-full border border-dashed border-[#135DDD] bg-[#EAF2FF] text-[#135DDD] hover:bg-[#DBE9FF]"
      sendInvite={async (email) => {
        const { added } = await inviteTaskAssignees(workspaceSlug, task.project_id, task.id, [email]);
        if (!added.length) {
          setToast({
            type: "success",
            title: "Invitation queued",
            message: "The task will be assigned after they accept.",
          });
          return;
        }
        try {
          await Promise.all([
            fetchProjectMembers(workspaceSlug, task.project_id),
            fetchIssue(workspaceSlug, task.project_id, task.id),
            onUpdated(),
          ]);
          setToast({ type: "success", title: "Teammate assigned" });
        } catch (error) {
          console.error("Could not refresh task assignees after inviting", error);
          setToast({
            type: "warning",
            title: "Teammate assigned",
            message: "Reload the page to see the updated assignee.",
          });
        }
      }}
    />
  );
}
