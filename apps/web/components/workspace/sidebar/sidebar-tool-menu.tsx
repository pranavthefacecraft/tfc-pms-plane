/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Popover, PopoverTrigger } from "@makeplane/propel/components/popover";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { Grid2X2, NotebookTabs, SquarePen, Video } from "lucide-react";
// components
import { SidebarNavItem } from "@/components/sidebar/sidebar-navigation";
// hooks
import { useAppTheme } from "@/hooks/store/use-app-theme";
import { useNavigationWorkspaceSlug } from "@/lib/workspace-navigation";

const TOOL_ITEMS = [
  { key: "recorder", label: "Recorder", path: "tool/recorder", icon: Video, tile: "bg-[#FDE8E8] text-[#B42318]" },
  { key: "pages", label: "Notepad", path: "tool/pages", icon: NotebookTabs, tile: "bg-[#EAF1FD] text-[#135DDD]" },
  {
    key: "whiteboards",
    label: "Whiteboard",
    path: "tool/whiteboards",
    icon: SquarePen,
    tile: "bg-[#FDF1C7] text-[#A86A00]",
  },
];

export const SidebarToolMenu = observer(function SidebarToolMenu({ compact = false }: { compact?: boolean }) {
  const workspaceSlug = useNavigationWorkspaceSlug();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { toggleSidebar, isExtendedSidebarOpened, toggleExtendedSidebar } = useAppTheme();

  const handleLinkClick = () => {
    setOpen(false);
    if (window.innerWidth < 768) toggleSidebar();
    if (isExtendedSidebarOpened) toggleExtendedSidebar(false);
  };

  const tools = TOOL_ITEMS.map((item) => {
    const href = `/${workspaceSlug?.toString()}/${item.path}/`;
    const isActive =
      pathname.startsWith(href.slice(0, -1)) ||
      (item.key === "whiteboards" && pathname.startsWith(`/${workspaceSlug}/tool/shared-whiteboards/`));
    return { key: item.key, label: item.label, icon: item.icon, tile: item.tile, href, isActive };
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip label="Tools" disabled={!compact || open} side="right" showArrow positionMethod="fixed">
        <PopoverTrigger render={<button type="button" aria-label="Tools" className="w-full text-left outline-none" />}>
          <SidebarNavItem isActive={open || tools.some((tool) => tool.isActive)}>
            <div className={compact ? "flex w-full justify-center py-2" : "flex items-center gap-1.5 py-[1px]"}>
              <Grid2X2 className="size-4 flex-shrink-0" />
              {!compact && <p className="text-13 leading-5 font-medium">Tools</p>}
            </div>
          </SidebarNavItem>
        </PopoverTrigger>
      </Tooltip>
      <BasePopover.Portal>
        <BasePopover.Positioner side="right" align="start" sideOffset={12} collisionPadding={16} className="z-30">
          <BasePopover.Popup className="w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-subtle bg-surface-1 p-4 shadow-overlay-200 outline-none">
            <nav aria-label="Tools" className="flex flex-col gap-1">
              {tools.map(({ key, href, label, icon: Icon, tile, isActive }) => (
                <Link
                  key={key}
                  href={href}
                  onClick={handleLinkClick}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md px-2 py-2 text-14 font-semibold hover:bg-layer-1-hover ${isActive ? "bg-[#EAF2FF] text-[#135DDD]" : "text-primary"}`}
                >
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-md ${isActive ? "text-[#135DDD]" : tile}`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  {label}
                </Link>
              ))}
            </nav>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </Popover>
  );
});
