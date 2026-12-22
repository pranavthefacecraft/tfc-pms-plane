import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { ProjectAppSidebar } from "@/app/(all)/[workspaceSlug]/(projects)/_sidebar";
import { WorkspaceNavigationContext } from "@/lib/workspace-navigation";

const state = vi.hoisted(() => ({
  workspaceSlug: undefined as string | undefined,
  collapsed: false,
  allowPermissions: vi.fn(() => true),
}));

vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("next/navigation", () => ({ useParams: () => ({ workspaceSlug: state.workspaceSlug }) }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/hooks/store/use-app-theme", () => ({
  useAppTheme: () => ({
    sidebarCollapsed: state.collapsed,
    toggleSidebar: vi.fn(),
    sidebarPeek: false,
    toggleSidebarPeek: vi.fn(),
    isExtendedSidebarOpened: true,
    isAnySidebarDropdownOpen: false,
    toggleExtendedSidebar: vi.fn(),
  }),
}));
vi.mock("@/hooks/store/user", () => ({
  useUserPermissions: () => ({ allowPermissions: state.allowPermissions }),
}));
vi.mock("@/hooks/use-navigation-preferences", () => ({
  useWorkspaceNavigationPreferences: () => ({
    preferences: { items: {} },
    updateWorkspaceItemSortOrder: vi.fn(),
  }),
}));
vi.mock("@/app/(all)/[workspaceSlug]/(projects)/sidebar", () => ({
  AppSidebar: ({ compact }: { compact?: boolean }) => <nav>{compact ? "Compact navigation" : "Navigation"}</nav>,
}));
vi.mock("@/app/(all)/[workspaceSlug]/(projects)/extended-sidebar-wrapper", () => ({
  ExtendedSidebarWrapper: ({ children }: { children: ReactNode }) => (
    <aside aria-label="Organisation navigation">{children}</aside>
  ),
}));
vi.mock("@/components/workspace/sidebar/extended-sidebar-item", () => ({
  ExtendedSidebarItem: () => <span>Organisation item</span>,
}));

beforeEach(() => {
  state.workspaceSlug = undefined;
  state.collapsed = false;
  vi.clearAllMocks();
});

it.each([false, true])(
  "renders global Activity navigation without mounting organisation-only items (collapsed: %s)",
  (collapsed) => {
    state.collapsed = collapsed;
    const markup = renderToStaticMarkup(
      <WorkspaceNavigationContext.Provider value="personal">
        <ProjectAppSidebar />
      </WorkspaceNavigationContext.Provider>
    );
    expect(markup).toContain('aria-label="Main sidebar"');
    const host = document.createElement("div");
    host.innerHTML = markup;
    expect(host.querySelector<HTMLElement>("#main-sidebar")?.style.width).toBe(collapsed ? "60px" : "240px");
    expect(host.querySelector('[aria-label="Resize sidebar"]')).toBeNull();
    expect(markup).not.toContain('aria-label="Organisation navigation"');
    expect(state.allowPermissions).not.toHaveBeenCalled();
  }
);

it("preserves extended navigation and its organisation permissions on scoped pages", () => {
  state.workspaceSlug = "team";
  const markup = renderToStaticMarkup(<ProjectAppSidebar />);
  expect(markup).toContain('aria-label="Organisation navigation"');
  expect(markup).toContain("Organisation item");
  expect(state.allowPermissions).toHaveBeenCalledWith(expect.anything(), expect.anything(), "team");
});
