import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Dialog, DialogContent, DialogTitle } from "@makeplane/propel/components/dialog";
import type { IWorkspaceMember } from "@plane/types";
import { setToast } from "@plane/blocks/toast";
import { personName } from "@/components/projects/create-project-dialog.helpers";
import { WorkspaceService } from "@/services/workspace.service";
import type { TWorkspaceTeamDetails, TWorkspaceTeamInput } from "@/services/workspace.service";

const workspaceService = new WorkspaceService();

export type TTeamAction = { kind: "create" } | { kind: "edit" | "delete"; team: TWorkspaceTeamDetails };

async function applyTeamChange(workspaceSlug: string, action: TTeamAction, data: TWorkspaceTeamInput) {
  if (action.kind === "delete") await workspaceService.deleteTeam(workspaceSlug, action.team.id);
  else if (action.kind === "edit") await workspaceService.updateTeam(workspaceSlug, action.team.id, data);
  else await workspaceService.createTeam(workspaceSlug, data);
}

function TeamMembers({
  members,
  selected,
  disabled,
  onChange,
}: {
  members: IWorkspaceMember[];
  selected: string[];
  disabled: boolean;
  onChange: (ids: string[]) => void;
}) {
  const selectedIds = new Set(selected);
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-2 text-12 font-medium">Members</legend>
      <div className="max-h-60 space-y-2 overflow-y-auto">
        {members.map(({ member }) => (
          <label key={member.id} className="flex items-center gap-2 text-13">
            <input
              type="checkbox"
              checked={selectedIds.has(member.id)}
              onChange={(event) =>
                onChange(event.target.checked ? [...selected, member.id] : selected.filter((id) => id !== member.id))
              }
            />
            <span className="min-w-0 truncate">{personName(member, member.email || "Team member")}</span>
          </label>
        ))}
        {!members.length && <p className="text-12 text-secondary">No organisation members available.</p>}
      </div>
    </fieldset>
  );
}

export function TeamDialog({
  workspaceSlug,
  action,
  members,
  onClose,
  onSaved,
}: {
  workspaceSlug: string;
  action: TTeamAction;
  members: IWorkspaceMember[];
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [name, setName] = useState(action.kind === "create" ? "" : action.team.name);
  const [selected, setSelected] = useState(action.kind === "create" ? [] : action.team.member_ids);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const deleting = action.kind === "delete";
  const title = { create: "Create Team", edit: "Edit Team", delete: "Delete Team" }[action.kind];
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    let changed = saved;
    try {
      if (!saved) {
        await applyTeamChange(workspaceSlug, action, { name: name.trim(), member_ids: selected });
        changed = true;
        setSaved(true);
      }
      await onSaved();
      setToast({ type: "success", title: deleting ? "Team deleted" : "Team saved", message: "Teams are up to date." });
      onClose();
    } catch (cause) {
      console.error("PMS team update failed", cause);
      const message = changed
        ? "Your change was saved, but teams could not refresh. Retry to refresh without making the change again."
        : deleting
          ? "Could not delete this team. Please try again."
          : "Could not save this team. Check that the name is unique and members belong to this organisation.";
      setError(message);
      setToast({ type: "error", title: "Could not update teams", message });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="sm">
        <form onSubmit={submit} className="flex flex-col gap-4 p-5">
          <DialogTitle>{title}</DialogTitle>
          {deleting ? (
            <p className="text-13 text-secondary">
              Delete {action.team.name}? This removes all of its team memberships.
            </p>
          ) : (
            <>
              <label className="flex flex-col gap-1.5 text-12">
                Team name
                <input
                  required
                  pattern=".*\S.*"
                  maxLength={255}
                  value={name}
                  disabled={busy || saved}
                  onChange={(event) => setName(event.target.value)}
                  className="h-9 rounded-md border border-subtle bg-surface-1 px-3 text-13"
                />
              </label>
              <TeamMembers members={members} selected={selected} disabled={busy || saved} onChange={setSelected} />
            </>
          )}
          {error && (
            <p role="alert" className="text-12 text-danger-primary">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-full border border-subtle px-3 py-1.5 text-12"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`rounded-full px-3 py-1.5 text-12 font-medium text-white disabled:opacity-50 ${deleting ? "bg-[#DC2626]" : "bg-[#135DDD]"}`}
            >
              {busy ? "Saving..." : saved ? "Refresh teams" : deleting ? "Delete Team" : "Save Team"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
