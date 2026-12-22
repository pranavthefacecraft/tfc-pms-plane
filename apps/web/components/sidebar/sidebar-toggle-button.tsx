/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "@plane/i18n";
// hooks
import { useAppTheme } from "@/hooks/store/use-app-theme";

export const AppSidebarToggleButton = observer(function AppSidebarToggleButton() {
  // store hooks
  const { sidebarCollapsed, toggleSidebar, sidebarPeek, toggleSidebarPeek } = useAppTheme();
  // plane hooks
  const { t } = useTranslation();

  return (
    <button
      type="button"
      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#135DDD] text-white hover:bg-[#0F4FC0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#135DDD]"
      aria-expanded={!sidebarCollapsed}
      aria-controls="main-sidebar"
      aria-label={t(
        sidebarCollapsed
          ? "aria_labels.projects_sidebar.expand_sidebar"
          : "aria_labels.projects_sidebar.collapse_sidebar"
      )}
      onClick={() => {
        if (sidebarPeek) toggleSidebarPeek(false);
        toggleSidebar();
      }}
    >
      {sidebarCollapsed ? (
        <ChevronRight className="size-4" aria-hidden="true" />
      ) : (
        <ChevronLeft className="size-4" aria-hidden="true" />
      )}
    </button>
  );
});
