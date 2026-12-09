/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import type { ReactNode } from "react";
import { useParams } from "next/navigation";
import { ProjectsAppPowerKProvider } from "@/components/power-k/projects-app-provider";
import { TopNavigationRoot } from "@/components/navigation/top-navigation-root";
import { useAppTheme } from "@/hooks/store/use-app-theme";
import { ProjectAppSidebar } from "@/app/(all)/[workspaceSlug]/(projects)/_sidebar";
import { ExtendedProjectSidebar } from "@/app/(all)/[workspaceSlug]/(projects)/extended-project-sidebar";

export const ProjectShell = observer(function ProjectShell({ children }: { children: ReactNode }) {
  const { sidebarCollapsed } = useAppTheme();
  const { workspaceSlug } = useParams();

  return (
    <>
      <ProjectsAppPowerKProvider />
      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-lg border border-subtle">
        <div id="full-screen-portal" className="absolute inset-0 w-full" />
        <div className="relative flex size-full overflow-hidden">
          <ProjectAppSidebar />
          {workspaceSlug && <ExtendedProjectSidebar />}
          <main className="bg-pms-content relative isolate flex h-full min-w-0 flex-1 flex-col overflow-hidden dark:bg-surface-1">
            <TopNavigationRoot showWorkspaceMenu={false} showSidebarToggle={!!sidebarCollapsed} />
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div id="project-task-details-portal" className="pointer-events-none absolute inset-0 z-[25]" />
              {children}
            </div>
          </main>
        </div>
      </div>
    </>
  );
});
