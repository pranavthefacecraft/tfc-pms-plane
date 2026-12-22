/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// components
import { SidebarWrapper } from "@/components/sidebar/sidebar-wrapper";
import { SidebarMenuItems } from "@/components/workspace/sidebar/sidebar-menu-items";
import { WorkspaceMenuRoot } from "@/components/workspace/sidebar/workspace-menu-root";
import { TopNavCreateMenu } from "@/components/navigation/create-menu";
import { useNavigationWorkspaceSlug } from "@/lib/workspace-navigation";

export const AppSidebar = observer(function AppSidebar({ compact = false }: { compact?: boolean }) {
  const workspaceSlug = useNavigationWorkspaceSlug();
  return (
    <SidebarWrapper
      compact={compact}
      title="Projects"
      header={<WorkspaceMenuRoot variant="top-navigation" />}
      quickActions={workspaceSlug ? <TopNavCreateMenu workspaceSlug={workspaceSlug} compact={compact} /> : undefined}
    >
      <SidebarMenuItems compact={compact} />
    </SidebarWrapper>
  );
});
