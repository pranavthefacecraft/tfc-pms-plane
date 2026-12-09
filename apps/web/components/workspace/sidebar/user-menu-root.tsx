/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useContext, useState, useEffect } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { Menu as BaseMenu } from "@base-ui/react/menu";
import { CalendarDays, Plus, UserRound } from "lucide-react";
// plane imports
import { Avatar } from "@makeplane/propel/components/avatar";
import { Menu, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { useTranslation } from "@plane/i18n";
import { getFileURL } from "@plane/utils";
// components
import { AppSidebarItem } from "@/components/sidebar/sidebar-item";
// hooks
import { useAppTheme } from "@/hooks/store/use-app-theme";
import { useUser } from "@/hooks/store/user";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useInstance } from "@/hooks/store/use-instance";
import { OutOfOfficeDialog, OutOfOfficeStatus } from "./out-of-office";
import { AddOrganizationDialog } from "./add-organization-dialog";
import { WorkspaceNavigationContext } from "@/lib/workspace-navigation";

export const UserMenuRoot = observer(function UserMenuRoot({ showInitial = false }: { showInitial?: boolean }) {
  // states
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [outOfOfficeOpen, setOutOfOfficeOpen] = useState(false);
  const [organizationOpen, setOrganizationOpen] = useState(false);
  // store hooks
  const { toggleAnySidebarDropdown } = useAppTheme();
  const { data: currentUser } = useUser();
  const { currentWorkspace: routeWorkspace, workspaces } = useWorkspace();
  const navigationSlug = useContext(WorkspaceNavigationContext);
  const currentWorkspace =
    routeWorkspace || Object.values(workspaces ?? {}).find((workspace) => workspace.slug === navigationSlug);
  const { config } = useInstance();
  const userInitial = Array.from(
    currentUser?.first_name?.trim() || currentUser?.display_name?.trim() || currentUser?.email?.trim() || ""
  )[0]?.toUpperCase();
  const profileInitials =
    [currentUser?.first_name, currentUser?.last_name]
      .map((name) => Array.from(name?.trim() || "")[0] || "")
      .join("")
      .toUpperCase() || userInitial;
  const displayName =
    [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(" ") ||
    currentUser?.display_name ||
    currentUser?.email ||
    "";
  // translation
  const { t } = useTranslation();

  // Toggle sidebar dropdown state when menu is open
  useEffect(() => {
    if (isUserMenuOpen) toggleAnySidebarDropdown(true);
    else toggleAnySidebarDropdown(false);
  }, [isUserMenuOpen, toggleAnySidebarDropdown]);

  return (
    <div className="flex items-center">
      <Menu open={isUserMenuOpen} onOpenChange={setIsUserMenuOpen}>
        {/* propel: `AppSidebarItem` takes no arbitrary props, so it cannot be the Base UI trigger
            — the popup would have no element to anchor to. The trigger is a plain button wearing
            the same chrome, with the item's own icon part inside it. */}
        <MenuTrigger
          render={
            <button
              type="button"
              className="group flex flex-col items-center justify-center gap-0.5 text-tertiary"
              aria-label={t("aria_labels.projects_sidebar.open_user_menu")}
            >
              {showInitial ? (
                <span className="flex size-8 items-center justify-center rounded-full bg-[#135DDD] text-14 font-medium text-white">
                  {userInitial}
                </span>
              ) : (
                <AppSidebarItem.Icon
                  icon={
                    <Avatar
                      alt={currentUser?.display_name}
                      fallback={currentUser?.display_name?.[0]?.toUpperCase()}
                      src={getFileURL(currentUser?.avatar_url ?? "")}
                      size="xs"
                    />
                  }
                  highlight={isUserMenuOpen}
                />
              )}
            </button>
          }
        />
        <BaseMenu.Portal>
          <BaseMenu.Positioner side="bottom" align="end" sideOffset={6} collisionPadding={16} className="z-30">
            <BaseMenu.Popup className="shadow-lg max-h-[var(--available-height)] overflow-y-auto rounded-lg border border-subtle bg-surface-1 outline-none">
              <div className="w-[400px] max-w-[calc(100vw-2rem)] p-4">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#135DDD] text-16 font-medium text-white"
                  >
                    {profileInitials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-16 font-semibold text-primary">{displayName}</p>
                    <p className="mt-0.5 truncate text-14 text-tertiary">{currentUser?.email}</p>
                    {currentWorkspace && currentUser?.id && (
                      <BaseMenu.Item
                        render={<Link href={`/${currentWorkspace.slug}/profile/${currentUser.id}?view=profile`} />}
                        className="inline-block text-13 font-semibold text-[#135DDD] outline-none data-highlighted:underline"
                      >
                        View Profile
                      </BaseMenu.Item>
                    )}
                  </div>
                </div>
                <OutOfOfficeStatus />
                <BaseMenu.Item
                  className="my-3 flex w-full items-center justify-center gap-1.5 rounded-full border border-subtle px-3 py-2 text-14 text-primary outline-none data-highlighted:bg-layer-1-hover"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    setOutOfOfficeOpen(true);
                  }}
                >
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  Set out of office
                </BaseMenu.Item>
                <div className="space-y-1 border-t border-subtle pt-2">
                  {!config?.is_workspace_creation_disabled && (
                    <MenuItem
                      icon={<Plus className="size-4 text-[#135DDD]" />}
                      label="Add Organisation"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        setOrganizationOpen(true);
                      }}
                    />
                  )}
                  <MenuItem
                    icon={<UserRound className="size-4" />}
                    label="Manage Account"
                    render={<Link href="/settings/profile/general" />}
                  />
                </div>
              </div>
            </BaseMenu.Popup>
          </BaseMenu.Positioner>
        </BaseMenu.Portal>
      </Menu>
      {outOfOfficeOpen && <OutOfOfficeDialog onClose={() => setOutOfOfficeOpen(false)} />}
      {organizationOpen && <AddOrganizationDialog onClose={() => setOrganizationOpen(false)} />}
    </div>
  );
});
