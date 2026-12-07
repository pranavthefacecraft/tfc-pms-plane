import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { SidebarProjectsList } from "./projects-list";

const mocks = vi.hoisted(() => ({ limited: true, pathname: "/team/projects/one/overview" }));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: "team" }),
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/store/use-command-palette", () => ({
  useCommandPalette: () => ({
    toggleCreateProjectModal: vi.fn(),
    getIsProjectListOpen: () => false,
    toggleProjectListOpen: vi.fn(),
  }),
}));
vi.mock("@/hooks/store/user", () => ({
  useUserPermissions: () => ({ allowPermissions: () => true }),
}));
vi.mock("@/hooks/store/use-app-theme", () => ({
  useAppTheme: () => ({ isExtendedProjectSidebarOpened: false, toggleExtendedProjectSidebar: vi.fn() }),
}));
vi.mock("@/hooks/use-navigation-preferences", () => ({
  useProjectNavigationPreferences: () => ({
    preferences: { showLimitedProjects: mocks.limited, limitedProjectsCount: 1 },
  }),
}));
vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({
    joinedProjectIds: ["one", "two"],
    getPartialProjectById: (id: string) => ({ id, name: `Project ${id}`, logo_props: {} }),
  }),
}));
vi.mock("@/components/project/create-project-modal", () => ({ CreateProjectModal: () => null }));
vi.mock("@/components/project/leave-project-modal", () => ({ LeaveProjectModal: () => null }));
vi.mock("@/components/project/publish-project/modal", () => ({ PublishProjectModal: () => null }));
vi.mock("@/hooks/use-platform-os", () => ({ usePlatformOS: () => ({ isMobile: false }) }));
vi.mock("@/components/issues/issue-layouts/utils", () => ({
  HIGHLIGHT_CLASS: "highlight",
  highlightIssueOnDrop: vi.fn(),
}));
vi.mock("./project-navigation", () => ({ ProjectNavigation: () => null }));
vi.mock("./projects-list-item", () => ({ SidebarProjectsListItem: () => <div data-project-row /> }));
vi.mock("@makeplane/propel/components/collapsible", () => ({
  Collapsible: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));

it.each([true, false])("keeps project icon links, current selection and project limit (limited: %s)", (limited) => {
  mocks.limited = limited;
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <SidebarProjectsList compact />
    </MemoryRouter>
  );
  const allProjects = host.querySelector('a[aria-label="projects"]');
  expect(allProjects?.parentElement?.classList.contains("gap-3")).toBe(true);
  const project = host.querySelector('a[aria-label="Project one"]');
  expect(allProjects?.getAttribute("href")).toBe("/team/projects/");
  expect(allProjects?.querySelector("svg")).not.toBeNull();
  expect(project?.getAttribute("href")).toBe("/team/projects/one/board/");
  expect(project?.hasAttribute("title")).toBe(false);
  expect(project?.textContent).toBe("");
  expect(project?.querySelector('svg[viewBox="0 0 20 20"]')).not.toBeNull();
  expect(project?.firstElementChild?.classList.contains("bg-[#EAF2FF]")).toBe(true);
  expect(host.querySelectorAll('svg[viewBox="0 0 20 20"]')).toHaveLength(limited ? 1 : 2);
});

it.each(["projects", "Project one"])("shows the %s tooltip on hover and keyboard focus", async (label) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.limited = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <MemoryRouter>
          <SidebarProjectsList compact />
        </MemoryRouter>
      )
    );
    const link = host.querySelector<HTMLAnchorElement>(`a[aria-label="${label}"]`);
    expect(link).not.toBeNull();
    await act(() => {
      link?.dispatchEvent(new MouseEvent("mouseenter"));
      link?.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 750));
    });
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(label);
    await act(() => link?.dispatchEvent(new MouseEvent("mouseleave")));
    await act(() => link?.focus());
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(label);
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it("matches expanded project and creation row gaps to the main menu", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <SidebarProjectsList />
    </MemoryRouter>
  );
  const list = host.querySelector("[data-project-row]")?.parentElement;
  expect(list?.classList.contains("gap-3")).toBe(true);
  expect(list?.classList.contains("pt-3")).toBe(true);
  expect(list?.textContent).toContain("Create a project");
});

it("opens Board from an expanded sidebar project row", async () => {
  const { SidebarProjectsListItem } =
    await vi.importActual<typeof import("./projects-list-item")>("./projects-list-item");
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <SidebarProjectsListItem
        projectId="one"
        projectListType="JOINED"
        isLastChild
        disableDrag
        handleCopyText={vi.fn()}
      />
    </MemoryRouter>
  );
  const link = host.querySelector('a[href="/team/projects/one/board"]');
  expect(link?.textContent).toContain("Project one");
  const compact = document.createElement("div");
  compact.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <SidebarProjectsList compact />
    </MemoryRouter>
  );
  const compactIcon = compact.querySelector('a[aria-label="Project one"] svg');
  const expandedIcon = link?.querySelector('svg[viewBox="0 0 20 20"]');
  expect(compactIcon?.outerHTML).toBe(expandedIcon?.outerHTML);
  expect(compactIcon).not.toBeNull();
});
