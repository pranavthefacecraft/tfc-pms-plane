import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { IWorkspace } from "@plane/types";
import type { TMyTaskListItem } from "@/services/workspace-my-tasks.service";
import { MyProfilePage } from "./my-profile-page";
import { FrequentCollaborators } from "./frequent-collaborators";

const state = vi.hoisted(() => ({
  assigned: vi.fn(),
  personal: vi.fn(),
  recent: vi.fn(),
  members: vi.fn(),
  teams: vi.fn(),
  update: vi.fn(),
  patch: vi.fn(),
  toast: vi.fn(),
  workspaceInfo: vi.fn(),
  permissions: vi.fn(),
  setPeek: vi.fn(),
  closePeek: () => {},
  workspaces: {} as Record<string, IWorkspace>,
}));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({
    data: { id: "me", first_name: "Maya", last_name: "Patel", email: "maya@example.com", user_timezone: "UTC" },
  }),
  useUserProfile: () => ({ data: { role: "Operations Manager" } }),
  useUserPermissions: () => ({
    fetchUserWorkspaceInfo: state.workspaceInfo,
    fetchUserProjectPermissions: state.permissions,
  }),
}));
vi.mock("@/hooks/store/use-issue-detail", async () => {
  const { useState } = await import("react");
  return {
    useIssueDetail: () => {
      const [peekIssue, setPeekIssue] = useState<{ workspaceSlug: string } | undefined>();
      state.closePeek = () => setPeekIssue(undefined);
      return {
        peekIssue,
        setPeekIssue: (value: { workspaceSlug: string } | undefined) => {
          state.setPeek(value);
          setPeekIssue(value);
        },
      };
    },
  };
});
vi.mock("@/components/issues/peek-overview/peek-overviews", () => ({
  HomePeekOverviewsRoot: () => <button onClick={() => state.closePeek()}>Close project drawer</button>,
}));
vi.mock("@/components/profile/personal-task-dialog", () => ({
  PersonalTaskDialog: ({
    workspaceSlug,
    task,
    presentation,
    onSaved,
    onClose,
  }: {
    workspaceSlug: string;
    task: { id: string };
    presentation: string;
    onSaved: () => void;
    onClose: () => void;
  }) => (
    <div role="dialog" data-workspace={workspaceSlug} data-task={task.id} data-presentation={presentation}>
      <button onClick={onSaved}>Save personal task</button>
      <button onClick={onClose}>Close personal drawer</button>
    </div>
  ),
}));
vi.mock("@/hooks/store/use-workspace", () => ({ useWorkspace: () => ({ workspaces: state.workspaces }) }));
vi.mock("@/hooks/use-current-time", () => ({
  useCurrentTime: () => ({ currentTime: new Date("2026-12-09T12:00:00Z") }),
}));
vi.mock("@/services/workspace-my-tasks.service", () => ({
  MyTasksService: class {
    all = state.assigned;
  },
}));
vi.mock("@/services/workspace.service", () => ({
  WorkspaceService: class {
    fetchWorkspaceRecents = state.recent;
    fetchWorkspaceMembers = state.members;
    fetchMyTeams = state.teams;
  },
}));
vi.mock("@/services/issue/issue.service", () => ({
  IssueService: class {
    patchIssue = state.patch;
  },
}));
vi.mock("@/services/personal-task.service", () => ({
  personalTaskService: { list: state.personal, update: state.update },
  personalTaskError: () => "Please try again.",
}));
vi.mock("@plane/blocks/toast", () => ({ setToast: state.toast }));
vi.mock("@/components/core/page-title", () => ({ PageHead: () => null }));

const organization = (id: string, name: string, role: number, personal = false) =>
  ({
    id,
    name,
    slug: id,
    role,
    is_personal: personal,
    owner: { id: "me" },
    created_at: new Date("2026-12-01"),
  }) as IWorkspace;
