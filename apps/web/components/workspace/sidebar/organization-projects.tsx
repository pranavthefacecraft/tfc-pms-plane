import { observer } from "mobx-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Folder } from "lucide-react";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import { cn } from "@plane/utils";
import { SidebarNavItem } from "@/components/sidebar/sidebar-navigation";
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

export const ProjectsLink = observer(function ProjectsLink({ compact = false }: { compact?: boolean }) {
  const workspaceSlug = useNavigationWorkspaceSlug();
  const pathname = usePathname();
  if (!workspaceSlug) return null;
  const href = `/${workspaceSlug}/all-projects`;
  return (
    <div>
      <Tooltip label="Projects" side="right" disabled={!compact}>
        <Link href={href} aria-label="Projects">
          <SidebarNavItem isActive={pathname.replace(/\/$/, "") === `/${workspaceSlug}/all-projects`}>
            <span className={cn("flex items-center gap-2 py-1.5 text-13", compact && "w-full justify-center")}>
              <Folder className="size-4 shrink-0" />
              {!compact && <span>Projects</span>}
            </span>
          </SidebarNavItem>
        </Link>
      </Tooltip>
    </div>
  );
});
