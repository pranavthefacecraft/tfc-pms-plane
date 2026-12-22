/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { BriefcaseBusiness, List } from "lucide-react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { AddOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { NewTaskPanel } from "@/components/profile/new-task-panel";
import { useRefreshProfileTasks } from "@/components/profile/create-task-button";
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useUser, useUserPermissions } from "@/hooks/store/user";

export const TopNavCreateMenu = observer(function TopNavCreateMenu({
  workspaceSlug,
  compact = false,
}: {
  workspaceSlug: string;
  compact?: boolean;
}) {
  const [taskOpen, setTaskOpen] = useState(false);
  const { t } = useTranslation();
  const { toggleCreateProjectModal } = useCommandPalette();
  const { allowPermissions } = useUserPermissions();
  const { data: user } = useUser();
  const refreshTasks = useRefreshProfileTasks(workspaceSlug, user?.id);
  const canCreate = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.WORKSPACE,
    workspaceSlug
  );

  if (!canCreate) return null;

  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <button
              type="button"
              aria-label={t("common.create")}
              className={`flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-[#135DDD] bg-surface-1 text-14 font-medium text-[#135DDD] hover:bg-[#135DDD]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#135DDD] ${compact ? "w-10" : "w-full px-3"}`}
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#135DDD] text-white">
                <AddOutline className="size-4" aria-hidden="true" />
              </span>
              {!compact && t("common.create")}
            </button>
          }
        />
        <MenuContent side="right" align="start" sideOffset={12} data-sidebar-create-menu>
          <div className="w-60 max-w-[calc(100vw-2rem)] [&_[role=menuitem]]:h-14 [&_[role=menuitem]]:gap-3 [&_[role=menuitem]]:rounded-lg [&_[role=menuitem]]:px-3 [&_[role=menuitem]_span]:text-16 [&_[role=menuitem]_span]:font-semibold">
            <MenuItem
              icon={
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF2FF] text-[#3A4D66]">
                  <List className="size-5" aria-hidden="true" />
                </div>
              }
              label="Task"
              onClick={() => setTaskOpen(true)}
            />
            <MenuItem
              icon={
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF2FF] text-[#3A4D66]">
                  <BriefcaseBusiness className="size-5" aria-hidden="true" />
                </div>
              }
              label="Project"
              onClick={() => toggleCreateProjectModal(true)}
            />
          </div>
        </MenuContent>
      </Menu>
      {taskOpen && (
        <NewTaskPanel workspaceSlug={workspaceSlug} onClose={() => setTaskOpen(false)} onSaved={refreshTasks} />
      )}
    </>
  );
});