const task: TMyTaskListItem = {
  id: "review",
  name: "Review project milestones",
  project_id: "website",
  project_identifier: "WEB",
  project_name: "Website Redesign",
  sequence_id: 1,
  priority: "none",
  target_date: "2026-12-09",
  completed_at: null,
  state_id: "todo",
  state_group: "unstarted",
  state_name: "To Do",
  state_color: "#135DDD",
  completed_state_id: "done",
  default_state_id: "todo",
  assignee_ids: ["me"],
  section_id: null,
  section_name: null,
  start_date: null,
  updated_at: "2026-12-08T12:00:00Z",
};
const personal = {
  id: "private",
  name: "Review personal plan",
  target_date: null,
  completed_at: null,
  updated_at: "2026-12-08T12:00:00Z",
};
const visit = (id: string, name: string, visitedAt: string) => ({
  id,
  entity_name: "project",
  entity_identifier: id,
  visited_at: visitedAt,
  entity_data: { id, name },
});
const member = (id: string, display_name: string) => ({
  member: { id, display_name, first_name: display_name, last_name: "", avatar_url: "", is_bot: false },
});
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.workspaces = {
    team: organization("team", "Bali Smile", 20),
    personal: organization("personal", "Personal", 20, true),
    guest: organization("guest", "Guest Organization", 5),
  };
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "team"
      ? [task, { ...task, id: "done-task", name: "Confirm project scope", state_group: "completed" }]
      : slug === "guest"
        ? [{ ...task, id: "guest-task", name: "Guest task" }]
        : []
  );
  state.personal.mockImplementation(async (slug: string) => (slug === "personal" ? [personal] : []));
  state.recent.mockImplementation(async (slug: string) =>
    slug === "team"
      ? [visit("website", "Website Redesign", "2026-12-09T10:00:00Z")]
      : slug === "personal"
        ? [visit("own-project", "TFC PMS", "2026-12-08T10:00:00Z")]
        : []
  );
  state.update.mockResolvedValue({});
  state.patch.mockResolvedValue({});
  state.workspaceInfo.mockResolvedValue({});
  state.permissions.mockResolvedValue({});
  state.members.mockResolvedValue([]);
  state.teams.mockImplementation(async (slug: string) =>
    slug === "team" ? [{ id: "operations", name: "Operations" }] : []
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
async function render(section: "profile" | "collaborators" = "profile") {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false, dedupingInterval: 0 }}>
          {section === "profile" ? (
            <MyProfilePage workspaceSlug="team" />
          ) : (
            <FrequentCollaborators organizations={Object.values(state.workspaces)} userId="me" />
          )}
        </SWRConfig>
      </MemoryRouter>
    )
  );
}
async function click(label: string) {
  const button = [...host.querySelectorAll("button")].find(
    (element) => element.textContent === label || element.getAttribute("aria-label") === label
  );
  expect(button).toBeDefined();
  await act(() => button!.click());
}

it("renders real profile data, memberships, tasks and recent project links in the supplied card layout", async () => {
  await render();
  expect(host.querySelector("h1")?.textContent).toBe("Maya Patel");
  expect(host.querySelector('main[aria-label="My Profile"] > div')?.className).toBe("w-full");
  expect(host.textContent).toContain("Operations Manager");
  expect(host.textContent).toContain("maya@example.com");
  expect(host.querySelector('a[href="/settings/profile/general/"]')?.textContent).toContain("Edit Profile");
  expect(host.querySelector('a[href="/team/"]')?.textContent).toContain("Back");
  const tasks = host.querySelector('section[aria-labelledby="profile-tasks-title"]')!;
  expect(tasks.querySelectorAll("li")).toHaveLength(4);
  expect(tasks.textContent).toContain("Review personal plan");
  expect(tasks.textContent).toContain("Today");
  expect([...tasks.querySelectorAll("button")].some((button) => button.textContent === task.name)).toBe(true);
  const memberships = host.querySelector('section[aria-labelledby="profile-organizations-title"]')!;
  expect(memberships.textContent).toContain("Bali Smile");
  expect(memberships.textContent).toContain("Owner");
  expect(memberships.textContent).toContain("Private");
  const recent = host.querySelector('section[aria-labelledby="profile-projects-title"]')!;
  expect(recent.querySelector('a[href="/personal/projects/own-project/board/"]')).not.toBeNull();
  expect(recent.querySelector("li")?.textContent).toContain("Website Redesign");
  expect(host.textContent).toContain("Operations");
  expect(state.personal).not.toHaveBeenCalledWith("guest");
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Complete Guest task"]')?.disabled).toBe(true);
});

