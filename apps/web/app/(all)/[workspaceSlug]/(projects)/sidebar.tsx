/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// components
import { SidebarWrapper } from "@/components/sidebar/sidebar-wrapper";
import { OrganizationProjects } from "@/components/workspace/sidebar/organization-projects";
import { SidebarMenuItems } from "@/components/workspace/sidebar/sidebar-menu-items";
import { WorkspaceMenuRoot } from "@/components/workspace/sidebar/workspace-menu-root";

export const AppSidebar = observer(function AppSidebar({ compact = false }: { compact?: boolean }) {
  return (
    <SidebarWrapper compact={compact} title="Projects" header={<WorkspaceMenuRoot variant="top-navigation" />}>
      <SidebarMenuItems compact={compact} />
      <OrganizationProjects compact={compact} />
    </SidebarWrapper>
  );
});
