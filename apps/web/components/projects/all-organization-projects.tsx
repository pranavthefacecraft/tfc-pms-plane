import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Archive, Copy, ExternalLink, Filter, MoreHorizontal, Plus, Share2, Trash2 } from "lucide-react";
import { sortBy } from "lodash-es";
import useSWR from "swr";
import { Button } from "@makeplane/propel/components/button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@makeplane/propel/components/menu";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import { AddOutline } from "@makeplane/propel/icons";
import { EUserPermissions } from "@plane/constants";
import { setToast } from "@plane/blocks/toast";
import type { IWorkspace, TProject } from "@plane/types";
import { copyUrlToClipboard } from "@plane/utils";
import { CollaboratorAvatars, taskAssigneeAddButtonClass } from "@/components/common/collaborator-avatars";
import { TaskSearch } from "@/components/common/task-search";
import { SortMenu } from "@/components/common/task-sort";
import { PageHead } from "@/components/core/page-title";
import { JoinProjectModal } from "@/components/project/join-project-modal";
import { ArchiveRestoreProjectModal } from "@/components/project/archive-restore-modal";
import { DeleteProjectModal } from "@/components/project/delete-project-modal";
import { useProject } from "@/hooks/store/use-project";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
import { orderedOrganizations } from "@/hooks/use-organization-projects";
import { InviteCollaboratorsDialog } from "./invite-collaborators-dialog";

const SORT_OPTIONS = [
  { value: "default", label: "Default Order" },
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "name-desc", label: "Name (Z–A)" },
  { value: "updated-desc", label: "Last Updated (Newest)" },
  { value: "updated-asc", label: "Last Updated (Oldest)" },
] as const;
type TSortOrder = (typeof SORT_OPTIONS)[number]["value"];
type TProjectAccess = "all" | "own" | "joined";
type TProjectFilters = { organizations: string[]; access: TProjectAccess };
type TProjectEntry = { project: TProject; organization: IWorkspace };
const EMPTY_FILTERS: TProjectFilters = { organizations: [], access: "all" };