it("shows only Organisations and real Teams in the sidebar with design-matched markers", async () => {
  await render();
  const sidebar = host.querySelector('aside[aria-label="Profile memberships"]')!;
  expect(Array.from(sidebar.querySelectorAll("h2"), (heading) => heading.textContent)).toEqual([
    "Organisations",
    "Teams",
  ]);
  expect(sidebar.textContent).not.toContain("Frequent collaborators");
  const organizations = sidebar.querySelector('section[aria-labelledby="profile-organizations-title"]')!;
  for (const [slug, name, role, color] of [
    ["team", "Bali Smile", "Owner", "#9855FF"],
    ["personal", "Personal", "Private", "#A4420C"],
  ]) {
    const link = organizations.querySelector(`a[href="/${slug}/projects/"]`)!;
    expect(link.children[0].textContent).toBe(name);
    expect(link.children[1].textContent).toBe(role);
    expect(link.querySelector('[aria-hidden="true"]')?.classList.contains(`bg-[${color}]`)).toBe(true);
    expect(link.querySelector("svg")).toBeNull();
  }
  const teams = sidebar.querySelector('section[aria-labelledby="profile-teams-title"]')!;
  const row = teams.querySelector("li")!;
  expect(row.lastElementChild?.children[0].textContent).toBe("Operations");
  expect(row.lastElementChild?.children[1].textContent).toBe("Bali Smile");
  expect(row.firstElementChild?.classList.contains("bg-[#E4EDFF]")).toBe(true);
  expect(row.lastElementChild?.querySelector('[aria-hidden="true"]')?.classList.contains("bg-[#9855FF]")).toBe(true);
  expect(state.teams).toHaveBeenCalledWith("team");
  expect(state.teams).not.toHaveBeenCalledWith("personal");
  expect(state.members).not.toHaveBeenCalled();
});

it("reports team membership loading failures and retries only the Teams section", async () => {
  state.teams.mockRejectedValueOnce(new Error("Offline"));
  await render();
  const teams = host.querySelector('section[aria-labelledby="profile-teams-title"]')!;
  expect(teams.querySelector('[role="alert"]')).not.toBeNull();
  expect(teams.textContent).not.toContain("You're not in any teams yet.");
  const taskCalls = state.assigned.mock.calls.length;
  const projectCalls = state.recent.mock.calls.length;
  await act(() => teams.querySelector<HTMLButtonElement>('[role="alert"] button')!.click());
  expect(teams.textContent).toContain("Operations");
  expect(state.assigned).toHaveBeenCalledTimes(taskCalls);
  expect(state.recent).toHaveBeenCalledTimes(projectCalls);
});

it("does not fabricate team memberships when the user belongs to no teams", async () => {
  state.teams.mockResolvedValue([]);
  await render();
  const teams = host.querySelector('section[aria-labelledby="profile-teams-title"]')!;
  expect(teams.textContent).toContain("You're not in any teams yet.");
  expect(teams.querySelector("li")).toBeNull();
});

it("opens project tasks in their source organisation and refreshes the profile when the drawer closes", async () => {
  await render();
  await click("Guest task");
  expect(state.workspaceInfo).toHaveBeenCalledWith("guest");
  expect(state.permissions).toHaveBeenCalledWith("guest");
  expect(state.setPeek).toHaveBeenCalledWith({ workspaceSlug: "guest", projectId: "website", issueId: "guest-task" });
  const before = state.assigned.mock.calls.length;
  await click("Close project drawer");
  expect(state.assigned.mock.calls.length).toBeGreaterThan(before);
});

it("matches the Projects card with organisation markers beneath linked project names", async () => {
  await render();
  const projects = host.querySelector('section[aria-labelledby="profile-projects-title"]')!;
  expect(projects.querySelector("h2")?.textContent).toBe("Projects");
  const rows = [
    { href: "/team/projects/website/board/", name: "Website Redesign", organization: "Bali Smile", color: "#9855FF" },
    { href: "/personal/projects/own-project/board/", name: "TFC PMS", organization: "Personal", color: "#A4420C" },
  ];
  for (const row of rows) {
    const link = projects.querySelector(`a[href="${row.href}"]`)!;
    const labels = link.firstElementChild!;
    expect(labels.children[0].textContent).toBe(row.name);
    expect(labels.children[0].querySelector("svg")).toBeNull();
    expect(labels.children[1].textContent).toBe(row.organization);
    const marker = labels.children[1].querySelector('[aria-hidden="true"]')!;
    expect(marker.classList.contains(`bg-[${row.color}]`)).toBe(true);
    expect(marker.classList.contains("rounded-full")).toBe(false);
    expect(link.querySelectorAll("svg")).toHaveLength(1);
    expect(link.lastElementChild?.tagName.toLowerCase()).toBe("svg");
  }
});

