/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
// components
import { ResizableSidebar } from "@/components/sidebar/resizable-sidebar";
// hooks
import { useAppTheme } from "@/hooks/store/use-app-theme";
// local imports
import { ExtendedAppSidebar } from "./extended-sidebar";
import { AppSidebar } from "./sidebar";

export const ProjectAppSidebar = observer(function ProjectAppSidebar() {
  const { workspaceSlug } = useParams();
  // store hooks
  const {
    sidebarCollapsed,
    toggleSidebar,
    sidebarPeek,
    toggleSidebarPeek,
    isExtendedSidebarOpened,
    isAnySidebarDropdownOpen,
  } = useAppTheme();
  // states
  const [sidebarWidth, setSidebarWidth] = useState(240);
  // derived values
  const isAnyExtendedSidebarOpen = !!workspaceSlug && isExtendedSidebarOpened;

  return (
    <>
      <ResizableSidebar
        showPeek={sidebarPeek}
        width={sidebarWidth}
        setWidth={setSidebarWidth}
        minWidth={240}
        maxWidth={240}
        defaultCollapsed={sidebarCollapsed}
        peekDuration={1500}
        onCollapsedChange={toggleSidebar}
        isCollapsed={sidebarCollapsed}
        toggleCollapsed={toggleSidebar}
        togglePeek={toggleSidebarPeek}
        extendedSidebar={workspaceSlug ? <ExtendedAppSidebar /> : undefined}
        isAnyExtendedSidebarExpanded={isAnyExtendedSidebarOpen}
        isAnySidebarDropdownOpen={isAnySidebarDropdownOpen}
        collapsedContent={<AppSidebar compact />}
      >
        <AppSidebar />
      </ResizableSidebar>
    </>
  );
});
