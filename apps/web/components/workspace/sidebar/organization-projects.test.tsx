import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { IWorkspace, TProject } from "@plane/types";
import { ProjectsLink } from "./organization-projects";
import { AllOrganizationProjects } from "@/components/projects/all-organization-projects";
import { OrganizationProjectCreation } from "@/components/projects/organization-project-creation";
import LegacyProjectsPage from "@/app/(all)/[workspaceSlug]/(projects)/projects/(list)/page";

const mocks = vi.hoisted(() => ({
  workspaces: {} as Record<string, IWorkspace>,
  projects: {} as Record<string, TProject>,
  fetch: vi.fn(),
  fetchDetails: vi.fn(),
  replace: vi.fn(),
  copyUrl: vi.fn(),
  toast: vi.fn(),
  pathname: "/team/projects/one/board",
  slug: "team",
  search: "",
}));
vi.mock("@plane/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@plane/utils")>()),
  copyUrlToClipboard: mocks.copyUrl,
}));
vi.mock("@plane/blocks/toast", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@plane/blocks/toast")>()),
  setToast: mocks.toast,
}));
vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => ({
    workspaces: mocks.workspaces,
    currentWorkspace: Object.values(mocks.workspaces).find((workspace) => workspace.slug === mocks.slug),
  }),
}));
vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({
    projectMap: mocks.projects,
    fetchPartialProjects: mocks.fetch,
    fetchProjects: mocks.fetchDetails,
  }),
}));
vi.mock("@/hooks/store/user", () => ({ useUser: () => ({ data: { id: "me" } }) }));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({ getUserDetails: (id: string) => ({ id, display_name: `${id} person` }) }),
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: mocks.slug }),
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => ({ replace: mocks.replace }) }));
vi.mock("@/components/core/page-title", () => ({ PageHead: () => null }));
vi.mock("@/components/project/join-project-modal", () => ({
  JoinProjectModal: ({ workspaceSlug, project }: { workspaceSlug: string; project: TProject }) => (
    <div role="dialog" data-workspace={workspaceSlug}>
      Join {project.name}
    </div>
  ),
}));
vi.mock("@/components/project/archive-restore-modal", () => ({
  ArchiveRestoreProjectModal: ({ workspaceSlug, projectId }: { workspaceSlug: string; projectId: string }) => (
    <dialog open data-workspace={workspaceSlug}>
      Archive {projectId}
    </dialog>
  ),
}));
vi.mock("@/components/project/delete-project-modal", () => ({
  DeleteProjectModal: ({ workspaceSlug, project }: { workspaceSlug: string; project: TProject }) => (
    <dialog open data-workspace={workspaceSlug}>
      Delete {project.name}
    </dialog>
  ),
}));
vi.mock("@/components/projects/invite-collaborators-dialog", () => ({
  InviteCollaboratorsDialog: ({
    workspaceSlug,
    project,
    onClose,
  }: {
    workspaceSlug: string;
    project: TProject;
    onClose: () => void;
  }) => (
    <div role="dialog" data-workspace={workspaceSlug}>
      Invite {project.name}
      <button onClick={onClose}>Close invite</button>
    </div>
  ),
}));
vi.mock("@/components/project/create-project-modal", () => ({
  CreateProjectModal: ({ workspaceSlug, onClose }: { workspaceSlug: string; onClose: () => void }) => (
    <div role="dialog" data-workspace={workspaceSlug}>
      <button onClick={onClose}>Close creation</button>
    </div>
  ),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
const organization = (id: string, name: string, slug: string, isPersonal = false) =>
  ({ id, name, slug, is_personal: isPersonal, role: 20, created_at: new Date("2026-12-01") }) as IWorkspace;
const project = (id: string, name: string, workspace: string, role: 15 | null = 15) =>
  ({
    id,
    name,
    identifier: id.toUpperCase(),
    workspace,
    member_role: role,
    sort_order: 0,
    archived_at: null,
    logo_props: { in_use: "icon" },
    cycle_view: false,
    issue_views_view: false,
    module_view: false,
    page_view: false,
    inbox_view: false,
    members: [],
    target_date: null,
  }) as TProject;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  Reflect.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  vi.clearAllMocks();
  mocks.copyUrl.mockResolvedValue(undefined);
  mocks.slug = "team";
  mocks.pathname = "/team/projects/one/board";
  mocks.search = "";
  mocks.workspaces = {
    team: organization("team", "Bali Smile", "team"),
    personal: organization("personal", "Personal", "personal", true),
    guest: { ...organization("guest", "Guest Organization", "guest"), role: 5 },
  };
  mocks.projects = {
    one: {
      ...project("one", "Website Redesign", "team"),
      members: ["member"],
      target_date: "2026-11-30",
      project_lead: "me",
      updated_at: new Date("2026-12-03"),
    },
    own: { ...project("own", "My Project", "personal"), created_by: "me", updated_at: new Date("2026-12-01") },
    guest: { ...project("guest", "Guest Project", "guest"), updated_at: new Date("2026-12-02") },
    unjoined: project("unjoined", "Unjoined", "personal", null),
    archived: { ...project("archived", "Archived", "team"), archived_at: "2026-12-02" },
    unrelated: project("unrelated", "Unrelated", "not-a-member"),
  };
  mocks.fetch.mockImplementation(async (slug: string) =>
    Object.values(mocks.projects).filter((value) => value.workspace === slug)
  );
  mocks.fetchDetails.mockImplementation(async (slug: string) =>
    Object.values(mocks.projects).filter((value) => value.workspace === slug)
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  if (animationsDescriptor) Reflect.defineProperty(Element.prototype, "getAnimations", animationsDescriptor);
  else Reflect.deleteProperty(Element.prototype, "getAnimations");
});
async function render(content = <ProjectsLink />) {
  await act(async () =>
    root.render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false, dedupingInterval: 0 }}>
        <MemoryRouter>{content}</MemoryRouter>
      </SWRConfig>
    )
  );
}

