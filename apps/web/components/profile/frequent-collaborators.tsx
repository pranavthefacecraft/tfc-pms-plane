import { useState } from "react";
import Link from "next/link";
import { LockKeyhole, Plus } from "lucide-react";
import { sortBy } from "lodash-es";
import useSWR from "swr";
import type { IUserLite, IWorkspace } from "@plane/types";
import { getFileURL } from "@plane/utils";
import { useMyProfileTaskData } from "@/hooks/use-my-profile";
import { WorkspaceService } from "@/services/workspace.service";

const workspaceService = new WorkspaceService();

const collaboratorName = (person: IUserLite) =>
  person.display_name || [person.first_name, person.last_name].filter(Boolean).join(" ") || person.email || "Member";

export function FrequentCollaborators({ organizations, userId }: { organizations: IWorkspace[]; userId: string }) {
  const [showAll, setShowAll] = useState(false);
  const [inviting, setInviting] = useState(false);
  const tasks = useMyProfileTaskData(organizations, userId);
  const sharedTasks = tasks.data?.filter(
    (task) => task.project && task.project.assignee_ids.some((id) => id !== userId)
  );
  const relevantOrganizations = organizations.filter((organization) =>
    sharedTasks?.some((task) => task.organization.id === organization.id)
  );
  const members = useSWR(
    tasks.data ? ["profile-collaborators", userId, relevantOrganizations.map(({ id, slug }) => [id, slug])] : null,
    async () =>
      Promise.all(
        relevantOrganizations.map(async (organization) => ({
          organization,
          members: await workspaceService.fetchWorkspaceMembers(organization.slug),
        }))
      )
  );

  const counts = new Map<string, number>();
  for (const task of sharedTasks ?? []) {
    for (const id of new Set(task.project?.assignee_ids)) {
      if (id !== userId) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const people = new Map<string, IUserLite>();
  for (const group of members.data ?? []) {
    for (const { member, is_active } of group.members) {
      if (is_active !== false && !member.is_bot && counts.has(member.id)) people.set(member.id, member);
    }
  }
  const ranked = sortBy(
    [...people.values()],
    [(person) => -(counts.get(person.id) ?? 0), (person) => collaboratorName(person).toLocaleLowerCase()]
  );
  const inviteOrganizations = organizations.filter(
    (organization) => !organization.is_personal && organization.role >= 15
  );

  return (
    <section aria-labelledby="profile-collaborators-title" className="rounded-xl border border-subtle bg-surface-1">
      <h2 id="profile-collaborators-title" className="flex items-center gap-2 px-4 pt-4 text-14 font-semibold">
        Frequent collaborators <LockKeyhole className="size-3 text-secondary" aria-label="Private to you" />
      </h2>
      {inviteOrganizations.length > 0 && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setInviting(!inviting)}
            aria-expanded={inviting}
            className="flex items-center gap-3 text-13 text-secondary hover:text-accent-primary"
          >
            <span className="grid size-9 place-items-center rounded-full border border-dashed border-subtle">
              <Plus className="size-4" />
            </span>
            Invite teammates
          </button>
          {inviting && (
            <div className="mt-2">
              <p className="text-12 text-secondary">Choose an organisation to invite teammates:</p>
              <ul className="mt-1 space-y-1">
                {inviteOrganizations.map((organization) => (
                  <li key={organization.id}>
                    <Link
                      href={`/${organization.slug}/pms-settings/teammates`}
                      className="text-12 text-accent-primary hover:underline"
                    >
                      {organization.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {tasks.error || members.error ? (
        <p role="alert" className="px-4 py-4 text-13 text-danger-primary">
          Could not load collaborators.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => {
              void tasks.mutate();
              void members.mutate();
            }}
          >
            Retry
          </button>
        </p>
      ) : !tasks.data || !members.data ? (
        <p role="status" className="px-4 py-4 text-13 text-secondary">
          Loading collaborators...
        </p>
      ) : ranked.length ? (
        <>
          <ul className="space-y-3 px-4 py-4">
            {(showAll ? ranked : ranked.slice(0, 4)).map((person) => {
              const label = collaboratorName(person);
              const initials =
                [person.first_name, person.last_name]
                  .filter(Boolean)
                  .map((part) => Array.from(part)[0])
                  .join("")
                  .toUpperCase() || Array.from(label)[0]?.toUpperCase();
              return (
                <li key={person.id} className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#E4EDFF] text-13 text-[#135DDD]"
                  >
                    {person.avatar_url ? (
                      <img src={getFileURL(person.avatar_url)} alt="" className="size-full object-cover" />
                    ) : (
                      initials
                    )}
                  </span>
                  <span className="min-w-0 truncate text-13 font-medium">{label}</span>
                </li>
              );
            })}
          </ul>
          {ranked.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="px-4 pb-4 text-12 text-secondary hover:text-accent-primary"
            >
              {showAll ? "Show fewer" : "Show more"}
            </button>
          )}
        </>
      ) : (
        <p className="px-4 py-4 text-13 text-secondary">
          {sharedTasks?.length ? "No collaborators available to display." : "No shared assigned tasks yet."}
        </p>
      )}
    </section>
  );
}
