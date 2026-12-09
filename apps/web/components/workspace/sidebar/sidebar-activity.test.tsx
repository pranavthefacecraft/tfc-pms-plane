import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS } from "@plane/constants";
import { SidebarItemBase } from "./sidebar-item";
import { PMSSettingsLink } from "./pms-settings-link";
import { SidebarToolMenu } from "./sidebar-tool-menu";
import { WorkspaceNavigationContext } from "@/lib/workspace-navigation";
import { clientLoader as legacyActivityLoader } from "@/app/(all)/[workspaceSlug]/(projects)/all-accounts-activity/page";

const route = vi.hoisted(() => ({ pathname: "/team/", workspaceSlug: "team" as string | undefined }));

vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@plane/i18n", () => ({
  useTranslation: () => ({ t: (key: string) => (key === "activity" ? "Activity" : key) }),
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: route.workspaceSlug }),
  usePathname: () => route.pathname,
}));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({ data: { id: "user" } }),
  useUserPermissions: () => ({ allowPermissions: () => true }),
}));
vi.mock("@/hooks/store/use-app-theme", () => ({
  useAppTheme: () => ({ toggleSidebar: vi.fn(), isExtendedSidebarOpened: false, toggleExtendedSidebar: vi.fn() }),
}));
vi.mock("@/hooks/use-navigation-preferences", () => ({
  useWorkspaceNavigationPreferences: () => ({ isWorkspaceItemPinned: () => false }),
}));

it.each([
  ["/activity/", true],
  ["/team/", false],
  ["/team/projects/", false],
  ["/team/projects/project/board/", false],
])("links Activity outside organisations and highlights it on %s", (pathname, active) => {
  route.pathname = pathname;
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <SidebarItemBase item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS["home"]} />
    </MemoryRouter>
  );
  const link = host.querySelector("a");
  const row = link?.firstElementChild;
  expect(link?.getAttribute("href")).toBe("/activity/");
  expect(link?.textContent).toBe("Activity");
  expect(link?.querySelector("svg.lucide-activity")).not.toBeNull();
  expect(row?.classList.contains("hover:text-[#135DDD]")).toBe(true);
  expect(row?.classList.contains("hover:bg-[#EAF2FF]")).toBe(true);
  expect(row?.classList.contains("text-[#135DDD]")).toBe(active);
  expect(row?.classList.contains("bg-[#EAF2FF]")).toBe(active);
});

it("labels personal work My tasks without changing its profile route", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <SidebarItemBase item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS["your-work"]} />
    </MemoryRouter>
  );
  expect(host.querySelector("a")?.textContent).toBe("My tasks");
  expect(host.querySelector("a")?.getAttribute("href")).toBe("/team/profile/user/");
  expect(host.querySelector("svg.lucide-list")).not.toBeNull();
});

it.each(["home", "your-work"])("keeps %s accessible as an icon-only link", (key) => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <SidebarItemBase compact item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS[key]} />
    </MemoryRouter>
  );
  const link = host.querySelector("a");
  expect(link?.textContent).toBe("");
  expect(link?.querySelector("svg")).not.toBeNull();
  expect(link?.getAttribute("aria-label")).toBe(key === "home" ? "Activity" : "My tasks");
  expect(link?.hasAttribute("title")).toBe(false);
  expect(link?.getAttribute("href")).toBe(key === "home" ? "/activity/" : "/team/profile/user/");
});

it("keeps global Activity and workspace-only links valid with no organisation in the URL", () => {
  route.workspaceSlug = undefined;
  try {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceNavigationContext.Provider value="personal">
          <SidebarItemBase item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS["home"]} />
          <SidebarItemBase item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS["your-work"]} />
          <PMSSettingsLink />
        </WorkspaceNavigationContext.Provider>
      </MemoryRouter>
    );
    expect(Array.from(host.querySelectorAll("a"), (link) => link.getAttribute("href"))).toEqual([
      "/activity/",
      "/personal/profile/user/",
      "/personal/pms-settings/account/",
    ]);
  } finally {
    route.workspaceSlug = "team";
  }
});

it("redirects the obsolete notification feed to the global overview", () => {
  try {
    legacyActivityLoader();
    expect.fail("Expected the old activity URL to redirect");
  } catch (response) {
    expect(response).toBeInstanceOf(Response);
    if (!(response instanceof Response)) throw response;
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/activity/");
  }
});

it.each([
  ["Activity", <SidebarItemBase key="home" compact item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS["home"]} />],
  ["My tasks", <SidebarItemBase key="work" compact item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS["your-work"]} />],
  ["PMS Settings", <PMSSettingsLink key="settings" compact />],
])("shows the %s tooltip on keyboard focus in compact mode", async (label, item) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() => root.render(<MemoryRouter>{item}</MemoryRouter>));
    const link = host.querySelector("a");
    await act(() => link?.focus());
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(label);
    await act(() => link?.blur());
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it("does not show a tooltip when navigation is expanded", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <MemoryRouter>
          <SidebarItemBase item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS["home"]} />
        </MemoryRouter>
      )
    );
    await act(() => host.querySelector("a")?.focus());
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it("shows the compact Activity tooltip on mouse hover", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <MemoryRouter>
          <SidebarItemBase compact item={WORKSPACE_SIDEBAR_STATIC_NAVIGATION_ITEMS["home"]} />
        </MemoryRouter>
      )
    );
    const link = host.querySelector("a");
    await act(() => {
      link?.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false }));
      link?.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 750));
    });
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe("Activity");
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it("shows the Tools tooltip on focus and dismisses it when the menu opens", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <MemoryRouter>
          <SidebarToolMenu compact />
        </MemoryRouter>
      )
    );
    const button = host.querySelector<HTMLButtonElement>('button[aria-label="Tools"]');
    await act(() => button?.focus());
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe("Tools");
    await act(() => button?.click());
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    expect(document.querySelector('nav[aria-label="Tools"]')?.textContent).toContain("Notepad");
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