it("shows one Projects link instead of organisation and project links", async () => {
  await render(<ProjectsLink />);
  expect(host.querySelector('a[aria-label="Projects"]')?.getAttribute("href")).toBe("/team/all-projects/");
  expect(host.textContent).toBe("Projects");
  expect(host.textContent).not.toMatch(/Personal|Bali Smile|Website Redesign/);
});

it("keeps the Projects destination accessible in compact mode", async () => {
  await render(<ProjectsLink compact />);
  expect(host.querySelector('a[aria-label="Projects"]')?.getAttribute("href")).toBe("/team/all-projects/");
  expect(host.querySelector("svg")).not.toBeNull();
});

it("opens project creation in the destination organization and removes its query on close", async () => {
  mocks.slug = "personal";
  mocks.pathname = "/personal/all-projects";
  mocks.search = "createProject=true";
  await render(<OrganizationProjectCreation />);
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-workspace")).toBe("personal");
  await act(() => host.querySelector<HTMLButtonElement>('[role="dialog"] button')!.click());
  expect(mocks.replace).toHaveBeenCalledWith("/personal/all-projects");
});

it("redirects old project list URLs to All Projects and retains query parameters", async () => {
  function Destination() {
    const { pathname, search } = useLocation();
    return <span>{pathname + search}</span>;
  }
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/personal/projects/?createProject=true&source=profile"]}>
        <Routes>
          <Route path="/:workspaceSlug/projects" element={<LegacyProjectsPage />} />
          <Route path="/:workspaceSlug/all-projects" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    )
  );
  expect(host.textContent).toBe("/personal/all-projects/?createProject=true&source=profile");
});

