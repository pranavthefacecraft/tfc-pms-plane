import { useId, useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, ChevronDown, Folder, LockKeyhole, Plus } from "lucide-react";
import useSWR from "swr";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import type { IWorkspace, TPartialProject } from "@plane/types";
import { cn } from "@plane/utils";
import { SidebarNavItem } from "@/components/sidebar/sidebar-navigation";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser } from "@/hooks/store/user";
import { orderedOrganizations, useOrganizationProjects } from "@/hooks/use-organization-projects";
import { SidebarProjectIcon } from "./sidebar-project-icon";
import { useNavigationWorkspaceSlug } from "@/lib/workspace-navigation";

export function OrganizationProjectsError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="px-2 py-2 text-12 text-danger-primary">
      Could not load projects.{" "}
      <button type="button" onClick={retry} className="underline">
        Retry
      </button>
    </div>
  );
}

const OrganizationGroup = observer(function OrganizationGroup({
  organization,
  compact,
}: {
  organization: IWorkspace;
  compact: boolean;
}) {
  const [open, setOpen] = useState(true);
  const id = useId();
  const pathname = usePathname();
  const { projects, error, isLoading, retry } = useOrganizationProjects(organization, open);
  const OrganizationIcon = organization.is_personal ? LockKeyhole : Building2;
  const name = organization.is_personal ? "Personal" : organization.name;
  const joined = projects.filter((project) => !!project.member_role);
  const canCreate = organization.role >= 15;
  const color = organization.is_personal ? "text-[#B65B23]" : "text-[#9855FF]";

  if (compact) {
    return <CompactOrganizationGroup organization={organization} projects={joined} hasError={!!error} retry={retry} />;
  }

  return (
    <section aria-label={name}>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          aria-label={`${open ? "Collapse" : "Expand"} ${name}`}
          onClick={() => setOpen((value) => !value)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-2 text-left text-13 font-semibold hover:bg-layer-1"
        >
          <ChevronDown className={cn("size-3.5 shrink-0 text-[#4C83FF]", !open && "-rotate-90")} />
          <OrganizationIcon className={cn("size-4 shrink-0", color)} />
          <span className={cn("truncate", color)}>{name}</span>
        </button>
        {canCreate && (
          <Link
            href={`/${organization.slug}/projects?createProject=true`}
            aria-label={`Create project in ${name}`}
            title={`Create project in ${name}`}
            className="rounded-md p-1 text-[#4C83FF] hover:bg-layer-1"
          >
            <Plus className="size-4" />
          </Link>
        )}
      </div>
      {open && (
        <div id={id} className="ml-3 border-l border-subtle pl-2">
          {isLoading && (
            <p role="status" className="px-2 py-2 text-12 text-tertiary">
              Loading projects...
            </p>
          )}
          {error ? (
            <OrganizationProjectsError retry={retry} />
          ) : (
            joined.map((project) => (
              <Link key={project.id} href={`/${organization.slug}/projects/${project.id}/board`}>
                <SidebarNavItem isActive={pathname.startsWith(`/${organization.slug}/projects/${project.id}/`)}>
                  <span className="flex min-w-0 items-center gap-2 py-1 text-12">
                    <span className="shrink-0 text-[#4C83FF]">
                      <SidebarProjectIcon />
                    </span>
                    <span className="truncate">{project.name}</span>
                  </span>
                </SidebarNavItem>
              </Link>
            ))
          )}
          {!isLoading && !error && joined.length === 0 && (
            <Link
              href={`/${organization.slug}/projects`}
              className="block px-2 py-2 text-12 text-tertiary hover:underline"
            >
              {projects.length ? "Browse projects" : "No projects yet"}
            </Link>
          )}
        </div>
      )}
    </section>
  );
});

function CompactOrganizationGroup({
  organization,
  projects,
  hasError,
  retry,
}: {
  organization: IWorkspace;
  projects: TPartialProject[];
  hasError: boolean;
  retry: () => void;
}) {
  const pathname = usePathname();
  const name = organization.is_personal ? "Personal" : organization.name;
  const OrganizationIcon = organization.is_personal ? LockKeyhole : Building2;
  return (
    <div className="flex flex-col gap-1">
      <Tooltip label={name} side="right" showArrow>
        <Link href={`/${organization.slug}/projects`} aria-label={name}>
          <SidebarNavItem>
            <span
              className={cn(
                "flex w-full justify-center py-2",
                organization.is_personal ? "text-[#B65B23]" : "text-[#9855FF]"
              )}
            >
              <OrganizationIcon className="size-4" />
            </span>
          </SidebarNavItem>
        </Link>
      </Tooltip>
      {hasError && (
        <button
          type="button"
          onClick={retry}
          aria-label={`Retry projects for ${name}`}
          className="text-11 text-danger-primary"
        >
          Retry
        </button>
      )}
      {projects.map((project) => (
        <Tooltip key={project.id} label={`${name}: ${project.name}`} side="right" showArrow>
          <Link href={`/${organization.slug}/projects/${project.id}/board`} aria-label={project.name}>
            <SidebarNavItem isActive={pathname.startsWith(`/${organization.slug}/projects/${project.id}/`)}>
              <span className="flex w-full justify-center py-2 text-[#135DDD]">
                <SidebarProjectIcon />
              </span>
            </SidebarNavItem>
          </Link>
        </Tooltip>
      ))}
    </div>
  );
}

export const OrganizationProjects = observer(function OrganizationProjects({ compact = false }: { compact?: boolean }) {
  const { workspaces, ensurePersonalWorkspace } = useWorkspace();
  const { data: user } = useUser();
  const workspaceSlug = useNavigationWorkspaceSlug();
  const pathname = usePathname();
  const { error, mutate } = useSWR(user ? ["PERSONAL_ORGANIZATION", user.id] : null, ensurePersonalWorkspace, {
    revalidateIfStale: false,
    revalidateOnFocus: false,
  });
  return (
    <div className="flex flex-col gap-3 border-t border-subtle pt-3">
      {!compact && <h2 className="px-2 text-12 font-medium text-tertiary">Organisations</h2>}
      <Tooltip label="All Projects" side="right" disabled={!compact}>
        <Link href={`/${workspaceSlug}/all-projects`} aria-label="All Projects">
          <SidebarNavItem isActive={pathname.replace(/\/$/, "") === `/${workspaceSlug}/all-projects`}>
            <span className={cn("flex items-center gap-2 py-1.5 text-13", compact && "w-full justify-center")}>
              <Folder className="size-4 shrink-0" />
              {!compact && <span>All Projects</span>}
            </span>
          </SidebarNavItem>
        </Link>
      </Tooltip>
      {error && (
        <div role="alert" className="px-2 text-12 text-danger-primary">
          Could not load Personal organisation.{" "}
          <button type="button" className="underline" onClick={() => void mutate()}>
            Retry
          </button>
        </div>
      )}
      {orderedOrganizations(workspaces).map((organization) => (
        <OrganizationGroup key={organization.id} organization={organization} compact={compact} />
      ))}
    </div>
  );
});
