import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Pencil, Users } from "lucide-react";
import type { IWorkspace } from "@plane/types";
import { getFileURL, renderFormattedDate } from "@plane/utils";
import { setToast } from "@plane/blocks/toast";
import { PageHead } from "@/components/core/page-title";
import { zonedDateKey } from "@/components/home/activity-overview.helpers";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser, useUserPermissions, useUserProfile } from "@/hooks/store/user";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useCurrentTime } from "@/hooks/use-current-time";
import { useMyProfileTasks, useMyProfileTeams, useMyRecentProjects } from "@/hooks/use-my-profile";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { orderedOrganizations } from "@/hooks/use-organization-projects";
import { HomePeekOverviewsRoot } from "@/components/issues/peek-overview/peek-overviews";
import { PersonalTaskDialog } from "./personal-task-dialog";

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

function profileTaskDetails(task: TProfileTask, today: string) {
  const dueNow = Boolean(task.due && task.due <= today && !task.completed);
  return {
    dueLabel: task.due === today ? "Today" : task.due ? renderFormattedDate(task.due) : "No due date",
    dueColor: dueNow ? "text-danger-primary" : task.completed ? "text-secondary" : "text-[#009E79]",
  };
}

function ProfileTaskRow({
  task,
  today,
  busy,
  onToggle,
  onOpen,
}: {
  task: TProfileTask;
  today: string;
  busy: boolean;
  onToggle: (task: TProfileTask) => Promise<void>;
  onOpen: (task: TProfileTask) => void;
}) {
  const { dueLabel, dueColor } = profileTaskDetails(task, today);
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
      <button type="button" onClick={() => onOpen(task)} className="min-w-0 flex-1 truncate text-left hover:underline">
        {task.name}
      </button>
      <div className="hidden w-[150px] min-w-0 text-11 sm:block">
        <p className="truncate">{task.project?.project_name ?? "Personal task"}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-secondary">
          <span
            aria-hidden="true"
            className={`size-1.5 shrink-0 ${task.organization.is_personal ? "bg-[#A4420C]" : "bg-[#9855FF]"}`}
          />
          <span className="truncate">{task.organization.is_personal ? "Personal" : task.organization.name}</span>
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
  const { data, error, isLoading, mutate, busy, toggle, refresh } = useMyProfileTasks(organizations, userId);
  const { peekIssue, setPeekIssue } = useIssueDetail();
  const { fetchUserWorkspaceInfo, fetchUserProjectPermissions } = useUserPermissions();
  const [editing, setEditing] = useState<TProfileTask | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [opening, setOpening] = useState(false);
  const openingRef = useRef(false);
  const openedWorkspace = useRef<string | null>(null);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    if (!peekIssue && openedWorkspace.current) {
      const slug = openedWorkspace.current;
      openedWorkspace.current = null;
      void refreshRef.current(slug);
    }
  }, [peekIssue]);
  const open = async (task: TProfileTask) => {
    if (openingRef.current) return;
    if (task.personal) {
      if (peekIssue) setPeekIssue(undefined);
      setEditing(task);
      return;
    }
    setEditing(null);
    openingRef.current = true;
    setOpening(true);
    try {
      const slug = task.organization.slug;
      await Promise.all([fetchUserWorkspaceInfo(slug), fetchUserProjectPermissions(slug)]);
      openedWorkspace.current = slug;
      setPeekIssue({ workspaceSlug: slug, projectId: task.project.project_id, issueId: task.project.id });
    } catch (error) {
      console.error("Could not load task permissions", error);
      setToast({ type: "error", title: "Could not open task", message: "Please try again." });
    } finally {
      openingRef.current = false;
      setOpening(false);
    }
  };
  const tasks = showAll ? data : data?.slice(0, 6);
  return (
    <section aria-labelledby="profile-tasks-title" className="rounded-xl border border-subtle bg-surface-1">
      <header className="flex items-center justify-between gap-3 px-4 py-3">
        <h2 id="profile-tasks-title" className="text-14 font-semibold">
          My Tasks
        </h2>
        {!!data?.length && (
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="rounded-md border border-subtle px-2 py-1 text-11 hover:bg-layer-1"
          >
            {showAll ? "Show fewer tasks" : "View All Tasks"}
          </button>
        )}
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
              busy={busy.has(task.key)}
              onToggle={toggle}
              onOpen={(item) => void open(item)}
            />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-8 text-center text-13 text-secondary">No assigned tasks yet</p>
      )}
      {opening && (
        <p role="status" className="px-4 pb-3 text-12 text-secondary">
          Opening task...
        </p>
      )}
      <HomePeekOverviewsRoot />
      {editing?.personal && (
        <PersonalTaskDialog
          key={editing.key}
          workspaceSlug={editing.organization.slug}
          task={editing.personal}
          presentation="side-panel"
          onClose={() => setEditing(null)}
          onSaved={() => void refresh(editing.organization.slug)}
        />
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
      <h2 id="profile-projects-title" className="px-4 pt-4 pb-1 text-14 font-semibold">
        Projects
      </h2>
      {error || isLoading || !data ? (
        <ProfileLoadState failed={!!error} retry={() => void mutate()} />
      ) : data.length ? (
        <ul className="px-4 pb-1">
          {data.map(({ organization, visit }) => (
            <li key={`${organization.id}:${visit.entity_data.id}`} className="border-b border-subtle last:border-b-0">
              <Link
                href={`/${organization.slug}/projects/${visit.entity_data.id}/board`}
                className="flex items-center gap-3 py-3 hover:text-accent-primary"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-13">{visit.entity_data.name}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-11 text-secondary">
                    <span
                      aria-hidden="true"
                      className={`size-1.5 shrink-0 ${organization.is_personal ? "bg-[#A4420C]" : "bg-[#9855FF]"}`}
                    />
                    <span className="truncate">{organization.is_personal ? "Personal" : organization.name}</span>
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
      <h2 id="profile-organizations-title" className="px-4 pt-4 pb-1 text-14 font-semibold">
        Organisations
      </h2>
      <ul className="px-4 pb-1">
        {organizations.map((organization) => {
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
            <li key={organization.id} className="border-b border-subtle last:border-b-0">
              <Link href={`/${organization.slug}/projects`} className="block min-w-0 py-3 hover:text-accent-primary">
                <span className="flex items-center gap-1.5 text-13">
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 ${organization.is_personal ? "bg-[#A4420C]" : "bg-[#9855FF]"}`}
                  />
                  <span className="truncate">{organization.is_personal ? "Personal" : organization.name}</span>
                </span>
                <span className="mt-1 block text-11 text-secondary">{role}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {!organizations.length && <p className="px-4 pb-4 text-13 text-secondary">No organisations yet.</p>}
    </section>
  );
}

function ProfileTeams({ organizations, userId }: { organizations: IWorkspace[]; userId: string }) {
  const { data, error, isLoading, mutate } = useMyProfileTeams(organizations, userId);
  return (
    <section aria-labelledby="profile-teams-title" className="rounded-xl border border-subtle bg-surface-1">
      <h2 id="profile-teams-title" className="px-4 pt-4 pb-1 text-14 font-semibold">
        Teams
      </h2>
      {error || isLoading || !data ? (
        <ProfileLoadState failed={!!error} retry={() => void mutate()} />
      ) : data.length ? (
        <ul className="space-y-3 px-4 pt-3 pb-4">
          {data.map(({ team, organization }) => (
            <li key={`${organization.id}:${team.id}`} className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#E4EDFF] text-primary"
              >
                <Users className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-13">{team.name}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-11 text-secondary">
                  <span aria-hidden="true" className="size-1.5 shrink-0 bg-[#9855FF]" />
                  <span className="truncate">{organization.name}</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pt-3 pb-4 text-13 text-secondary">You're not in any teams yet.</p>
      )}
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
            <ProfileOrganizations organizations={organizations} userId={user.id} />
            <ProfileTeams organizations={organizations} userId={user.id} />
          </aside>
        </div>
      </div>
    </main>
  );
});
