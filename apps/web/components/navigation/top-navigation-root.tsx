/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// components
import { observer } from "mobx-react";
import { useParams, usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@plane/utils";
import { TopNavPowerK } from "@/components/navigation";
import { UserMenuRoot } from "@/components/workspace/sidebar/user-menu-root";
import { WorkspaceMenuRoot } from "@/components/workspace/sidebar/workspace-menu-root";
import { useAppRailPreferences } from "@/hooks/use-navigation-preferences";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import { Bell } from "lucide-react";
import useSWR from "swr";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { TopNavCreateMenu } from "./create-menu";
import { AppSidebarToggleButton } from "@/components/sidebar/sidebar-toggle-button";

export const TopNavigationRoot = observer(function TopNavigationRoot({
  showWorkspaceMenu = true,
  showSidebarToggle = false,
}: {
  showWorkspaceMenu?: boolean;
  showSidebarToggle?: boolean;
}) {
  // router
  const { workspaceSlug } = useParams();
  const pathname = usePathname();

  // store hooks
  const { unreadNotificationsCount, getUnreadNotificationsCount } = useWorkspaceNotifications();
  const { preferences } = useAppRailPreferences();

  const showLabel = preferences.displayMode === "icon_with_label";

  // Fetch notification count
  useSWR(
    workspaceSlug ? "WORKSPACE_UNREAD_NOTIFICATION_COUNT" : null,
    workspaceSlug ? () => getUnreadNotificationsCount(workspaceSlug.toString()) : null
  );

  // Calculate notification count
  const isMentionsEnabled = unreadNotificationsCount.mention_unread_notifications_count > 0;
  const totalNotifications = isMentionsEnabled
    ? unreadNotificationsCount.mention_unread_notifications_count
    : unreadNotificationsCount.total_unread_notifications_count;

  return (
    <div
      className={cn(
        "z-[27] flex min-h-10 w-full shrink-0 items-center gap-3 border-b border-[#E2E6EF] bg-[#ffffff] px-3.5 py-4 transition-all duration-300 dark:border-subtle dark:bg-surface-1",
        {
          "px-2": !showLabel,
        }
      )}
    >
      {showSidebarToggle && (
        <div className="md:hidden">
          <AppSidebarToggleButton />
        </div>
      )}
      {workspaceSlug && (
        <div hidden className="hidden">
          <TopNavCreateMenu workspaceSlug={workspaceSlug.toString()} />
        </div>
      )}
      {/* Workspace Menu */}
      {showWorkspaceMenu && (
        <div className="min-w-0 flex-1">
          <WorkspaceMenuRoot variant="top-navigation" />
        </div>
      )}
      {/* Power K Search */}
      <div className="min-w-0 flex-1 sm:flex-initial [&>div>div:first-child]:max-w-full">
        <TopNavPowerK />
      </div>
      {/* Additional Actions */}
      <div className="ml-auto flex shrink-0 items-center justify-end gap-3">
        <Tooltip label="Inbox" side="bottom">
          <Link
            href={`/${workspaceSlug?.toString()}/notifications/`}
            aria-label="Notifications"
            aria-current={pathname?.includes("/notifications/") ? "page" : undefined}
            className="relative flex size-8 items-center justify-center rounded-lg border border-[#E2E6EF] text-[#3A4D66] hover:bg-layer-1 dark:border-subtle dark:text-secondary"
          >
            <Bell className="size-5" strokeWidth={2.5} />
            {totalNotifications > 0 && <span className="absolute -top-1 -right-0.5 size-2 rounded-full bg-[#E5252A]" />}
          </Link>
        </Tooltip>
        <div className="flex size-8 items-center justify-center rounded-md hover:bg-layer-1-hover">
          <UserMenuRoot showInitial />
        </div>
      </div>
    </div>
  );
});