function ProjectFilters({
  organizations,
  value,
  onApply,
}: {
  organizations: IWorkspace[];
  value: TProjectFilters;
  onApply: (value: TProjectFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const active = value.organizations.length > 0 || value.access !== "all";
  const selectedOrganizations = new Set(draft.organizations);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(value);
        setOpen(next);
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            className={`flex cursor-pointer items-center gap-2 rounded border bg-white px-3 py-1.5 text-12 hover:bg-layer-1-hover dark:bg-surface-1 ${active ? "border-[#135DDD] text-[#135DDD]" : "border-subtle"}`}
          />
        }
      >
        <Filter aria-hidden="true" className="size-3.5" />
        Filter{active && <span className="sr-only"> (active)</span>}
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} aria-label="Filter Projects">
        <div className="flex w-[280px] max-w-[calc(100vw-4rem)] flex-col gap-3">
          <h2 className="text-14 font-semibold">Filter Projects</h2>
          <fieldset>
            <legend className="mb-1 text-12 font-semibold text-tertiary uppercase">Organisation</legend>
            <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto">
              {organizations.map((organization) => (
                <label key={organization.id} className="flex min-w-0 items-center gap-1.5 text-12">
                  <input
                    type="checkbox"
                    className="accent-[#135DDD]"
                    checked={selectedOrganizations.has(organization.id)}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setDraft((current) => ({
                        ...current,
                        organizations: checked
                          ? [...current.organizations, organization.id]
                          : current.organizations.filter((id) => id !== organization.id),
                      }));
                    }}
                  />
                  <span className="truncate">{organization.is_personal ? "Personal" : organization.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-12 font-semibold text-tertiary uppercase">Project access</legend>
            {(
              [
                ["all", "All Projects"],
                ["own", "Projects I Own"],
                ["joined", "Projects I Joined"],
              ] as const
            ).map(([access, label]) => (
              <label key={access} className="flex items-center gap-1.5 text-12">
                <input
                  type="radio"
                  name="project-access"
                  className="accent-[#135DDD]"
                  checked={draft.access === access}
                  onChange={() => setDraft((current) => ({ ...current, access }))}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="flex items-center justify-between border-t border-subtle pt-3">
            <button type="button" className="text-12 text-secondary underline" onClick={() => setDraft(EMPTY_FILTERS)}>
              Reset
            </button>
            <button
              type="button"
              className="rounded-md bg-[#135DDD] px-3 py-1 text-12 font-medium text-white hover:bg-[#0F4FC0]"
              onClick={() => {
                onApply(draft);
                setOpen(false);
              }}
            >
              Apply
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function projectOwner(project: TProject) {
  return (
    (typeof project.project_lead === "string" ? project.project_lead : project.project_lead?.id) ?? project.created_by
  );
}

function sortProjectEntries(entries: TProjectEntry[], order: TSortOrder) {
  if (order === "default") return entries;
  const sorted = [...entries];
  // oxlint-disable-next-line unicorn/no-array-sort -- sort a fresh copy; the web target lacks toSorted
  sorted.sort((a, b) => {
    if (order === "name-asc") return a.project.name.localeCompare(b.project.name);
    if (order === "name-desc") return b.project.name.localeCompare(a.project.name);
    const aTime = a.project.updated_at ? new Date(a.project.updated_at).getTime() : NaN;
    const bTime = b.project.updated_at ? new Date(b.project.updated_at).getTime() : NaN;
    if (!Number.isFinite(aTime) || !Number.isFinite(bTime))
      return Number(!Number.isFinite(aTime)) - Number(!Number.isFinite(bTime));
    return order === "updated-desc" ? bTime - aTime : aTime - bTime;
  });
  return sorted;
}

function projectDueDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function ProjectTableRow({
  project,
  organization,
  onJoin,
}: {
  project: TProject;
  organization: IWorkspace;
  onJoin: (entry: TProjectEntry) => void;
}) {
  const [archiving, setArchiving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const projectPath = `/${organization.slug}/projects/${project.id}/board`;
  const canManage =
    !!project.member_role &&
    (project.member_role === EUserPermissions.ADMIN || organization.role === EUserPermissions.ADMIN);
  const organizationColor = organization.is_personal ? "text-[#B65B23]" : "text-[#9855FF]";
  const projectName = (
    <span className="min-w-0">
      <span className="block truncate font-medium text-primary">{project.name}</span>
      <span className={`block text-11 font-medium ${project.member_role ? "text-[#009E79]" : "text-[#135DDD]"}`}>
        {project.member_role ? "Joined" : "Join project"}
      </span>
    </span>
  );

  return (
    <tr className="border-b border-subtle bg-surface-1 hover:bg-layer-1">
      <td className="px-3 py-2.5">
        {project.member_role ? (
          <Link href={projectPath} className="flex min-w-0 items-center gap-2.5">
            {projectName}
          </Link>
        ) : (
          <button
            type="button"
            className="flex min-w-0 items-center gap-2.5 text-left"
            onClick={() => onJoin({ project, organization })}
          >
            {projectName}
          </button>
        )}
      </td>
      <td className="px-3 py-2.5">
        <span className={`inline-flex items-center gap-1.5 text-12 ${organizationColor}`}>
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${organization.is_personal ? "bg-[#B65B23]" : "bg-[#9855FF]"}`}
          />
          {organization.is_personal ? "Personal" : organization.name}
        </span>
      </td>
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          <CollaboratorAvatars ids={project.members ?? []} variant="compact" />
          {project.member_role && organization.role >= 15 && (
            <Link
              href={`/${organization.slug}/all-projects?inviteProject=${encodeURIComponent(project.id)}`}
              aria-label={`Add collaborators to ${project.name}`}
              className={taskAssigneeAddButtonClass}
            >
              <Plus aria-hidden="true" className="size-3" />
            </Link>
          )}
        </div>
      </td>
      <td className="px-3 py-2.5 text-12 whitespace-nowrap text-secondary">{projectDueDate(project.target_date)}</td>
      <td className="px-3 py-2.5">
        <Menu>
          <MenuTrigger
            render={
              <button
                type="button"
                aria-label={`Actions for ${project.name}`}
                className="rounded p-1.5 hover:bg-layer-1-hover"
              >
                <MoreHorizontal aria-hidden="true" className="size-4" />
              </button>
            }
          />
          <MenuContent align="end" sizing="auto">
            {project.member_role ? (
              <MenuItem
                label="Open Project"
                icon={<ExternalLink className="size-4" />}
                render={<Link href={projectPath} />}
              />
            ) : (
              <MenuItem
                label="Join project"
                icon={<ExternalLink className="size-4" />}
                onClick={() => onJoin({ project, organization })}
              />
            )}
            <MenuItem
              label="Share"
              icon={<Share2 className="size-4" />}
              onClick={() => {
                void copyUrlToClipboard(projectPath).then(
                  () =>
                    setToast({ type: "success", title: "Link copied", message: "Project link copied to clipboard." }),
                  () => setToast({ type: "error", title: "Error", message: "Could not copy the project link." })
                );
              }}
            />
            <MenuItem label="Duplicate (unavailable)" icon={<Copy className="size-4" />} disabled />
            {canManage && (
              <>
                <MenuItem label="Archive" icon={<Archive className="size-4" />} onClick={() => setArchiving(true)} />
                <MenuSeparator />
                <MenuItem
                  variant="danger"
                  label="Delete"
                  icon={<Trash2 className="size-4" />}
                  onClick={() => setDeleting(true)}
                />
              </>
            )}
          </MenuContent>
        </Menu>
        {archiving && (
          <ArchiveRestoreProjectModal
            workspaceSlug={organization.slug}
            projectId={project.id}
            isOpen
            onClose={() => setArchiving(false)}
            archive
            redirectOnSuccess={false}
          />
        )}
        {deleting && (
          <DeleteProjectModal
            workspaceSlug={organization.slug}
            project={project}
            isOpen
            onClose={() => setDeleting(false)}
          />
        )}
      </td>
    </tr>
  );
}

function ProjectsTable({
  rows,
  failures,
  workspaces,
  isLoading,
  hasData,
  isFiltered,
  onRetry,
  onJoin,
}: {
  rows: TProjectEntry[];
  failures: { organizationId: string }[];
  workspaces: Record<string, IWorkspace>;
  isLoading: boolean;
  hasData: boolean;
  isFiltered: boolean;
  onRetry: () => void;
  onJoin: (entry: TProjectEntry) => void;
}) {
  return (
    <table className="w-full min-w-[700px] text-left text-13">
      <thead className="tracking-normal border-b border-subtle bg-[#EAF2FF] font-['Inter_Variable',Inter,sans-serif] text-[14px] leading-5 font-medium text-[#135DDD] uppercase">
        <tr>
          <th scope="col" className="px-3 py-2.5 font-medium">
            Name
          </th>
          <th scope="col" className="px-3 py-2.5 font-medium">
            Organisation
          </th>
          <th scope="col" className="px-3 py-2.5 font-medium">
            Collaborators
          </th>
          <th scope="col" className="px-3 py-2.5 font-medium">
            Due date
          </th>
          <th scope="col" className="px-3 py-2.5 font-medium">
            Actions
          </th>
        </tr>
      </thead>
      <tbody>
        {isLoading && (
          <tr>
            <td colSpan={5} className="px-3 py-4 text-12 text-secondary">
              <span role="status">Loading projects...</span>
            </td>
          </tr>
        )}
        {failures.map((failure) => {
          const organization = workspaces[failure.organizationId];
          return (
            <tr key={failure.organizationId}>
              <td colSpan={5} className="px-3 py-4 text-12 text-danger-primary">
                <span role="alert">
                  Could not load projects for {organization?.is_personal ? "Personal" : organization?.name}.{" "}
                  <button type="button" className="underline" onClick={onRetry}>
                    Retry
                  </button>
                </span>
              </td>
            </tr>
          );
        })}
        {rows.map(({ project, organization }) => (
          <ProjectTableRow key={project.id} project={project} organization={organization} onJoin={onJoin} />
        ))}
        {!isLoading && hasData && !rows.length && failures.length === 0 && (
          <tr>
            <td colSpan={5} className="px-3 py-4 text-12 text-secondary">
              {isFiltered ? "No matching projects." : "No projects yet."}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

export const AllOrganizationProjects = observer(function AllOrganizationProjects() {
  const { workspaces, currentWorkspace } = useWorkspace();
  const { projectMap, fetchProjects } = useProject();
  const { data: user } = useUser();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<TProjectFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<TSortOrder>("default");
  const [joining, setJoining] = useState<TProjectEntry | null>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useAppRouter();
  const organizations = orderedOrganizations(workspaces);
  const { data, isLoading, mutate } = useSWR(
    organizations.length ? ["ALL_ORGANIZATION_PROJECT_DETAILS", organizations.map(({ id, slug }) => [id, slug])] : null,
    async () => {
      const results = await Promise.allSettled(organizations.map((organization) => fetchProjects(organization.slug)));
      return results.map((result, index) => ({
        organizationId: organizations[index].id,
        failed: result.status === "rejected",
      }));
    },
    { revalidateIfStale: false, revalidateOnFocus: false }
  );
  const failures = data?.filter((result) => result.failed) ?? [];
  const resultsByOrganization = new Map(data?.map((result) => [result.organizationId, result]));
  const entries = organizations.flatMap((organization) => {
    const result = resultsByOrganization.get(organization.id);
    if (!result || result.failed) return [];
    const projects = Object.values(projectMap).filter(
      (project) =>
        (typeof project.workspace === "string" ? project.workspace : project.workspace.id) === organization.id &&
        !project.archived_at
    );
    return sortBy(projects, [(project) => project.sort_order ?? 65535, "name"]).map((project) => ({
      project,
      organization,
    }));
  });
  const term = query.trim().toLocaleLowerCase();
  const selectedOrganizations = new Set(filters.organizations);
  const filtered = entries.filter(({ project, organization }) => {
    if (selectedOrganizations.size && !selectedOrganizations.has(organization.id)) return false;
    if (filters.access === "own" && (!user?.id || projectOwner(project) !== user.id)) return false;
    if (filters.access === "joined" && !project.member_role) return false;
    return (
      !term ||
      project.name.toLocaleLowerCase().includes(term) ||
      project.identifier.toLocaleLowerCase().includes(term) ||
      (organization.is_personal ? "personal" : organization.name.toLocaleLowerCase()).includes(term)
    );
  });
  const rows = sortProjectEntries(filtered, sort);
  const inviteId = searchParams.get("inviteProject");
  const inviting = inviteId
    ? entries.find(
        ({ project, organization }) =>
          project.id === inviteId &&
          !!project.member_role &&
          organization.id === currentWorkspace?.id &&
          organization.role >= 15
      )
    : undefined;
  const isFiltered = !!term || filters.organizations.length > 0 || filters.access !== "all";
  return (
    <main className="bg-pms-content h-full overflow-y-auto px-5 py-6 md:px-8 dark:bg-surface-1">
      <PageHead title="Projects - Clevdex" />
      <div className="w-full">
        <h1 className="mb-5 text-24 font-semibold">Projects</h1>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          {currentWorkspace && currentWorkspace.role >= 15 ? (
            <Button
              variant="primary"
              size="md"
              stretch="auto"
              nativeButton={false}
              label="Create Project"
              icon={<AddOutline className="size-4" />}
              render={
                <Link
                  href={`/${currentWorkspace.slug}/all-projects?createProject=true`}
                  className="rounded-full! bg-[#EAF2FF]! text-[#135DDD]! hover:bg-[#DCEAFF]!"
                />
              }
            />
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <ProjectFilters organizations={organizations} value={filters} onApply={setFilters} />
            <SortMenu value={sort} onChange={setSort} options={SORT_OPTIONS} />
            <TaskSearch
              query={query}
              setQuery={setQuery}
              noun="projects"
              placeholder="Search Project Name"
              className="bg-white dark:bg-surface-1"
            />
          </div>
        </div>
        <div className="w-full overflow-x-auto rounded-md border border-subtle bg-surface-1">
          <ProjectsTable
            rows={rows}
            failures={failures}
            workspaces={workspaces}
            isLoading={isLoading}
            hasData={!!data}
            isFiltered={isFiltered}
            onRetry={() => void mutate()}
            onJoin={setJoining}
          />
          {!organizations.length && <p className="p-4 text-13 text-secondary">No organisations found.</p>}
        </div>
      </div>
      {joining && (
        <JoinProjectModal
          isOpen
          workspaceSlug={joining.organization.slug}
          project={joining.project}
          handleClose={() => setJoining(null)}
        />
      )}
      {inviting && (
        <InviteCollaboratorsDialog
          workspaceSlug={inviting.organization.slug}
          project={inviting.project}
          onClose={() => {
            const next = new URLSearchParams(searchParams.toString());
            next.delete("inviteProject");
            router.replace(`${pathname}${next.size ? `?${next}` : ""}`);
          }}
        />
      )}
    </main>
  );
});
