import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { IWorkspace, TProject } from "@plane/types";
import { OrganizationProjects } from "./organization-projects";
import { AllOrganizationProjects } from "@/components/projects/all-organization-projects";
import { OrganizationProjectCreation } from "@/components/projects/organization-project-creation";

const mocks = vi.hoisted(() => ({
  workspaces: {} as Record<string, IWorkspace>,
  projects: {} as Record<string, TProject>,
  fetch: vi.fn(),
  ensurePersonal: vi.fn(),
  replace: vi.fn(),
  pathname: "/team/projects/one/board",
  slug: "team",
  search: "",
}));
vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => ({
    workspaces: mocks.workspaces,
    currentWorkspace: Object.values(mocks.workspaces).find((workspace) => workspace.slug === mocks.slug),
    ensurePersonalWorkspace: mocks.ensurePersonal,
  }),
}));
vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({ projectMap: mocks.projects, fetchPartialProjects: mocks.fetch }),
}));
vi.mock("@/hooks/store/user", () => ({ useUser: () => ({ data: { id: "me" } }) }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: mocks.slug }),
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => ({ replace: mocks.replace }) }));
vi.mock("@/components/core/page-title", () => ({ PageHead: () => null }));
vi.mock("@/components/project/create-project-modal", () => ({
  CreateProjectModal: ({ workspaceSlug, onClose }: { workspaceSlug: string; onClose: () => void }) => (
    <div role="dialog" data-workspace={workspaceSlug}>
      <button onClick={onClose}>Close creation</button>
    </div>
  ),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const organization = (id: string, name: string, slug: string, isPersonal = false) =>
  ({ id, name, slug, is_personal: isPersonal, role: 20, created_at: new Date("2026-12-01") }) as IWorkspace;
const project = (id: string, name: string, workspace: string, role: 15 | null = 15) =>
  ({ id, name, workspace, member_role: role, sort_order: 0, archived_at: null }) as TProject;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  mocks.slug = "team";
  mocks.pathname = "/team/projects/one/board";
  mocks.search = "";
  mocks.workspaces = {
    team: organization("team", "Bali Smile", "team"),
    personal: organization("personal", "Personal", "personal", true),
    guest: { ...organization("guest", "Guest Organization", "guest"), role: 5 },
  };
  mocks.projects = {
    one: project("one", "Website Redesign", "team"),
    own: project("own", "My Project", "personal"),
    guest: project("guest", "Guest Project", "guest"),
    unjoined: project("unjoined", "Unjoined", "team", null),
    archived: { ...project("archived", "Archived", "team"), archived_at: "2026-12-02" },
    unrelated: project("unrelated", "Unrelated", "not-a-member"),
  };
  mocks.fetch.mockImplementation(async (slug: string) =>
    Object.values(mocks.projects).filter((value) => value.workspace === slug)
  );
  mocks.ensurePersonal.mockResolvedValue(mocks.workspaces.personal);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
async function render(content = <OrganizationProjects />) {
  await act(async () =>
    root.render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false, dedupingInterval: 0 }}>
        <MemoryRouter>{content}</MemoryRouter>
      </SWRConfig>
    )
  );
}

it("groups projects under their organizations with Personal first and workspace-correct links", async () => {
  await render();
  expect([...host.querySelectorAll("section")].map((section) => section.getAttribute("aria-label"))).toEqual([
    "Personal",
    "Bali Smile",
    "Guest Organization",
  ]);
  const personal = host.querySelector('section[aria-label="Personal"]')!;
  const team = host.querySelector('section[aria-label="Bali Smile"]')!;
  expect(personal.textContent).toContain("My Project");
  expect(personal.textContent).not.toContain("Website Redesign");
  expect(team.querySelector('a[href="/team/projects/one/board/"]')).not.toBeNull();
  expect(host.querySelector('a[aria-label="Create project in Personal"]')?.getAttribute("href")).toBe(
    "/personal/projects/?createProject=true"
  );
  expect(host.querySelector('a[aria-label="Create project in Guest Organization"]')).toBeNull();
  expect(host.textContent).not.toMatch(/Archived|Unrelated|Unjoined/);
  expect(mocks.ensurePersonal).toHaveBeenCalledOnce();
  expect(host.querySelector('a[aria-label="All Projects"]')?.getAttribute("href")).toBe("/team/all-projects/");
});

it("collapses organizations independently and includes a newly created organization without reloading", async () => {
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Collapse Bali Smile"]')!.click());
  expect(host.querySelector('a[href="/team/projects/one/board/"]')).toBeNull();
  expect(host.textContent).toContain("My Project");
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Expand Bali Smile"]')!.click());
  expect(host.textContent).toContain("Website Redesign");
  mocks.workspaces.new = { ...organization("new", "New Organization", "new"), created_at: new Date("2026-12-09") };
  await render();
  expect(host.querySelector('section[aria-label="New Organization"]')?.textContent).toContain("No projects yet");
});

it("shows explicit project-loading errors and a retry action", async () => {
  mocks.fetch.mockRejectedValue(new Error("Offline"));
  await render();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not load projects");
  expect(host.querySelector('[role="alert"] button')?.textContent).toBe("Retry");
});

it("opens project creation in the destination organization and removes its query on close", async () => {
  mocks.slug = "personal";
  mocks.pathname = "/personal/projects";
  mocks.search = "createProject=true";
  await render(<OrganizationProjectCreation />);
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-workspace")).toBe("personal");
  await act(() => host.querySelector<HTMLButtonElement>('[role="dialog"] button')!.click());
  expect(mocks.replace).toHaveBeenCalledWith("/personal/projects");
});

it("shows projects from every organization in All Projects, retaining isolation and search", async () => {
  await render(<AllOrganizationProjects />);
  expect(host.textContent).toContain("Website Redesign");
  expect(host.textContent).toContain("My Project");
  expect(host.textContent).toContain("Guest Project");
  expect(host.textContent).toContain("Unjoined");
  expect(host.textContent).not.toMatch(/Archived|Unrelated/);
  expect(host.querySelector('a[href="/personal/projects/own/board/"]')).not.toBeNull();
  const input = host.querySelector<HTMLInputElement>('[type="search"]')!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Website");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(host.textContent).toContain("Website Redesign");
  expect(host.textContent).not.toContain("My Project");
});

it("keeps organization and project links available when the sidebar is collapsed", async () => {
  await render(<OrganizationProjects compact />);
  expect(host.querySelector('a[aria-label="Personal"]')?.getAttribute("href")).toBe("/personal/projects/");
  expect(host.querySelector('a[aria-label="Website Redesign"]')?.getAttribute("href")).toBe(
    "/team/projects/one/board/"
  );
});
