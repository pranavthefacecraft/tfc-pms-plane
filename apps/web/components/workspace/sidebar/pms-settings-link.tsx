/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import { SidebarNavItem } from "@/components/sidebar/sidebar-navigation";
import { useNavigationWorkspaceSlug } from "@/lib/workspace-navigation";

export function PMSSettingsLink({ compact = false }: { compact?: boolean }) {
  const workspaceSlug = useNavigationWorkspaceSlug();
  const pathname = usePathname();
  const href = `/${workspaceSlug}/pms-settings`;
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Tooltip label="PMS Settings" disabled={!compact} side="right" showArrow positionMethod="fixed">
      <Link
        href={`${href}/account`}
        aria-current={active ? "page" : undefined}
        aria-label={compact ? "PMS Settings" : undefined}
      >
        <SidebarNavItem
          isActive={active}
          className={active ? "dark:text-custom-primary-100 text-[#135DDD]" : undefined}
        >
          <div className={compact ? "flex w-full justify-center py-2" : "flex items-center gap-1.5 py-[1px]"}>
            <Settings className="size-4 shrink-0" />
            {!compact && <span className="text-13 leading-5 font-medium">PMS Settings</span>}
          </div>
        </SidebarNavItem>
      </Link>
    </Tooltip>
  );
}