it("places square organisation markers below project names in profile task rows", async () => {
  await render();
  const tasks = host.querySelector('section[aria-labelledby="profile-tasks-title"]')!;
  const row = (name: string) =>
    [...tasks.querySelectorAll("li")].find((item) =>
      [...item.querySelectorAll("button")].some((button) => button.textContent === name)
    )!;
  const projectLabels = row(task.name).querySelectorAll("p");
  expect(projectLabels[0].textContent).toBe("Website Redesign");
  expect(projectLabels[0].querySelector("span")).toBeNull();
  expect(projectLabels[1].textContent).toBe("Bali Smile");
  const companyMarker = projectLabels[1].querySelector('[aria-hidden="true"]')!;
  expect(companyMarker.classList.contains("bg-[#9855FF]")).toBe(true);
  expect(companyMarker.classList.contains("rounded-full")).toBe(false);
  const personalLabels = row("Review personal plan").querySelectorAll("p");
  expect(personalLabels[0].textContent).toBe("Personal task");
  expect(personalLabels[1].textContent).toBe("Personal");
  expect(personalLabels[1].querySelector('[aria-hidden="true"]')?.classList.contains("bg-[#A4420C]")).toBe(true);
});

it("opens personal tasks in a side panel and refreshes after saving", async () => {
  await render();
  await click("Review personal plan");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-workspace")).toBe("personal");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-task")).toBe("private");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-presentation")).toBe("side-panel");
  const before = state.personal.mock.calls.length;
  await click("Save personal task");
  expect(state.personal.mock.calls.length).toBeGreaterThan(before);
  await click("Close personal drawer");
  expect(host.querySelector('[role="dialog"]')).toBeNull();
});

it("reports permission-loading failures instead of opening a project drawer", async () => {
  state.permissions.mockRejectedValue(new Error("Offline"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await render();
    await click("Guest task");
    expect(state.setPeek).not.toHaveBeenCalled();
    expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error", title: "Could not open task" }));
  } finally {
    log.mockRestore();
  }
});

it("ranks shared task collaborators across organisations and offers an organisation choice for invitations", async () => {
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "team"
      ? [
          { ...task, assignee_ids: ["me", "lee", "sam"] },
          { ...task, id: "another", assignee_ids: ["me", "lee", "lee"] },
          { ...task, id: "third", assignee_ids: ["me", "lee"] },
        ]
      : slug === "guest"
        ? [{ ...task, id: "guest-task", assignee_ids: ["me", "sam"] }]
        : []
  );
  state.members.mockImplementation(async (slug: string) =>
    slug === "team" ? [member("lee", "Lee"), member("sam", "Sam")] : [member("sam", "Sam")]
  );
  await render("collaborators");
  const section = host.querySelector('section[aria-labelledby="profile-collaborators-title"]')!;
  expect(Array.from(section.querySelectorAll("li"), (item) => item.lastElementChild?.textContent)).toEqual([
    "Lee",
    "Sam",
  ]);
  expect(state.members).not.toHaveBeenCalledWith("personal");
  await click("Invite teammates");
  expect(section.textContent).toContain("Choose an organisation");
  expect(section.querySelector('a[href="/team/pms-settings/teammates/"]')).not.toBeNull();
  expect(section.querySelector('a[href="/guest/pms-settings/teammates/"]')).toBeNull();
  expect(section.querySelector('a[href="/personal/pms-settings/teammates/"]')).toBeNull();
});

it("shows collaborator loading failures and retries without pretending there are no collaborators", async () => {
  state.assigned.mockResolvedValue([{ ...task, assignee_ids: ["me", "lee"] }]);
  state.members.mockRejectedValueOnce(new Error("Offline"));
  await render("collaborators");
  const section = host.querySelector('section[aria-labelledby="profile-collaborators-title"]')!;
  expect(section.querySelector('[role="alert"]')?.textContent).toContain("Could not load collaborators");
  expect(section.textContent).not.toContain("No shared assigned tasks yet.");
  await act(() => section.querySelector<HTMLButtonElement>('[role="alert"] button')!.click());
  expect(section.textContent).toContain("No collaborators available to display.");
});

