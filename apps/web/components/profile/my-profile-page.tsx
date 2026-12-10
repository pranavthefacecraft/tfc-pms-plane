import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { ArrowLeft, Building2, Check, ChevronRight, LockKeyhole, Pencil, Users } from "lucide-react";
import type { IWorkspace } from "@plane/types";
import { getFileURL, renderFormattedDate } from "@plane/utils";
import { PageHead } from "@/components/core/page-title";
import { zonedDateKey } from "@/components/home/activity-overview.helpers";
import { SidebarProjectIcon } from "@/components/workspace/sidebar/sidebar-project-icon";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser, useUserProfile } from "@/hooks/store/user";
import { useCurrentTime } from "@/hooks/use-current-time";
import { useMyProfileTasks, useMyRecentProjects } from "@/hooks/use-my-profile";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { orderedOrganizations } from "@/hooks/use-organization-projects";
import { FrequentCollaborators } from "./frequent-collaborators";

function ProfileLoadState({ failed, retry }: { failed: boolean; retry?: () => void }) {
  return failed ? (
    <p role="alert" className="p-4 text-13 text-danger-primary">
      Could not load this section.{" "}
      {retry && (
        <button type="button" onClick={retry} className="underline">
          Retry
        </button>
      )}
    </p>
  ) : (
    <p role="status" className="p-4 text-13 text-secondary">
      Loading...
    </p>
  );
}

function profileTaskDetails(task: TProfileTask, today: string, userId: string) {
  const dueNow = Boolean(task.due && task.due <= today && !task.completed);
  return {
    href: task.personal
      ? `/${task.organization.slug}/profile/${userId}?personal_task=${task.personal.id}`
      : `/${task.organization.slug}/projects/${task.project.project_id}/issues/${task.project.id}`,
    dueLabel: task.due === today ? "Today" : task.due ? renderFormattedDate(task.due) : "No due date",
    dueColor: dueNow ? "text-danger-primary" : task.completed ? "text-secondary" : "text-[#009E79]",
  };
}

function ProfileTaskRow({
  task,
  today,
  userId,
  busy,
  onToggle,
}: {
  task: TProfileTask;
  today: string;
  userId: string;
  busy: boolean;
  onToggle: (task: TProfileTask) => Promise<void>;
}) {
  const { href, dueLabel, dueColor } = profileTaskDetails(task, today, userId);
  return (
    <li className="flex items-center gap-3 border-t border-subtle px-4 py-3 text-13">
      <button
        type="button"
        aria-label={`${task.completed ? "Reopen" : "Complete"} ${task.name}`}
        aria-pressed={task.completed}
        disabled={busy || task.organization.role < 15}
        onClick={() => void onToggle(task)}
        className={`grid size-4 shrink-0 place-items-center rounded-full border disabled:opacity-50 ${task.completed ? "border-[#009E79] bg-[#009E79] text-white" : "border-[#B7C4D8]"}`}
      >
        {task.completed && <Check className="size-3" />}
      </button>
      <Link href={href} className="min-w-0 flex-1 truncate hover:underline">
        {task.name}
      </Link>
      <div className="hidden w-[150px] min-w-0 text-11 sm:block">
        <p className="flex items-center gap-1.5 truncate">
          <span className={`size-1.5 shrink-0 rounded-full ${task.personal ? "bg-[#009E79]" : "bg-[#9855FF]"}`} />
          <span className="truncate">{task.project?.project_name ?? "Personal task"}</span>
        </p>
        <p className="mt-0.5 truncate text-secondary">
          {task.organization.is_personal ? "Personal" : task.organization.name}
        </p>
      </div>
      <span className={`w-[90px] shrink-0 text-right text-11 ${dueColor}`}>{dueLabel}</span>
    </li>
  );
}

const ProfileTasks = observer(function ProfileTasks({
  organizations,
  userId,
  today,
}: {
  organizations: IWorkspace[];
  userId: string;
  today: string;
}) {
  const { data, error, isLoading, mutate, busy, toggle } = useMyProfileTasks(organizations, userId);
  const [showAll, setShowAll] = useState(false);
  const tasks = showAll ? data : data?.slice(0, 6);
  return (
    <section aria-labelledby="profile-tasks-title" className="rounded-xl border border-subtle bg-surface-1">
      <header className="flex items-center justify-between gap-3 px-4 py-3">
        <h2 id="profile-tasks-title" className="text-14 font-semibold">
          My Tasks
        </h2>
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="rounded-md border border-subtle px-2 py-1 text-11 hover:bg-layer-1"
        >
          {showAll ? "Show fewer tasks" : "View All Tasks"}
        </button>
      </header>
      {error || isLoading || !data ? (
        <ProfileLoadState failed={!!error} retry={() => void mutate()} />
      ) : tasks?.length ? (
        <ul>
          {tasks.map((task) => (
            <ProfileTaskRow
              key={task.key}
              task={task}
              today={today}
              userId={userId}
              busy={busy.has(task.key)}
              onToggle={toggle}
            />
          ))}
        </ul>
      ) : (
        <p className="border-t border-subtle px-4 py-6 text-13 text-secondary">No tasks yet.</p>
      )}
    </section>
  );
});

