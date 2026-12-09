import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import type { IWorkspace } from "@plane/types";
import { PageHead } from "@/components/core/page-title";
import { OrganizationProjectsError } from "@/components/workspace/sidebar/organization-projects";
import { SidebarProjectIcon } from "@/components/workspace/sidebar/sidebar-project-icon";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { orderedOrganizations, useOrganizationProjects } from "@/hooks/use-organization-projects";

const OrganizationProjectSection = observer(function OrganizationProjectSection({
  organization,
  query,
}: {
  organization: IWorkspace;
  query: string;
}) {
  const { projects, error, isLoading, retry } = useOrganizationProjects(organization);
  const filtered = projects.filter((project) => project.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section className="rounded-xl border border-subtle bg-surface-1">
      <div className="flex items-center justify-between gap-3 border-b border-subtle p-4">
        <h2 className="text-14 font-semibold">{organization.is_personal ? "Personal" : organization.name}</h2>
        {organization.role >= 15 && (
          <Link
            href={`/${organization.slug}/projects?createProject=true`}
            className="text-12 text-accent-primary hover:underline"
          >
            Add project
          </Link>
        )}
      </div>
      {isLoading && (
        <p role="status" className="p-4 text-13 text-secondary">
          Loading projects...
        </p>
      )}
      {error ? (
        <OrganizationProjectsError retry={retry} />
      ) : (
        <ul className="divide-y divide-subtle">
          {filtered.map((project) => (
            <li key={project.id}>
              <Link
                href={
                  project.member_role
                    ? `/${organization.slug}/projects/${project.id}/board`
                    : `/${organization.slug}/projects`
                }
                className="flex items-center gap-3 p-4 text-13 hover:bg-layer-1"
              >
                <span className="text-[#4C83FF]">
                  <SidebarProjectIcon />
                </span>
                <span className="min-w-0 flex-1 truncate">{project.name}</span>
                {!project.member_role && <span className="text-12 text-accent-primary">Browse to join</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!isLoading && !error && !filtered.length && (
        <p className="p-4 text-13 text-secondary">{query.trim() ? "No matching projects." : "No projects yet."}</p>
      )}
    </section>
  );
});

export const AllOrganizationProjects = observer(function AllOrganizationProjects() {
  const { workspaces } = useWorkspace();
  const [query, setQuery] = useState("");
  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <PageHead title="All Projects - Clevdex" />
      <h1 className="text-24 font-semibold">All Projects</h1>
      <p className="mt-1 text-13 text-secondary">Projects across your organizations.</p>
      <input
        type="search"
        aria-label="Search all projects"
        placeholder="Search projects..."
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="my-5 w-full max-w-sm rounded-lg border border-subtle bg-surface-1 px-3 py-2 text-13 outline-none focus:border-accent-strong"
      />
      <div className="flex flex-col gap-4">
        {orderedOrganizations(workspaces).map((organization) => (
          <OrganizationProjectSection key={organization.id} organization={organization} query={query} />
        ))}
      </div>
    </div>
  );
});