it("expands and collapses the collaborator list", async () => {
  const people = ["a", "b", "c", "d", "e"];
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "team" ? [{ ...task, assignee_ids: ["me", ...people] }] : []
  );
  state.members.mockResolvedValue(people.map((id) => member(id, `Member ${id}`)));
  await render("collaborators");
  const section = host.querySelector('section[aria-labelledby="profile-collaborators-title"]')!;
  expect(section.querySelectorAll("li")).toHaveLength(4);
  await click("Show more");
  expect(section.querySelectorAll("li")).toHaveLength(5);
  await click("Show fewer");
  expect(section.querySelectorAll("li")).toHaveLength(4);
});

it("completes and reopens tasks in their own organizations using the existing APIs", async () => {
  await render();
  await click("Complete Review personal plan");
  expect(state.update).toHaveBeenCalledWith("personal", "private", { is_completed: true });
  await click("Complete Review project milestones");
  expect(state.patch).toHaveBeenCalledWith("team", "website", "review", { state_id: "done" });
  await click("Reopen Confirm project scope");
  expect(state.patch).toHaveBeenCalledWith("team", "website", "done-task", { state_id: "todo" });
});

it("reports unavailable completion states without sending an invalid project update", async () => {
  state.assigned.mockResolvedValue([{ ...task, completed_state_id: null }]);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await render();
    await click("Complete Review project milestones");
    expect(state.patch).not.toHaveBeenCalled();
    expect(state.toast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error", message: "This project has no completed state." })
    );
  } finally {
    log.mockRestore();
  }
});

it("reports loading errors instead of empty data and retries only the failed section", async () => {
  state.assigned.mockRejectedValueOnce(new Error("Offline"));
  await render();
  const tasks = host.querySelector('section[aria-labelledby="profile-tasks-title"]')!;
  expect(tasks.querySelector('[role="alert"]')).not.toBeNull();
  expect(tasks.textContent).not.toContain("No assigned tasks yet");
  const recentCalls = state.recent.mock.calls.length;
  await act(() => tasks.querySelector<HTMLButtonElement>('[role="alert"] button')!.click());
  expect(tasks.querySelectorAll("li")).toHaveLength(4);
  expect(state.recent).toHaveBeenCalledTimes(recentCalls);
});

it("expands the six-task preview to show every task across organizations", async () => {
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "team"
      ? Array.from({ length: 8 }, (_, index) => ({ ...task, id: `task-${index}`, name: `Task ${index}` }))
      : []
  );
  await render();
  const tasks = host.querySelector('section[aria-labelledby="profile-tasks-title"]')!;
  expect(tasks.querySelectorAll("li")).toHaveLength(6);
  await click("View All Tasks");
  expect(tasks.querySelectorAll("li")).toHaveLength(9);
  await click("Show fewer tasks");
  expect(tasks.querySelectorAll("li")).toHaveLength(6);
});

it("shows honest empty states and caps recent projects at the three latest unique visits", async () => {
  state.assigned.mockResolvedValue([]);
  state.personal.mockResolvedValue([]);
  state.recent.mockImplementation(async (slug: string) =>
    slug === "team"
      ? [
          visit("newest", "Newest project", "2026-12-09T10:00:00Z"),
          visit("middle", "Middle project", "2026-12-08T10:00:00Z"),
          visit("oldest", "Oldest project", "2026-12-07T10:00:00Z"),
          visit("newest", "Stale project name", "2026-12-06T10:00:00Z"),
          visit("excluded", "Excluded project", "2026-12-05T10:00:00Z"),
        ]
      : []
  );
  await render();
  const tasks = host.querySelector('section[aria-labelledby="profile-tasks-title"]')!;
  expect(tasks.textContent).toContain("No assigned tasks yet");
  expect(tasks.querySelector("p")?.classList.contains("text-center")).toBe(true);
  expect(tasks.textContent).not.toContain("View All Tasks");
  const recent = host.querySelector('section[aria-labelledby="profile-projects-title"]')!;
  expect(recent.querySelectorAll("li")).toHaveLength(3);
  expect(recent.textContent).toContain("Newest project");
  expect(recent.textContent).not.toMatch(/Stale project name|Excluded project/);
});