const ProfileRecentProjects = observer(function ProfileRecentProjects({
  organizations,
  userId,
}: {
  organizations: IWorkspace[];
  userId: string;
}) {
  const { data, error, isLoading, mutate } = useMyRecentProjects(organizations, userId);
  return (
    <section aria-labelledby="profile-projects-title" className="rounded-xl border border-subtle bg-surface-1">
      <h2 id="profile-projects-title" className="px-4 py-3 text-14 font-semibold">
        My Recent Projects
      </h2>
      {error || isLoading || !data ? (
        <ProfileLoadState failed={!!error} retry={() => void mutate()} />
      ) : data.length ? (
        <ul className="px-4">
          {data.map(({ organization, visit }) => (
            <li key={`${organization.id}:${visit.entity_data.id}`} className="border-t border-subtle">
              <Link
                href={`/${organization.slug}/projects/${visit.entity_data.id}/board`}
                className="flex items-center gap-3 py-3 hover:text-accent-primary"
              >
                <span className={organization.is_personal ? "text-[#009E79]" : "text-[#9855FF]"}>
                  <SidebarProjectIcon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-13">{visit.entity_data.name}</span>
                  <span className="mt-0.5 block truncate text-11 text-secondary">
                    {organization.is_personal ? "Personal" : organization.name}
                  </span>
                </span>
                <ChevronRight className="size-3.5 shrink-0 text-secondary" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pb-4 text-13 text-secondary">No recently visited projects.</p>
      )}
    </section>
  );
});

function ProfileOrganizations({ organizations, userId }: { organizations: IWorkspace[]; userId: string }) {
  return (
    <section aria-labelledby="profile-organizations-title" className="rounded-xl border border-subtle bg-surface-1">
      <h2 id="profile-organizations-title" className="px-4 py-3 text-14 font-semibold">
        Organisations
      </h2>
      <ul className="px-4">
        {organizations.map((organization) => {
          const Icon = organization.is_personal ? LockKeyhole : Building2;
          const ownerId = typeof organization.owner === "string" ? organization.owner : organization.owner?.id;
          const role = organization.is_personal
            ? "Private"
            : ownerId === userId
              ? "Owner"
              : organization.role === 20
                ? "Admin"
                : organization.role === 15
                  ? "Member"
                  : "Guest";
          return (
            <li key={organization.id} className="border-t border-subtle">
              <Link
                href={`/${organization.slug}/projects`}
                className="flex items-center gap-2.5 py-3 hover:text-accent-primary"
              >
                <Icon className={`size-4 shrink-0 ${organization.is_personal ? "text-[#B65B23]" : "text-[#9855FF]"}`} />
                <span className="min-w-0">
                  <span className="block truncate text-13">
                    {organization.is_personal ? "Personal" : organization.name}
                  </span>
                  <span className="mt-0.5 block text-11 text-secondary">{role}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {!organizations.length && <p className="px-4 pb-4 text-13 text-secondary">No organisations yet.</p>}
    </section>
  );
}

export const MyProfilePage = observer(function MyProfilePage({ workspaceSlug }: { workspaceSlug: string }) {
  const { data: user } = useUser();
  const { data: profile } = useUserProfile();
  const { workspaces } = useWorkspace();
  const { currentTime } = useCurrentTime();
  if (!user) return <ProfileLoadState failed={false} />;
  const organizations = orderedOrganizations(workspaces);
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.display_name || user.email;
  const initials =
    [user.first_name, user.last_name]
      .map((part) => Array.from(part.trim())[0] ?? "")
      .join("")
      .toUpperCase() || Array.from(name)[0]?.toUpperCase();
  return (
    <main aria-label="My Profile" className="bg-pms-content h-full overflow-y-auto px-5 py-6 md:px-8 dark:bg-surface-1">
      <PageHead title={`${name} - My Profile`} />
      <div className="w-full">
        <Link
          href={`/${workspaceSlug}`}
          className="mb-5 inline-flex items-center gap-1.5 text-12 text-accent-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" /> Back
        </Link>
        <header className="mb-6 flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-[#135DDD] text-18 font-medium text-white">
            {user.avatar_url ? (
              <img src={getFileURL(user.avatar_url)} alt={name} className="size-full object-cover" />
            ) : (
              initials
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-24 font-semibold break-words">{name}</h1>
              <Link
                href="/settings/profile/general"
                className="inline-flex items-center gap-1 text-12 text-accent-primary hover:underline"
              >
                <Pencil className="size-3" /> Edit Profile
              </Link>
            </div>
            {profile.role && <p className="mt-1 text-13 text-secondary">{profile.role}</p>}
            <p className="mt-1 text-13 break-all text-secondary">{user.email}</p>
          </div>
        </header>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0 space-y-4">
            <ProfileTasks
              organizations={organizations}
              userId={user.id}
              today={zonedDateKey(currentTime, user.user_timezone)}
            />
            <ProfileRecentProjects organizations={organizations} userId={user.id} />
          </div>
          <aside aria-label="Profile memberships" className="min-w-0 space-y-4">
            <FrequentCollaborators organizations={organizations} userId={user.id} />
            <ProfileOrganizations organizations={organizations} userId={user.id} />
            <section aria-labelledby="profile-teams-title" className="rounded-xl border border-subtle bg-surface-1">
              <h2 id="profile-teams-title" className="px-4 py-3 text-14 font-semibold">
                Teams
              </h2>
              <p className="flex items-center gap-2 px-4 pb-4 text-12 text-secondary">
                <Users className="size-4 shrink-0" /> Team management is not available yet.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
});
