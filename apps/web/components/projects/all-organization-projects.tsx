import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { Filter, Plus, Search } from "lucide-react";
import { sortBy } from "lodash-es";
import useSWR from "swr";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import { Logo } from "@plane/blocks/emoji-icon-picker";
import type { IWorkspace, TProject } from "@plane/types";
import { CollaboratorAvatars } from "@/components/common/collaborator-avatars";
import { SortMenu } from "@/components/common/task-sort";
import { PageHead } from "@/components/core/page-title";
import { useProject } from "@/hooks/store/use-project";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser } from "@/hooks/store/user";
import { orderedOrganizations } from "@/hooks/use-organization-projects";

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
            className={`inline-flex h-7 items-center gap-1 rounded-lg border bg-white px-3 text-12 hover:bg-layer-1-hover dark:bg-surface-1 ${active ? "border-[#135DDD] text-[#135DDD]" : "border-subtle"}`}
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

function ProjectTableRow({ project, organization }: { project: TProject; organization: IWorkspace }) {
  const href = project.member_role
    ? `/${organization.slug}/projects/${project.id}/board`
    : `/${organization.slug}/projects`;
  const organizationColor = organization.is_personal ? "text-[#B65B23]" : "text-[#9855FF]";

  return (
    <tr className="border-b border-subtle bg-surface-1 hover:bg-layer-1">
      <td className="px-3 py-2.5">
        <Link href={href} className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-[#E0F4F1] text-[#0F8B7E]">
            {project.logo_props?.in_use ? (
              <Logo logo={project.logo_props} size={18} />
            ) : (
              <span className="text-11 font-semibold">{project.identifier.slice(0, 2)}</span>
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-primary">{project.name}</span>
            <span className={`block text-11 font-medium ${project.member_role ? "text-[#009E79]" : "text-[#135DDD]"}`}>
              {project.member_role ? "Joined" : "Browse to join"}
            </span>
          </span>
        </Link>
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
        <CollaboratorAvatars ids={project.members ?? []} variant="compact" />
      </td>
      <td className="px-3 py-2.5 text-12 whitespace-nowrap text-secondary">{projectDueDate(project.target_date)}</td>
    </tr>
  );
}

export const AllOrganizationProjects = observer(function AllOrganizationProjects() {
  const { workspaces, currentWorkspace } = useWorkspace();
  const { projectMap, fetchProjects } = useProject();
  const { data: user } = useUser();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<TProjectFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<TSortOrder>("default");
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
  const isFiltered = !!term || filters.organizations.length > 0 || filters.access !== "all";
  return (
    <main className="bg-pms-content h-full overflow-y-auto px-5 py-6 md:px-8 dark:bg-surface-1">
      <PageHead title="Projects - Clevdex" />
      <div className="mx-auto max-w-[1400px]">
        <h1 className="mb-5 text-24 font-semibold">Projects</h1>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          {currentWorkspace && currentWorkspace.role >= 15 ? (
            <Link
              href={`/${currentWorkspace.slug}/projects?createProject=true`}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#EAF2FF] px-3 text-12 font-medium text-[#135DDD] hover:bg-[#DCEAFF]"
            >
              <Plus className="size-3.5" />
              Create Project
            </Link>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <ProjectFilters organizations={organizations} value={filters} onApply={setFilters} />
            <SortMenu value={sort} onChange={setSort} options={SORT_OPTIONS} compact />
            <label className="flex h-8 w-full items-center gap-2 rounded-md border border-subtle bg-surface-1 px-2.5 sm:w-56">
              <Search className="size-3.5 shrink-0 text-tertiary" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search projects"
                placeholder="Search projects..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full bg-transparent text-12 outline-none placeholder:text-placeholder"
              />
            </label>
          </div>
        </div>
        <div className="w-full overflow-x-auto rounded-md border border-subtle bg-surface-1">
          <table className="w-full min-w-[700px] text-left text-13">
            <thead className="border-b border-subtle bg-[#EAF2FF] text-10 text-secondary uppercase">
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
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-12 text-secondary">
                    <span role="status">Loading projects...</span>
                  </td>
                </tr>
              )}
              {failures.map((failure) => {
                const organization = workspaces[failure.organizationId];
                return (
                  <tr key={failure.organizationId}>
                    <td colSpan={4} className="px-3 py-4 text-12 text-danger-primary">
                      <span role="alert">
                        Could not load projects for {organization?.is_personal ? "Personal" : organization?.name}.{" "}
                        <button type="button" className="underline" onClick={() => void mutate()}>
                          Retry
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
              {rows.map(({ project, organization }) => (
                <ProjectTableRow key={project.id} project={project} organization={organization} />
              ))}
              {!isLoading && data && !rows.length && failures.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-12 text-secondary">
                    {isFiltered ? "No matching projects." : "No projects yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {!organizations.length && <p className="p-4 text-13 text-secondary">No organisations found.</p>}
        </div>
      </div>
    </main>
  );
});
