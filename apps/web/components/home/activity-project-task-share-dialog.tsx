import useSWR from "swr";
import { observer } from "mobx-react";
import { Dialog, DialogContent, DialogTitle } from "@makeplane/propel/components/dialog";
import { InviteCollaboratorsDialog } from "@/components/projects/invite-collaborators-dialog";
import { useProject } from "@/hooks/store/use-project";
import type { TScheduledProjectTask } from "@/services/workspace-my-tasks.service";

export const ActivityProjectTaskShareDialog = observer(function ActivityProjectTaskShareDialog({
  workspaceSlug,
  task,
  onClose,
}: {
  workspaceSlug: string;
  task: TScheduledProjectTask;
  onClose: () => void;
}) {
  const { fetchProjectDetails } = useProject();
  const project = useSWR(["task-share-project", workspaceSlug, task.project_id], () =>
    fetchProjectDetails(workspaceSlug, task.project_id)
  );
  if (project.data)
    return (
      <InviteCollaboratorsDialog workspaceSlug={workspaceSlug} project={project.data} task={task} onClose={onClose} />
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">
        <div className="flex flex-col gap-4 p-5">
          <DialogTitle>Share {task.name}</DialogTitle>
          {project.error ? (
            <p role="alert" className="text-13 text-danger-primary">
              Could not load project access.{" "}
              <button type="button" className="underline" onClick={() => void project.mutate()}>
                Retry
              </button>
            </p>
          ) : (
            <p role="status" className="text-13 text-secondary">
              Loading project access...
            </p>
          )}
          <button type="button" className="self-end text-13" onClick={onClose}>
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
});
