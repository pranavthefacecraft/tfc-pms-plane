/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactNode } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip } from "@makeplane/propel/components/tooltip";
// plane imports
import type { IWorkspaceSidebarNavigationItem } from "@plane/constants";
import { EUserPermissionsLevel } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { cn, joinUrlPath } from "@plane/utils";
// components
import { SidebarNavItem } from "@/components/sidebar/sidebar-navigation";
// hooks
import { useAppTheme } from "@/hooks/store/use-app-theme";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useWorkspaceNavigationPreferences } from "@/hooks/use-navigation-preferences";
// plane web imports
import { getSidebarNavigationItemIcon } from "@/components/workspace/sidebar/helper";
import { useNavigationWorkspaceSlug } from "@/lib/workspace-navigation";

type Props = {
  compact?: boolean;
  item: IWorkspaceSidebarNavigationItem;
  additionalRender?: (itemKey: string, workspaceSlug: string) => ReactNode;
  additionalStaticItems?: string[];
};

export const SidebarItemBase = observer(function SidebarItemBase({
  item,
  additionalRender,
  additionalStaticItems,
  compact = false,
}: Props) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const workspaceSlug = useNavigationWorkspaceSlug();
  const { allowPermissions } = useUserPermissions();
  const { isWorkspaceItemPinned } = useWorkspaceNavigationPreferences();
  const { data } = useUser();

  const { toggleSidebar, isExtendedSidebarOpened, toggleExtendedSidebar } = useAppTheme();

  const handleLinkClick = () => {
    if (window.innerWidth < 768) toggleSidebar();
    if (isExtendedSidebarOpened) toggleExtendedSidebar(false);
  };

  const staticItems = [
    "home",
    "pi_chat",
    "projects",
    "your_work",
    "stickies",
    "drafts",
    ...(additionalStaticItems || []),
  ];
  const slug = workspaceSlug?.toString() || "";

  if (!allowPermissions(item.access, EUserPermissionsLevel.WORKSPACE, slug)) return null;

  const isPinned = isWorkspaceItemPinned(item.key);
  if (!isPinned && !staticItems.includes(item.key)) return null;

  const itemHref =
    item.key === "home"
      ? item.href
      : item.key === "your_work" && data?.id
        ? joinUrlPath(slug, item.href, data?.id)
        : joinUrlPath(slug, item.href);
  const icon = getSidebarNavigationItemIcon(item.key);
  const isActivity = item.key === "home";
  const isActive = item.highlight(pathname, itemHref);
  const label = item.key === "your_work" ? "My tasks" : t(isActivity ? "activity" : item.labelTranslationKey);

  return (
    <Tooltip label={label} disabled={!compact} side="right" showArrow positionMethod="fixed">
      <Link href={itemHref} onClick={handleLinkClick} aria-label={label}>
        <SidebarNavItem
          isActive={isActive}
          className={cn({
            "hover:text-[#135DDD]": isActivity,
          })}
        >
          <div className={compact ? "flex w-full justify-center py-2" : "flex items-center gap-1.5 py-[1px]"}>
            {icon}
            {!compact && <p className="text-13 leading-5 font-medium">{label}</p>}
          </div>
          {!compact && additionalRender?.(item.key, slug)}
        </SidebarNavItem>
      </Link>
    </Tooltip>
  );
});