it("shows projects from every organization in All Projects, retaining isolation and search", async () => {
  await render(<AllOrganizationProjects />);
  expect(host.querySelector("h1")?.textContent).toBe("Projects");
  expect(host.textContent).toContain("Website Redesign");
  expect(host.textContent).toContain("My Project");
  expect(host.textContent).toContain("Guest Project");
  expect(host.textContent).toContain("Unjoined");
  expect(host.textContent).not.toMatch(/Archived|Unrelated/);
  expect(host.querySelector('a[href="/personal/projects/own/board/"]')).not.toBeNull();
  expect(host.querySelector('a[href="/personal/projects/own/board/"]')?.children).toHaveLength(1);
  expect(host.querySelector('a[href="/team/all-projects/?createProject=true"]')).not.toBeNull();
  expect(host.querySelector('a[aria-label="Add collaborators to My Project"]')?.getAttribute("href")).toBe(
    "/personal/all-projects/?inviteProject=own"
  );
  expect(host.querySelector('a[aria-label="Add collaborators to Unjoined"]')).toBeNull();
  expect(host.querySelector('a[aria-label="Add collaborators to Guest Project"]')).toBeNull();
  expect(host.textContent).toContain("Nov 30, 2026");
  const avatar = host.querySelector('[title="member person"]')!;
  const add = host.querySelector('[aria-label="Add collaborators to Website Redesign"]')!;
  expect(avatar.classList.contains("size-6")).toBe(true);
  expect(avatar.classList.contains("border-2")).toBe(false);
  expect(add.classList.contains("size-6")).toBe(true);
  expect([...host.querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual([
    "Name",
    "Organisation",
    "Collaborators",
    "Due date",
    "Actions",
  ]);
  expect(host.querySelector('[aria-label="Search projects"]')).toBeNull();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Open search"]')!.click());
  const input = host.querySelector<HTMLInputElement>('[aria-label="Search projects"]')!;
  expect(document.activeElement).toBe(input);
  expect(input.placeholder).toBe("Search Project Name");
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Website");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(host.textContent).toContain("Website Redesign");
  expect(host.textContent).not.toContain("My Project");
  await act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(host.querySelector('[aria-label="Search projects"]')).toBeNull();
  expect(host.textContent).toContain("My Project");
  expect(host.querySelector('[aria-label="Open search"]')).not.toBeNull();
});

it("offers project actions using the project's organisation and permissions", async () => {
  await render(<AllOrganizationProjects />);
  const openActions = async (name: string) => {
    await act(async () => host.querySelector<HTMLButtonElement>(`[aria-label="Actions for ${name}"]`)!.click());
    return document.querySelector<HTMLElement>('[role="menu"]')!;
  };
  let menu = await openActions("My Project");
  expect(menu.textContent).toContain("Open Project");
  expect(menu.querySelector('a[href="/personal/projects/own/board/"]')).not.toBeNull();
  expect(menu.textContent).toContain("Share");
  expect(menu.textContent).toContain("Duplicate (unavailable)");
  expect(menu.textContent).toContain("Archive");
  const deleteItem = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (item) => item.textContent === "Delete"
  )!;
  await act(async () => deleteItem.click());
  expect(host.querySelector("dialog")?.getAttribute("data-workspace")).toBe("personal");
  expect(host.querySelector("dialog")?.textContent).toBe("Delete My Project");
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Actions for Guest Project"]')!.click());
  menu = document.querySelector<HTMLElement>('[role="menu"]')!;
  expect(menu.textContent).not.toContain("Archive");
  expect(menu.textContent).not.toContain("Delete");
});

it("opens archive confirmation in the project's organisation and offers joining unjoined projects", async () => {
  await render(<AllOrganizationProjects />);
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Actions for My Project"]')!.click());
  const archive = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (item) => item.textContent === "Archive"
  )!;
  await act(async () => archive.click());
  expect(host.querySelector("dialog")?.getAttribute("data-workspace")).toBe("personal");
  expect(host.querySelector("dialog")?.textContent).toBe("Archive own");
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Actions for Unjoined"]')!.click());
  const menu = document.querySelector<HTMLElement>('[role="menu"]')!;
  expect(menu.textContent).toContain("Join project");
  expect(menu.textContent).not.toContain("Archive");
  expect(menu.textContent).not.toContain("Delete");
  const join = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (item) => item.textContent === "Join project"
  )!;
  await act(async () => join.click());
  expect(
    [...host.querySelectorAll('[role="dialog"]')].some((item) => item.textContent?.includes("Join Unjoined"))
  ).toBe(true);
});

it("shares the correct organisation's project link and reports clipboard failures", async () => {
  await render(<AllOrganizationProjects />);
  const share = async () => {
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Actions for My Project"]')!.click());
    const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (node) => node.textContent === "Share"
    )!;
    await act(async () => item.click());
  };
  await share();
  expect(mocks.copyUrl).toHaveBeenCalledWith("/personal/projects/own/board");
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "success" }));
  mocks.copyUrl.mockRejectedValueOnce(new Error("Clipboard unavailable"));
  await share();
  expect(mocks.toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: "error" }));
});

it("opens the join dialog for unjoined projects in their own organisation", async () => {
  await render(<AllOrganizationProjects />);
  const join = [...host.querySelectorAll<HTMLButtonElement>("tbody button")].find((item) =>
    item.textContent?.includes("Unjoined")
  );
  await act(async () => join!.click());
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-workspace")).toBe("personal");
  expect(host.querySelector('[role="dialog"]')?.textContent).toContain("Join Unjoined");
});

it("does not open an invite in a different organisation or without permission", async () => {
  mocks.search = "inviteProject=own";
  await render(<AllOrganizationProjects />);
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  mocks.slug = "guest";
  mocks.search = "inviteProject=guest";
  await render(<AllOrganizationProjects />);
  expect(host.querySelector('[role="dialog"]')).toBeNull();
});

