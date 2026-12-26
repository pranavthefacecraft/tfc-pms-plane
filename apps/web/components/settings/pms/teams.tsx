import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import useSWR, { useSWRConfig } from "swr";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import type { IWorkspaceMember } from "@plane/types";
import { getFileURL } from "@plane/utils";
import { personName } from "@/components/projects/create-project-dialog.helpers";
import { WorkspaceService } from "@/services/workspace.service";
import { TeamDialog } from "./team-dialog";
import type { TTeamAction } from "./team-dialog";

const workspaceService = new WorkspaceService();

export function PMSTeams({
  workspaceSlug,
  organizationName,
  isPersonal,
  isAdmin,
  members,
  membersLoading,
  membersError,
  retryMembers,
}: {
  workspaceSlug: string;
  organizationName: string;
  isPersonal: boolean;
  isAdmin: boolean;
  members: IWorkspaceMember[];
  membersLoading: boolean;
  membersError: boolean;
  retryMembers: () => Promise<unknown>;
}) {
  const [action, setAction] = useState<TTeamAction | null>(null);
  const result = useSWR(isAdmin && !isPersonal ? ["pms-teams", workspaceSlug] : null, () =>
    workspaceService.fetchTeams(workspaceSlug)
  );
  const { mutate } = useSWRConfig();
  const refresh = () =>
    Promise.all([result.mutate(), mutate((key) => Array.isArray(key) && key[0] === "my-profile-teams")]);
  if (isPersonal) return <p className="text-13 text-secondary">Teams aren't available in personal organisations.</p>;
  if (!isAdmin) return <p className="text-13 text-secondary">Only workspace admins can manage teams.</p>;
  if (result.error || membersError)
    return (
      <p role="alert" className="text-13 text-danger-primary">
        Could not load teams or members.{" "}
        <button
          type="button"
          className="underline"
          onClick={() => {
            void result.mutate();
            void retryMembers();
          }}
        >
          Retry
        </button>
      </p>
    );
  if (result.isLoading || !result.data || membersLoading)
    return (
      <p role="status" className="text-13 text-secondary">
        Loading teams...
      </p>
    );
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-14 font-semibold">Teams</h3>
        <button
          type="button"
          onClick={() => setAction({ kind: "create" })}
          className="rounded-full border border-subtle px-3 py-1.5 text-12 hover:bg-layer-1"
        >
          Create Team
        </button>
      </div>
      <p className="my-5 flex items-center gap-1.5 text-12 text-secondary">
        <span aria-hidden="true" className="size-1.5 shrink-0 bg-[#9855FF]" /> {organizationName}
      </p>
      <div className="overflow-x-auto rounded-t-lg">
        <table className="w-full text-left text-13">
          <thead className="font-normal border border-[#D0DFFF] bg-[#EAF1FF] text-11 text-[#135DDD] dark:border-subtle dark:bg-layer-1">
            <tr>
              <th scope="col" className="w-[57%] px-3 py-3 font-medium">
                TEAM
              </th>
              <th scope="col" className="px-3 py-3 font-medium">
                MEMBERS
              </th>
              <th scope="col" className="px-3 py-3 font-medium">
                ACTIONS
              </th>
            </tr>
          </thead>
          <tbody>
            {result.data.map((team) => (
              <tr key={team.id} className="border-b border-subtle">
                <td className="px-3 py-3">{team.name}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <span className="flex gap-1">
                      {team.member_ids.slice(0, 3).map((id) => {
                        const person = members.find((item) => item.member.id === id)?.member;
                        const name = personName(person, "Team member");
                        const initials = name
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((part) => Array.from(part)[0])
                          .join("")
                          .toUpperCase();
                        return (
                          <span
                            key={id}
                            title={name}
                            className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-[#135DDD] text-11 text-white"
                          >
                            {person?.avatar_url ? (
                              <img src={getFileURL(person.avatar_url)} alt={name} className="size-full object-cover" />
                            ) : (
                              initials
                            )}
                          </span>
                        );
                      })}
                    </span>
                    <span className="text-12">
                      {team.member_ids.length} {team.member_ids.length === 1 ? "member" : "members"}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <Menu>
                    <MenuTrigger
                      render={
                        <button
                          type="button"
                          aria-label={`Actions for ${team.name}`}
                          className="rounded p-1 text-secondary hover:bg-layer-1"
                        >
                          <MoreHorizontal className="size-4" />
                        </button>
                      }
                    />
                    <MenuContent side="bottom" align="end">
                      <MenuItem label="Edit Team" onClick={() => setAction({ kind: "edit", team })} />
                      <MenuItem
                        label="Delete Team"
                        variant="danger"
                        onClick={() => setAction({ kind: "delete", team })}
                      />
                    </MenuContent>
                  </Menu>
                </td>
              </tr>
            ))}
            {!result.data.length && (
              <tr>
                <td colSpan={3} className="px-3 py-8 text-center text-secondary">
                  No teams yet. Create a team to organise your members.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {action && (
        <TeamDialog
          workspaceSlug={workspaceSlug}
          action={action}
          members={members}
          onClose={() => setAction(null)}
          onSaved={refresh}
        />
      )}
    </>
  );
}