it("opens the collaborator dialog in the destination organisation and preserves other query parameters", async () => {
  mocks.slug = "personal";
  mocks.pathname = "/personal/all-projects";
  mocks.search = "inviteProject=own&source=profile";
  await render(<AllOrganizationProjects />);
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-workspace")).toBe("personal");
  expect(host.querySelector('[role="dialog"]')?.textContent).toContain("Invite My Project");
  await act(async () => host.querySelector<HTMLButtonElement>('[role="dialog"] button')!.click());
  expect(mocks.replace).toHaveBeenCalledWith("/personal/all-projects?source=profile");
});

it("shows a retry action when an organisation's projects fail to load", async () => {
  mocks.fetchDetails.mockImplementation(async (slug: string) => {
    if (slug === "team") throw new Error("Offline");
    return Object.values(mocks.projects).filter((value) => value.workspace === slug);
  });
  await render(<AllOrganizationProjects />);
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not load projects for Bali Smile");
  expect(host.querySelector('[role="alert"] button')?.textContent).toBe("Retry");
  expect(host.textContent).toContain("My Project");
  expect(host.textContent).not.toContain("Website Redesign");
  mocks.fetchDetails.mockImplementation(async (slug: string) =>
    Object.values(mocks.projects).filter((value) => value.workspace === slug)
  );
  await act(async () => host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click());
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(host.textContent).toContain("Website Redesign");
});

it("applies and resets organisation and access filters without applying drafts early", async () => {
  await render(<AllOrganizationProjects />);
  const clickButton = async (container: ParentNode, text: string) => {
    const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find((item) =>
      item.textContent?.trim().startsWith(text)
    );
    expect(button).toBeDefined();
    await act(async () => button!.click());
  };
  await clickButton(host, "Filter");
  let popup = document.querySelector<HTMLElement>('[aria-label="Filter Projects"]')!;
  const personal = [...popup.querySelectorAll("label")].find((label) => label.textContent?.trim() === "Personal")!;
  const owned = [...popup.querySelectorAll("label")].find((label) => label.textContent?.trim() === "Projects I Own")!;
  await act(async () => personal.querySelector("input")!.click());
  await act(async () => owned.querySelector("input")!.click());
  expect(host.textContent).toContain("Website Redesign");
  await clickButton(popup, "Apply");
  expect(host.textContent).toContain("My Project");
  expect(host.textContent).not.toContain("Website Redesign");
  expect(host.textContent).not.toContain("Guest Project");
  await clickButton(host, "Filter");
  popup = document.querySelector<HTMLElement>('[aria-label="Filter Projects"]')!;
  await clickButton(popup, "Reset");
  expect(host.textContent).not.toContain("Website Redesign");
  await clickButton(popup, "Apply");
  expect(host.textContent).toContain("Website Redesign");
  expect(host.textContent).toContain("Unjoined");
  await clickButton(host, "Filter");
  popup = document.querySelector<HTMLElement>('[aria-label="Filter Projects"]')!;
  const joined = [...popup.querySelectorAll("label")].find(
    (label) => label.textContent?.trim() === "Projects I Joined"
  )!;
  await act(async () => joined.querySelector("input")!.click());
  await clickButton(popup, "Apply");
  expect(host.textContent).toContain("Website Redesign");
  expect(host.textContent).not.toContain("Unjoined");
});

it("sorts projects across organisations by name and last updated", async () => {
  await render(<AllOrganizationProjects />);
  const names = () =>
    [...host.querySelectorAll("tbody tr td:first-child :is(a, button) > span:last-child > span:first-child")].map(
      (item) => item.textContent
    );
  const choose = async (label: string) => {
    const trigger = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      (button) => button.textContent === "Sort"
    );
    await act(async () => trigger!.click());
    const option = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.textContent?.trim() === label
    );
    expect(option).toBeDefined();
    await act(async () => option!.click());
  };
  await choose("Name (A–Z)");
  expect(names()).toEqual(["Guest Project", "My Project", "Unjoined", "Website Redesign"]);
  await choose("Name (Z–A)");
  expect(names()).toEqual(["Website Redesign", "Unjoined", "My Project", "Guest Project"]);
  await choose("Last Updated (Newest)");
  expect(names()).toEqual(["Website Redesign", "Guest Project", "My Project", "Unjoined"]);
  await choose("Last Updated (Oldest)");
  expect(names()).toEqual(["My Project", "Guest Project", "Website Redesign", "Unjoined"]);
});
