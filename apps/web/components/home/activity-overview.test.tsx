import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SWRConfig, useSWRConfig } from "swr";
import type { TPersonalTask } from "@/services/personal-task.service";
import type { TScheduledProjectTask } from "@/services/workspace-my-tasks.service";
import { ActivityOverview } from "./activity-overview";
import {
  calendarDays,
  dateKey,
  overviewTasks,
  taskActiveToday,
  taskOnDate,
  taskCalendarDate,
  zonedDateKey,
  defaultActivityFilter,
  matchesActivityFilter,
} from "./activity-overview.helpers";

const state = vi.hoisted(() => ({
  personal: vi.fn(),
  schedule: vi.fn(),
  activity: vi.fn(),
  peek: vi.fn(),
  patch: vi.fn(),
  updateIssue: vi.fn(),
  fetchIssue: vi.fn(),
  fetchMembers: vi.fn(),
  invite: vi.fn(),
  toast: vi.fn(),
  canCreate: true,
  workspaces: {
    personal: { id: "personal-space", slug: "personal-space", name: "Personal", role: 20, is_personal: true },
    team: { id: "team", slug: "team", name: "Team Space", role: 20, is_personal: false },
    other: { id: "other", slug: "other", name: "Other Team", role: 15, is_personal: false },
  },
  currentTime: new Date("2026-10-30T12:00:00Z"),
}));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({ data: { id: "me", display_name: "Maya Patel", user_timezone: "Asia/Kolkata" } }),
  useUserPermissions: () => ({ allowPermissions: () => state.canCreate }),
}));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({
    getUserDetails: (id: string) => ({ display_name: id === "alex" ? "Alex Morgan" : "Team Member" }),
    project: { fetchProjectMembers: state.fetchMembers },
  }),
}));
vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => ({ getWorkspaceBySlug: () => ({ name: "Team Space" }), workspaces: state.workspaces }),
}));
vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({ fetchProjectDetails: vi.fn() }),
}));
vi.mock("@/hooks/use-current-time", () => ({
  useCurrentTime: () => ({ currentTime: state.currentTime }),
}));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    peekIssue: null,
    setPeekIssue: state.peek,
    fetchIssue: state.fetchIssue,
    rootIssueStore: { issues: { updateIssue: state.updateIssue } },
  }),
}));
vi.mock("@plane/blocks/toast", () => ({ setToast: state.toast }));
vi.mock("@/services/issue/issue.service", () => ({
  IssueService: class {
    patchIssue = state.patch;
  },
}));
vi.mock("@/components/profile/new-task.helpers", () => ({ inviteTaskAssignees: state.invite }));
vi.mock("@/components/profile/task-assignee-select", () => ({
  TaskAssigneePicker: ({
    value,
    onChange,
    disabled,
    placeholder,
    sendInvite,
  }: {
    value: string[];
    onChange: (ids: string[]) => void;
    disabled: boolean;
    placeholder: string;
    sendInvite: (email: string) => Promise<void>;
  }) => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button aria-label={placeholder} disabled={disabled} onClick={() => setOpen(!open)}>
          +
        </button>
        {open && (
          <div>
            <button disabled={disabled} onClick={() => onChange([...value, "third"])}>
              Add teammate
            </button>
            <button disabled={disabled} onClick={() => onChange(value.filter((id) => id !== "alex"))}>
              Remove teammate
            </button>
            <button disabled={disabled} onClick={() => void sendInvite("new@example.com")}>
              Invite teammate
            </button>
          </div>
        )}
      </>
    );
  },
}));
vi.mock("@/services/workspace-my-tasks.service", () => ({
  MyTasksService: class {
    schedule = state.schedule;
    activity = state.activity;
  },
}));
vi.mock("@/services/personal-task.service", () => ({
  personalTaskService: { list: state.personal },
  personalTasksKey: (slug: string, user: string) => ["personal-tasks", slug, user],
}));
vi.mock("@/components/profile/create-task-button", () => ({
  ProfileCreateTaskButton: ({ label, scheduleDate }: { label: string; scheduleDate?: string }) => (
    <button data-schedule-date={scheduleDate}>{label}</button>
  ),
}));
vi.mock("@/components/profile/personal-task-dialog", () => ({
  PersonalTaskDialog: ({ task, workspaceSlug }: { task: TPersonalTask; workspaceSlug: string }) => (
    <div role="dialog" data-workspace={workspaceSlug}>
      {task.name}
    </div>
  ),
}));
vi.mock("@/components/project/create-project-modal", () => ({
  CreateProjectModal: ({ onClose }: { onClose: () => void }) => (
    <dialog open>
      Create project dialog<button onClick={onClose}>Close</button>
    </dialog>
  ),
}));

const personal: TPersonalTask = {
  id: "personal",
  name: "Private task",
  description: "",
  priority: "none",
  start_date: "2026-10-29",
  target_date: "2026-10-30",
  completed_at: null,
  stage: "todo",
  created_at: "2026-10-29T12:00:00Z",
  updated_at: "2026-10-29T12:00:00Z",
};
const project: TScheduledProjectTask = {
  id: "assigned",
  name: "Assigned task",
  project_id: "project",
  project_identifier: "PMS",
  project_name: "Website Redesign",
  assignee_ids: ["me", "alex"],
  created_by: "me",
  sequence_id: 7,
  state_group: "started",
  start_date: null,
  target_date: "2026-10-30",
  completed_at: null,
  created_at: "2026-10-29T12:00:00Z",
};
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
  );
  // oxlint-disable-next-line no-extend-native -- JSDOM lacks the Web Animations API used by the menu.
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  state.canCreate = true;
  state.workspaces.other.role = 15;
  state.currentTime = new Date("2026-10-30T12:00:00Z");
  state.personal.mockResolvedValue([]);
  state.schedule.mockResolvedValue({ results: [] });
  state.activity.mockImplementation((slug: string, today: string) => state.schedule(slug, today, today));
  state.patch.mockResolvedValue({});
  state.fetchMembers.mockResolvedValue(undefined);
  state.fetchIssue.mockResolvedValue(undefined);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  // oxlint-disable-next-line no-extend-native -- Restore the original browser API descriptor after the test.
  if (animationsDescriptor) Object.defineProperty(Element.prototype, "getAnimations", animationsDescriptor);
  else Reflect.deleteProperty(Element.prototype, "getAnimations");
});
function CacheActions() {
  const { mutate } = useSWRConfig();
  return (
    <>
      <button onClick={() => void mutate(["personal-tasks", "team", "me"], [personal], { revalidate: false })}>
        Simulate task saved
      </button>
      <button onClick={() => void mutate(["personal-tasks", "team", "me"], [], { revalidate: false })}>
        Simulate task removed
      </button>
    </>
  );
}
async function render(withCacheActions = false, workspaceSlug: string | undefined = "team") {
  await act(async () => {
    root.render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false, dedupingInterval: 0 }}>
        <ActivityOverview workspaceSlug={workspaceSlug === "global" ? undefined : workspaceSlug} />
        {withCacheActions && <CacheActions />}
      </SWRConfig>
    );
  });
}
function button(label: string) {
  return Array.from(host.querySelectorAll("button")).find((item) => item.textContent?.includes(label));
}

it("reuses the overview and calendar globally, retaining each task's organisation when opened", async () => {
  state.personal.mockImplementation((slug: string) => Promise.resolve(slug === "personal-space" ? [personal] : []));
  state.schedule.mockImplementation((slug: string) =>
    Promise.resolve({ results: slug === "personal-space" ? [] : [{ ...project, name: `${slug} task` }] })
  );
  await render(false, "global");
  const table = host.querySelector('table[aria-label="Today\'s activity tasks"]')!;
  expect(table.querySelectorAll("tbody tr")).toHaveLength(3);
  expect(host.querySelectorAll('section[aria-label="Activity"]')).toHaveLength(1);
  expect(host.textContent).toContain("User's Calendar");
  expect(host.textContent).not.toContain("All Accounts Activity");
  expect(table.textContent).toContain("Team Space");
  expect(table.textContent).toContain("Other Team");
  for (const slug of ["personal-space", "team", "other"]) {
    expect(state.activity).toHaveBeenCalledWith(slug, "2026-10-30");
    expect(state.schedule).toHaveBeenCalledWith(slug, "2026-10-26", "2026-11-01");
  }
  await act(() => button("other task")?.click());
  expect(state.peek).toHaveBeenCalledWith({
    workspaceSlug: "other",
    projectId: "project",
    issueId: "assigned",
  });
  await act(() => button("Private task")?.click());
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-workspace")).toBe("personal-space");
});

it("filters the global overview by organisation without filtering the calendar", async () => {
  state.schedule.mockImplementation((slug: string) =>
    Promise.resolve({ results: slug === "personal-space" ? [] : [{ ...project, name: `${slug} task` }] })
  );
  await render(false, "global");
  await filterAction("Filter");
  const popup = document.querySelector('[aria-label="Filter Activity"]')!;
  const label = Array.from(popup.querySelectorAll("label")).find((item) => item.textContent === "Other Team")!;
  await act(() => label.querySelector<HTMLInputElement>("input")!.click());
  await filterAction("Apply");
  const table = host.querySelector('table[aria-label="Today\'s activity tasks"]')!;
  expect(table.textContent).toContain("team task");
  expect(table.textContent).not.toContain("other task");
  expect(host.querySelector('[aria-label="Friday, 30 October 2026"]')?.textContent).toContain("other task");
});

it("reports a failed organisation fetch globally and retries without claiming the overview is empty", async () => {
  state.schedule.mockImplementation((slug: string) =>
    slug === "other" ? Promise.reject(new Error("offline")) : Promise.resolve({ results: [] })
  );
  await render(false, "global");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not load your tasks");
  expect(host.textContent).not.toContain("Let's Get Started");
  state.schedule.mockResolvedValue({ results: [] });
  await act(() => button("Retry")?.click());
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(host.textContent).toContain("Let's Get Started");
});

it("renders the Figma sections and genuine empty states", async () => {
  await render();
  expect(host.textContent).not.toContain("Overview");
  expect(button("Add task")).toBeUndefined();
  expect(button("Add Schedule")?.getAttribute("data-schedule-date")).toBe("2026-10-30");
  expect(host.textContent).toContain("Today's Activity");
  expect(host.textContent).toContain("Let's Get Started");
  expect(host.textContent).toContain("No schedule yet");
  expect(state.schedule).toHaveBeenCalledWith("team", "2026-10-26", "2026-11-01");
  expect(state.schedule).toHaveBeenCalledWith("team", "2026-10-30", "2026-10-30");
});

it("shows getting-started actions whenever today's activity is empty", async () => {
  await render();
  const activity = host.querySelector('[aria-labelledby="todays-activity-title"]')!;
  expect(activity.textContent).toContain("Let's Get Started");
  expect(activity.textContent).toContain("Create your first task or project.");
  expect(button("Add Task")).toBeDefined();
  expect(button("Filter")).toBeUndefined();
  await act(() => button("Create Project")?.click());
  expect(host.querySelector("dialog")?.textContent).toContain("Create project dialog");
  await act(() => button("Close")?.click());
  expect(host.querySelector("dialog")).toBeNull();
  expect(button("Add Schedule")).toBeDefined();
});

it("shows getting-started actions even when future tasks exist", async () => {
  state.personal.mockResolvedValue([{ ...personal, start_date: null, target_date: "2026-10-31" }]);
  await render();
  expect(host.textContent).toContain("Let's Get Started");
  expect(button("Add Task")).toBeDefined();
  expect(button("Filter")).toBeUndefined();
  expect(host.querySelector('[aria-label="Saturday, 31 October 2026"]')?.textContent).toContain("Private task");
});

it("does not show getting-started actions while personal tasks are loading", async () => {
  state.personal.mockReturnValue(new Promise(() => {}));
  await render();
  expect(host.textContent).not.toContain("Let's Get Started");
});

it("does not show getting-started actions while today's project tasks are loading", async () => {
  state.activity.mockReturnValue(new Promise(() => {}));
  await render();
  expect(host.textContent).not.toContain("Let's Get Started");
});

it("disables the calendar only while there are no tasks and re-enables it after task creation", async () => {
  await render(true);
  const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
  const controls = calendar.querySelector("fieldset")!;
  expect(controls.disabled).toBe(true);
  expect(calendar.textContent).toContain(
    "Calendar is unavailable when there are no tasks today or in the displayed period."
  );
  expect(calendar.querySelector<HTMLButtonElement>('[aria-label="Next period"]')?.matches(":disabled")).toBe(true);
  expect(button("Add Schedule")?.matches(":disabled")).toBe(true);
  await act(() => button("Simulate task saved")?.click());
  expect(controls.disabled).toBe(false);
  expect(button("Add Schedule")?.matches(":disabled")).toBe(false);
  await act(() => button("Simulate task removed")?.click());
  expect(controls.disabled).toBe(true);
});

it("disables the empty calendar even when a task exists outside the displayed period", async () => {
  state.personal.mockResolvedValue([{ ...personal, start_date: null, target_date: "2026-12-30" }]);
  await render();
  const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
  expect(calendar.querySelector("fieldset")?.disabled).toBe(true);
  expect(calendar.querySelector("fieldset")?.classList.contains("opacity-30")).toBe(true);
  await act(() => calendar.querySelector<HTMLButtonElement>('[aria-label="Next period"]')?.click());
  expect(state.schedule).not.toHaveBeenCalledWith("team", "2026-11-02", "2026-11-08");
});

async function toggleFilter(label: string) {
  const checkbox = Array.from(document.querySelectorAll("label"))
    .find((item) => item.textContent?.trim() === label)
    ?.querySelector("input");
  expect(checkbox).toBeDefined();
  await act(() => checkbox?.click());
}

async function filterAction(label: string) {
  const target = Array.from(document.querySelectorAll("button")).find((item) => item.textContent?.trim() === label);
  expect(target).toBeDefined();
  await act(() => target?.click());
}

function sortOptions() {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'));
}

async function selectActivitySort(label: string, expected: string[]) {
  const option = sortOptions().find((item) => item.textContent?.trim() === label);
  expect(option).toBeDefined();
  await act(() => option?.click());
  const rows = Array.from(host.querySelectorAll<HTMLTableRowElement>("tbody tr"));
  expect(rows.map((row) => row.cells[0].textContent)).toEqual(expected);
  await filterAction("Sort");
  expect(
    sortOptions()
      .find((item) => item.textContent?.trim() === label)
      ?.getAttribute("aria-checked")
  ).toBe("true");
}

it("applies organization filters to Activity only and resets the draft without immediately changing results", async () => {
  state.personal.mockResolvedValue([personal]);
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  await filterAction("Filter");
  await toggleFilter("Team Space");
  expect(host.querySelector("table")?.textContent).toContain("Assigned task");
  await filterAction("Apply");
  expect(host.querySelector("table")?.textContent).not.toContain("Assigned task");
  expect(host.querySelector("table")?.textContent).toContain("Private task");
  expect(host.querySelector('[aria-labelledby="activity-calendar-title"]')?.textContent).toContain("Assigned task");
  await filterAction("Filter (active)");
  await filterAction("Reset");
  expect(host.querySelector("table")?.textContent).not.toContain("Assigned task");
  await filterAction("Apply");
  expect(host.querySelector("table")?.textContent).toContain("Assigned task");
});

it("uses white My Tasks-style controls, including an active filter", async () => {
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  const filter = button("Filter")!;
  const sort = button("Sort")!;
  for (const control of [filter, sort]) {
    for (const style of ["cursor-pointer", "gap-2", "border", "bg-white", "px-3", "hover:bg-layer-1-hover"]) {
      expect(control.classList.contains(style)).toBe(true);
    }
    expect(filter.classList.contains("py-1.5")).toBe(true);
    expect(filter.classList.contains("rounded")).toBe(true);
    expect(sort.classList.contains("h-9")).toBe(true);
    expect(sort.classList.contains("min-w-[92px]")).toBe(true);
  }
  await filterAction("Filter");
  await toggleFilter("Personal");
  await filterAction("Apply");
  expect(button("Filter (active)")).toBe(filter);
  expect(filter.querySelector(".sr-only")?.textContent).toBe(" (active)");
  expect(filter.classList.contains("bg-white")).toBe(true);
  expect(filter.classList.contains("hover:bg-layer-1-hover")).toBe(true);
  expect(filter.classList.contains("bg-[#EAF2FF]")).toBe(false);
  expect(filter.classList.contains("border-[#135DDD]")).toBe(true);
});

it("searches activity names without filtering the calendar and clears search with the filters", async () => {
  state.personal.mockResolvedValue([personal]);
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Open search"]')!.click());
  const search = host.querySelector<HTMLInputElement>('[aria-label="Search activity"]')!;
  const setSearch = (value: string) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, value);
    search.dispatchEvent(new Event("input", { bubbles: true }));
  };
  await act(() => setSearch("  PRIVATE  "));
  const table = host.querySelector('table[aria-label="Today\'s activity tasks"]')!;
  expect(table.textContent).toContain("Private task");
  expect(table.textContent).not.toContain("Assigned task");
  expect(host.querySelector('[aria-labelledby="activity-calendar-title"]')?.textContent).toContain("Assigned task");
  await filterAction("Filter");
  await toggleFilter("Personal");
  await filterAction("Apply");
  expect(host.textContent).toContain("No matching activity");
  await act(() => button("Clear filters")!.click());
  expect(host.querySelectorAll("tbody tr")).toHaveLength(2);
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Open search"]')!.click());
  const clearedSearch = host.querySelector<HTMLInputElement>('[aria-label="Search activity"]')!;
  expect(clearedSearch.value).toBe("");
  await act(() => clearedSearch.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(host.querySelector('[aria-label="Search activity"]')).toBeNull();
  expect(host.querySelector('[aria-label="Open search"]')).not.toBeNull();
});

it("matches the Asana-style filter groups and organization labels", async () => {
  state.personal.mockResolvedValue([personal]);
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  await filterAction("Filter");
  const popup = document.querySelector('[aria-label="Filter Activity"]');
  expect(Array.from(popup?.querySelectorAll("legend") ?? []).map((item) => item.textContent)).toEqual([
    "Sources",
    "Organisation",
    "Activity Types",
  ]);
  expect(Array.from(popup?.querySelectorAll("label") ?? []).map((item) => item.textContent)).toEqual([
    "PMS",
    "Clevdex",
    "Personal",
    "Team Space",
    "Task",
    "Meeting",
    "Appointment",
    "Other",
  ]);
  await toggleFilter("Clevdex");
  await toggleFilter("Meeting");
  await filterAction("Apply");
  expect(host.querySelectorAll("tbody tr")).toHaveLength(2);
  await filterAction("Filter (active)");
  await toggleFilter("Task");
  await filterAction("Apply");
  expect(host.textContent).toContain("No matching activity");
  expect(host.querySelector("table")).toBeNull();
  await filterAction("Clear filters");
  expect(host.querySelectorAll("tbody tr")).toHaveLength(2);
});

it("combines source, organization and type selections without leaking other results", () => {
  const tasks = overviewTasks([personal], [project]);
  expect(
    tasks
      .filter((task) => matchesActivityFilter(task, { ...defaultActivityFilter, personal: false }))
      .map((task) => task.key)
  ).toEqual(["project-assigned"]);
  expect(tasks.filter((task) => matchesActivityFilter(task, { ...defaultActivityFilter, pms: false }))).toEqual([]);
  expect(tasks.filter((task) => matchesActivityFilter(task, { ...defaultActivityFilter, task: false }))).toEqual([]);
  expect(
    tasks.filter((task) =>
      matchesActivityFilter(task, { ...defaultActivityFilter, clevdex: false, meeting: false, other: false })
    )
  ).toHaveLength(2);
});

it("discards unapplied changes when the filter is dismissed", async () => {
  state.personal.mockResolvedValue([personal]);
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  await filterAction("Filter");
  await toggleFilter("Personal");
  await act(() => {
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(host.querySelectorAll("tbody tr")).toHaveLength(2);
  await filterAction("Filter");
  const personalCheckbox = Array.from(document.querySelectorAll("label"))
    .find((item) => item.textContent?.trim() === "Personal")
    ?.querySelector("input");
  expect(personalCheckbox?.checked).toBe(true);
  await filterAction("Apply");
  expect(host.querySelectorAll("tbody tr")).toHaveLength(2);
});

it("loads private and assigned tasks and opens their existing editors", async () => {
  state.personal.mockResolvedValue([personal]);
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  expect(host.textContent).not.toContain("No Activity Yet");
  expect(host.textContent).not.toContain("No schedule yet");
  expect(host.querySelector('[aria-label="Friday, 30 October 2026"]')?.textContent).toContain("Assigned task");
  await act(() => button("Assigned task")?.click());
  expect(state.peek).toHaveBeenCalledWith({ workspaceSlug: "team", projectId: "project", issueId: "assigned" });
  await act(() => button("Private task")?.click());
  expect(host.querySelector('[role="dialog"]')?.textContent).toBe("Private task");
});

it("shows overdue and today-created personal and project tasks on today's calendar", async () => {
  state.personal.mockResolvedValue([
    { ...personal, id: "overdue", name: "Overdue personal", start_date: null, target_date: "2026-10-28" },
    {
      ...personal,
      id: "undated",
      name: "New personal",
      start_date: null,
      target_date: null,
      created_at: "2026-10-29T23:30:00Z",
    },
  ]);
  state.activity.mockResolvedValue({
    results: [
      { ...project, id: "created", name: "Created overdue", assignee_ids: [], target_date: "2026-10-28" },
      {
        ...project,
        id: "new",
        name: "Created today",
        assignee_ids: [],
        start_date: null,
        target_date: null,
        created_at: "2026-10-29T23:30:00Z",
      },
      { ...project, id: "old", name: "Old completed", state_group: "completed", completed_at: "2026-10-27T12:00:00Z" },
      { ...project, id: "future", name: "Future task", target_date: "2026-11-02" },
    ],
  });
  await render();
  const table = host.querySelector('table[aria-label="Today\'s activity tasks"]')!;
  expect(table.textContent).toContain("Overdue personal");
  expect(table.textContent).not.toContain("New personal");
  expect(table.textContent).toContain("Created overdue");
  expect(table.textContent).not.toContain("Created today");
  expect(table.textContent).not.toContain("Old completed");
  expect(table.textContent).not.toContain("Future task");
  const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
  const today = calendar.querySelector('[aria-label="Friday, 30 October 2026"]')!;
  expect(calendar.textContent).not.toContain("No schedule yet");
  await act(() => today.querySelector<HTMLButtonElement>('[aria-label^="Show 2 more tasks"]')?.click());
  expect(today.textContent).toContain("Overdue personal");
  expect(today.textContent).toContain("New personal");
  expect(today.textContent).toContain("Created overdue");
  expect(today.textContent).toContain("Created today");
  expect(today.textContent).not.toContain("Old completed");
  expect(today.textContent).not.toContain("Future task");
  expect(calendar.querySelector('[aria-label="Wednesday, 28 October 2026"]')?.textContent).not.toContain(
    "Created overdue"
  );
  await act(() => button("Created overdue")?.click());
  expect(state.peek).toHaveBeenCalledWith({ workspaceSlug: "team", projectId: "project", issueId: "created" });
});

it("lists only tasks due today or overdue and colors unfinished overdue dates red", async () => {
  state.currentTime = new Date("2026-10-29T23:30:00Z");
  state.personal.mockResolvedValue([
    { ...personal, id: "overdue", name: "Overdue personal", target_date: "2026-10-29" },
    { ...personal, id: "today", name: "Due today", target_date: "2026-10-30" },
    { ...personal, id: "future", name: "Due tomorrow", target_date: "2026-10-31" },
    { ...personal, id: "undated", name: "No due date", start_date: "2026-10-30", target_date: null },
    {
      ...personal,
      id: "completed",
      name: "Completed today",
      target_date: "2026-10-29",
      completed_at: "2026-10-29T23:45:00Z",
    },
  ]);
  state.activity.mockResolvedValue({
    results: [{ ...project, id: "overdue", name: "Overdue project", target_date: "2026-10-28" }],
  });
  await render();
  const table = host.querySelector('table[aria-label="Today\'s activity tasks"]')!;
  const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>("tbody tr"));
  const row = (name: string) => rows.find((item) => item.cells[0].textContent?.includes(name));
  expect(rows).toHaveLength(4);
  expect(row("Due tomorrow")).toBeUndefined();
  expect(row("No due date")).toBeUndefined();
  for (const name of ["Overdue personal", "Overdue project"]) {
    expect(row(name)?.querySelector("time")?.parentElement?.classList.contains("text-[#E5484D]")).toBe(true);
  }
  expect(row("Due today")?.textContent).toContain("Due today");
  expect(row("Due today")?.querySelector("time")?.parentElement?.classList.contains("text-[#E5484D]")).toBe(false);
  expect(row("Completed today")?.querySelector("time")?.parentElement?.classList.contains("text-[#E5484D]")).toBe(
    false
  );
  expect(host.querySelector('[aria-labelledby="activity-calendar-title"]')?.textContent).toContain("No due date");
});

it("shows overdue activity in an otherwise empty calendar and opens the task from today", async () => {
  state.activity.mockResolvedValue({
    results: [{ ...project, target_date: "2026-10-24", name: "Overdue project task" }],
  });
  await render();
  const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
  const today = calendar.querySelector('[aria-label="Friday, 30 October 2026"]')!;
  expect(calendar.querySelector("fieldset")?.disabled).toBe(false);
  expect(calendar.textContent).not.toContain("No schedule yet");
  expect(today.textContent).toContain("Overdue project task");
  expect(today.textContent).toContain("Due 24 Oct");
  await act(() => today.querySelector<HTMLButtonElement>('button[aria-label="Overdue project task"]')?.click());
  expect(state.peek).toHaveBeenCalledWith({ workspaceSlug: "team", projectId: "project", issueId: "assigned" });
  await act(() => calendar.querySelector<HTMLButtonElement>('[aria-label="Next period"]')?.click());
  expect(calendar.textContent).not.toContain("Overdue project task");
  await act(() => calendar.querySelector<HTMLButtonElement>('[aria-label="Previous period"]')?.click());
  expect(calendar.querySelector('[aria-label="Friday, 30 October 2026"]')?.textContent).toContain(
    "Overdue project task"
  );
});

it("deduplicates scheduled activity and shows tasks completed today in the today column", async () => {
  const completed = {
    ...project,
    id: "completed",
    name: "Completed today",
    target_date: "2026-10-25",
    state_group: "completed" as const,
    completed_at: "2026-10-30T06:00:00Z",
  };
  state.schedule.mockResolvedValue({ results: [project] });
  state.activity.mockResolvedValue({ results: [project, completed] });
  await render();
  const today = host.querySelector('[aria-label="Friday, 30 October 2026"]')!;
  expect(today.querySelectorAll('button[aria-label="Assigned task"]')).toHaveLength(1);
  expect(today.querySelectorAll('button[aria-label="Completed today"]')).toHaveLength(1);
  expect(today.querySelector('button[aria-label="Completed today"] [aria-label="Completed"]')).not.toBeNull();
});

it("reports and retries an activity error when today's calendar is displayed", async () => {
  state.activity.mockRejectedValue(new Error("Unavailable"));
  await render();
  const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
  expect(calendar.querySelector('[role="alert"]')?.textContent).toContain("Could not load your tasks");
  state.activity.mockResolvedValue({ results: [{ ...project, target_date: "2026-10-24" }] });
  await act(() => calendar.querySelector<HTMLButtonElement>('[role="alert"] button')?.click());
  expect(calendar.querySelector('[aria-label="Friday, 30 October 2026"]')?.textContent).toContain("Assigned task");
});

it("keeps an undated task created today in the calendar but not the activity list", async () => {
  state.personal.mockResolvedValue([
    { ...personal, start_date: null, target_date: null, created_at: "2026-10-29T23:30:00Z" },
  ]);
  await render();
  expect(host.querySelector("table")).toBeNull();
  expect(host.querySelector('[aria-label="Friday, 30 October 2026"]')?.textContent).toContain("Private task");
  expect(host.querySelector('[aria-label="Friday, 30 October 2026"]')?.textContent).toContain("No due date");
  await act(() => button("Private task")?.click());
  expect(host.querySelector('[role="dialog"]')?.textContent).toBe("Private task");
});

it("keeps explicitly future-dated personal tasks out of today's activity", async () => {
  state.personal.mockResolvedValue([{ ...personal, start_date: null, target_date: "2026-10-31" }]);
  await render();
  expect(host.querySelector("table")).toBeNull();
  expect(host.textContent).toContain("Let's Get Started");
  expect(host.querySelector('[aria-label="Saturday, 31 October 2026"]')?.textContent).toContain("Private task");
});

it("shows a multi-day task once on its due date instead of every day it spans", async () => {
  state.personal.mockResolvedValue([{ ...personal, start_date: "2026-10-26", target_date: "2026-10-31" }]);
  await render();
  const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
  expect(calendar.querySelector('[aria-label="Saturday, 31 October 2026"]')?.textContent).toContain("Private task");
  expect(calendar.querySelector('[aria-label="Thursday, 29 October 2026"]')?.textContent).not.toContain("Private task");
  expect(calendar.querySelector('[aria-label="Monday, 26 October 2026"]')?.textContent).not.toContain("Private task");
});

it("matches the activity table columns, project subtitles, assignee initials and date-only schedules", async () => {
  state.personal.mockResolvedValue([personal]);
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  const table = host.querySelector('table[aria-label="Today\'s activity tasks"]')!;
  expect(Array.from(table.querySelectorAll("th")).map((cell) => cell.textContent)).toEqual([
    "ACTIVITY",
    "ORGANISATION",
    "PEOPLE",
    "SOURCE",
    "DUE / TIME",
    "ACTIONS",
  ]);
  expect(table.parentElement?.classList.contains("py-4")).toBe(true);
  expect(table.parentElement?.classList.contains("sm:py-5")).toBe(true);
  for (const header of table.querySelectorAll("th")) {
    expect(header.classList.contains("pb-4")).toBe(true);
    expect(header.classList.contains("sm:pb-5")).toBe(true);
  }
  const rows = table.querySelectorAll<HTMLTableRowElement>("tbody tr");
  expect(rows).toHaveLength(2);
  expect(rows[0].textContent).toContain("Website Redesign");
  expect(rows[0].cells[1].textContent).toContain("Team Space");
  expect(rows[0].querySelector('[aria-label="Maya Patel"]')?.textContent).toBe("MP");
  expect(rows[0].querySelector('[aria-label="Alex Morgan"]')?.textContent).toBe("AM");
  expect(rows[0].textContent).toContain("PMS");
  expect(rows[0].querySelector("time")?.getAttribute("datetime")).toBe("2026-10-30");
  expect(rows[0].textContent).toContain("Due today");
  expect(rows[0].textContent).not.toContain("09:30");
  expect(rows[1].textContent).toContain("Personal task");
  expect(rows[1].cells[1].textContent).toContain("Personal");
  expect(host.querySelector('[aria-label="Friday, 30 October 2026"]')?.textContent).toContain(
    "Team Space · Assigned task"
  );
  expect(rows[1].querySelector('[aria-label^="Edit assignees"]')).toBeNull();
});

it("adds a project assignee from the Activity dropdown and refreshes the task", async () => {
  state.schedule.mockResolvedValue({ results: [project] });
  state.patch.mockImplementation(async () => {
    state.schedule.mockResolvedValue({ results: [{ ...project, assignee_ids: ["me", "alex", "third"] }] });
  });
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees for Assigned task"]')?.click());
  expect(state.peek).not.toHaveBeenCalled();
  await act(() => button("Add teammate")?.click());
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { assignee_ids: ["me", "alex", "third"] });
  expect(state.updateIssue).toHaveBeenCalledWith("assigned", { assignee_ids: ["me", "alex", "third"] });
  expect(host.querySelector('[aria-label="1 more assignees"]')).not.toBeNull();
  expect(state.toast).not.toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
});

it("reports an assignment failure and retains the original assignees", async () => {
  state.schedule.mockResolvedValue({ results: [project] });
  state.patch.mockRejectedValue(new Error("Unavailable"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees for Assigned task"]')?.click());
  await act(() => button("Add teammate")?.click());
  expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
  expect(state.updateIssue).not.toHaveBeenCalled();
  expect(host.querySelector('[aria-label="1 more assignees"]')).toBeNull();
  log.mockRestore();
});

it("removes an assignee from the Activity dropdown", async () => {
  state.schedule.mockResolvedValue({ results: [project] });
  state.patch.mockImplementation(async () => {
    state.schedule.mockResolvedValue({ results: [{ ...project, assignee_ids: ["me"] }] });
  });
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees for Assigned task"]')?.click());
  await act(() => button("Remove teammate")?.click());
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { assignee_ids: ["me"] });
  expect(host.querySelector('[aria-label="Alex Morgan"]')).toBeNull();
});

it("disables the assignee picker without project edit permission", async () => {
  state.canCreate = false;
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees for Assigned task"]')?.disabled).toBe(true);
});

it("invites a teammate from the Activity picker and refreshes the project roster", async () => {
  state.schedule.mockResolvedValue({ results: [project] });
  state.invite.mockResolvedValue({ added: ["new@example.com"], invited: [] });
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees for Assigned task"]')?.click());
  await act(() => button("Invite teammate")?.click());
  expect(state.invite).toHaveBeenCalledWith("team", "project", "assigned", ["new@example.com"]);
  expect(state.fetchMembers).toHaveBeenCalledWith("team", "project");
  expect(state.fetchIssue).toHaveBeenCalledWith("team", "project", "assigned");
  expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Teammate assigned" }));
});

it("reports a queued invitation without treating it as an immediate assignment", async () => {
  state.schedule.mockResolvedValue({ results: [project] });
  state.invite.mockResolvedValue({ added: [], invited: ["new@example.com"] });
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees for Assigned task"]')?.click());
  await act(() => button("Invite teammate")?.click());
  expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Invitation queued" }));
  expect(state.fetchMembers).not.toHaveBeenCalled();
});

it("offers the activity sort options and applies each order without including undated tasks", async () => {
  state.personal.mockResolvedValue([
    { ...personal, target_date: "2026-10-29" },
    {
      ...personal,
      id: "undated",
      name: "Undated",
      start_date: null,
      target_date: null,
      created_at: "2026-10-30T12:00:00Z",
    },
  ]);
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  await filterAction("Sort");
  expect(sortOptions().map((item) => item.textContent?.trim())).toEqual([
    "Default order",
    "Due / time (earliest first)",
    "Due / time (latest first)",
    "Activity name (A–Z)",
    "Organisation (A–Z)",
  ]);
  expect(sortOptions()[0].getAttribute("aria-checked")).toBe("true");
  const assignedFirst = ["Assigned taskTask · Website Redesign", "Private taskPersonal task"];
  const personalFirst = [assignedFirst[1], assignedFirst[0]];
  await selectActivitySort("Due / time (earliest first)", personalFirst);
  await selectActivitySort("Due / time (latest first)", assignedFirst);
  await selectActivitySort("Organisation (A–Z)", personalFirst);
  await selectActivitySort("Activity name (A–Z)", assignedFirst);
  await selectActivitySort("Default order", assignedFirst);
}, 15000);

it("keeps the activity action menu functional and opens the original task detail panel", async () => {
  state.schedule.mockResolvedValue({ results: [{ ...project, assignee_ids: ["me", "alex", "third", "fourth"] }] });
  await render();
  expect(host.querySelector('[aria-label="2 more assignees"]')?.textContent).toBe("+2");
  await act(() => {
    host.querySelector<HTMLButtonElement>('[aria-label="Actions for Assigned task"]')?.click();
  });
  const open = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find((item) =>
    item.textContent?.includes("Edit")
  );
  expect(Array.from(document.querySelectorAll('[role="menuitem"]')).map((item) => item.textContent?.trim())).toEqual([
    "Edit",
    "Share",
    "Delete",
  ]);
  expect(open).toBeDefined();
  await act(() => open?.click());
  expect(state.peek).toHaveBeenCalledWith({ workspaceSlug: "team", projectId: "project", issueId: "assigned" });
});

it("disables project deletion for a non-creator without project admin permissions", async () => {
  state.canCreate = false;
  state.schedule.mockResolvedValue({ results: [{ ...project, created_by: "someone-else" }] });
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Actions for Assigned task"]')?.click());
  const remove = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (item) => item.textContent?.trim() === "Delete"
  );
  expect(remove?.getAttribute("aria-disabled")).toBe("true");
});

it("navigates periods, resets Today and switches to a full month grid", async () => {
  state.personal.mockResolvedValue([personal]);
  await render();
  expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe("Oct 26–Nov 1, 2026");
  const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
  const period = calendar.querySelector<HTMLElement>('[aria-live="polite"]')!;
  expect(period.classList.contains("text-[#135DDD]")).toBe(true);
  expect(period.classList.contains("font-bold")).toBe(true);
  for (const arrow of calendar.querySelectorAll('[aria-label$="period"]')) {
    expect(arrow.classList.contains("text-[#135DDD]")).toBe(true);
    expect(arrow.classList.contains("hover:bg-[#EAF2FF]")).toBe(true);
  }
  expect(calendar.querySelector("[data-calendar-hover]")?.classList.contains("bg-white")).toBe(true);
  for (const date of calendar.querySelectorAll('[aria-label$="2026"] > p')) {
    expect(date.classList.contains("font-bold")).toBe(true);
    expect(date.classList.contains("text-[#135DDD]")).toBe(true);
  }
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Next period"]')?.click());
  expect(state.schedule).toHaveBeenCalledWith("team", "2026-11-02", "2026-11-08");
  expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe("Nov 2–8, 2026");
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Previous period"]')?.click());
  expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe("Oct 26–Nov 1, 2026");
  await act(() => button("Month")?.click());
  expect(host.textContent).toContain("October 2026");
  expect(state.schedule).toHaveBeenCalledWith("team", "2026-09-28", "2026-11-01");
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Next period"]')?.click());
  expect(host.textContent).toContain("November 2026");
  await act(() =>
    Array.from(host.querySelectorAll("button"))
      .find((item) => item.textContent === "Today")
      ?.click()
  );
  expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe("30 October 2026");
  expect(host.querySelector('[aria-pressed="true"]')?.textContent).toBe("Day");
  const selection = calendar.querySelector<HTMLElement>('[aria-label="Calendar view"] > span')!;
  expect(selection.classList.contains("bg-white")).toBe(true);
  expect(selection.style.transform).toBe("translateX(0%)");
});

it.each([
  ["Day", "2026-10-15", "2026-10-15"],
  ["Week", "2026-10-12", "2026-10-18"],
  ["Month", "2026-09-28", "2026-11-01"],
])("jumps to a selected date while retaining %s view", async (view, start, end) => {
  state.personal.mockResolvedValue([personal]);
  await render();
  await act(() => button(view)?.click());
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Choose calendar date"]')?.click());
  const popup = document.querySelector('[role="dialog"][aria-label="Choose calendar date"]')!;
  expect(popup).not.toBeNull();
  const date = popup.querySelector<HTMLButtonElement>('[data-day="2026-10-15"] button')!;
  expect(date).not.toBeNull();
  await act(() => date.click());
  expect(host.querySelector('[aria-label="Choose calendar date"]')?.getAttribute("aria-expanded")).toBe("false");
  expect(host.querySelector('[aria-pressed="true"]')?.textContent).toBe(view);
  expect(state.schedule).toHaveBeenCalledWith("team", start, end);
});

it("slides the hover highlight without changing the selected calendar view", async () => {
  state.personal.mockResolvedValue([personal]);
  await render();
  const group = host.querySelector('[aria-label="Calendar view"]')!;
  const highlight = group.querySelector<HTMLElement>("[data-calendar-hover]")!;
  expect(group.querySelectorAll("span")).toHaveLength(1);
  expect(highlight.classList.contains("bg-white")).toBe(true);
  expect(highlight.style.transform).toBe("translateX(100%)");
  const hover = async (label: string, index: number) => {
    await act(() => button(label)?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })));
    expect(highlight.style.transform).toBe(`translateX(${index * 100}%)`);
    expect(group.querySelector('[aria-pressed="true"]')?.textContent).toBe("Week");
  };
  await hover("Day", 0);
  await hover("Week", 1);
  await hover("Month", 2);
  await act(() => button("Month")?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: host })));
  expect(highlight.style.transform).toBe("translateX(100%)");
  await act(() => button("Day")?.focus());
  expect(highlight.style.transform).toBe("translateX(0%)");
});

it("shows calendar task details on focus and highlights today in month view", async () => {
  state.schedule.mockResolvedValue({ results: [project] });
  await render();
  const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
  const task = calendar.querySelector<HTMLButtonElement>('button[aria-label="Assigned task"]')!;
  await act(() => task.focus());
  const tooltip = document.querySelector<HTMLElement>('[role="tooltip"]')!;
  expect(tooltip.textContent).toContain("Due Fri, Oct 30, 2026");
  expect(tooltip.textContent).toContain("Team Space");
  expect(tooltip.textContent).toContain("Website Redesign");
  expect(tooltip.querySelector('[aria-label="Maya Patel"]')).not.toBeNull();
  await act(() => button("Month")?.click());
  expect(calendar.querySelector('[aria-label="Friday, 30 October 2026"] p span')?.textContent).toBe("30");
});

it("includes both years when the displayed week crosses a year boundary", async () => {
  state.currentTime = new Date("2026-12-31T12:00:00Z");
  await render();
  expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe("Dec 28, 2026–Jan 3, 2027");
});

it.each(["Week", "Month"])(
  "Today switches %s view to today's tasks even when already in the current period",
  async (view) => {
    state.personal.mockResolvedValue([
      { ...personal, name: "Today only", start_date: null, target_date: "2026-10-30" },
      { ...personal, id: "tomorrow", name: "Tomorrow only", start_date: null, target_date: "2026-10-31" },
    ]);
    await render();
    await act(() => button(view)?.click());
    await act(() =>
      Array.from(host.querySelectorAll("button"))
        .find((item) => item.textContent === "Today")
        ?.click()
    );
    const calendar = host.querySelector('[aria-labelledby="activity-calendar-title"]')!;
    expect(host.querySelector('[aria-pressed="true"]')?.textContent).toBe("Day");
    expect(calendar.querySelectorAll('[aria-label="Friday, 30 October 2026"]')).toHaveLength(1);
    expect(calendar.querySelector('[aria-label="Saturday, 31 October 2026"]')).toBeNull();
    expect(calendar.textContent).toContain("Today only");
    expect(calendar.textContent).not.toContain("Tomorrow only");
    expect(state.schedule).toHaveBeenCalledWith("team", "2026-10-30", "2026-10-30");
  }
);

it("shows errors with retry rather than success-shaped empty states", async () => {
  state.schedule.mockRejectedValue(new Error("Unavailable"));
  await render();
  expect(host.querySelectorAll('[role="alert"]')).toHaveLength(2);
  expect(host.textContent).not.toContain("No Activity Yet");
  expect(host.textContent).not.toContain("No schedule yet");
  expect(host.textContent).not.toContain("Let's Get Started");
  state.schedule.mockResolvedValue({ results: [] });
  await act(() => button("Retry")?.click());
  expect(host.textContent).toContain("Let's Get Started");
});

it("does not fetch private tasks or offer creation to guests", async () => {
  state.canCreate = false;
  await render();
  expect(state.personal).not.toHaveBeenCalled();
  expect(button("Add task")).toBeUndefined();
  expect(button("Add Schedule")).toBeUndefined();
  expect(host.textContent).toContain("No Activity Yet");
});

it("shows a loading state instead of claiming there are no tasks", async () => {
  state.schedule.mockReturnValue(new Promise(() => {}));
  await render();
  expect(host.querySelectorAll('[role="status"]')).toHaveLength(2);
  expect(host.textContent).not.toContain("No Activity Yet");
});

it("uses Monday-first calendar days across month and year boundaries", () => {
  expect(calendarDays(new Date(2027, 0, 1), "day").map(dateKey)).toEqual(["2027-01-01"]);
  const days = calendarDays(new Date(2027, 0, 1), "week");
  expect(days).toHaveLength(7);
  expect(dateKey(days[0])).toBe("2026-12-28");
  expect(dateKey(days[6])).toBe("2027-01-03");
  expect(calendarDays(new Date(2026, 10, 1), "month")).toHaveLength(42);
});

it("navigates day view one date at a time and returns to today", async () => {
  state.personal.mockResolvedValue([personal]);
  await render();
  await act(() => button("Day")?.click());
  expect(host.querySelector('[aria-pressed="true"]')?.textContent).toBe("Day");
  expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe("30 October 2026");
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Next period"]')?.click());
  expect(state.schedule).toHaveBeenCalledWith("team", "2026-10-31", "2026-10-31");
  await act(() => button("Today")?.click());
  expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe("30 October 2026");
  expect(button("Add Schedule")).toBeDefined();
});

it("collapses crowded calendar days with a working more/fewer control", async () => {
  state.schedule.mockResolvedValue({
    results: [
      project,
      { ...project, id: "two", name: "Second" },
      { ...project, id: "three", name: "Third" },
      { ...project, id: "four", name: "Fourth" },
    ],
  });
  await render();
  const day = host.querySelector('[aria-label="Friday, 30 October 2026"]')!;
  expect(day.querySelectorAll("button[data-base-ui-tooltip-trigger]")).toHaveLength(2);
  expect(day.textContent).toContain("+2 more");
  await act(() => day.querySelector<HTMLButtonElement>('[aria-expanded="false"]')?.click());
  expect(day.querySelectorAll("button[data-base-ui-tooltip-trigger]")).toHaveLength(4);
  await act(() => day.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.click());
  expect(day.querySelectorAll("button[data-base-ui-tooltip-trigger]")).toHaveLength(2);
});

it("handles spanning, undated and completed tasks using the user's timezone", () => {
  const [task] = overviewTasks([{ ...personal, target_date: "2026-10-31" }], []);
  expect(taskOnDate(task, "2026-10-30")).toBe(true);
  expect(taskOnDate(task, "2026-11-01")).toBe(false);
  expect(taskCalendarDate(task)).toBe("2026-10-31");
  expect(taskCalendarDate(overviewTasks([{ ...personal, target_date: null }], [])[0])).toBe("2026-10-29");
  expect(taskActiveToday(task, "2026-10-30")).toBe(true);
  const [undated] = overviewTasks([{ ...personal, start_date: null, target_date: null }], []);
  expect(taskActiveToday(undated, "2026-10-30")).toBe(false);
  expect(taskOnDate(undated, "2026-10-29")).toBe(true);
  const [localUndated] = overviewTasks(
    [{ ...personal, start_date: null, target_date: null, created_at: "2026-10-29T23:30:00Z" }],
    [],
    "Asia/Kolkata"
  );
  expect(taskActiveToday(localUndated, "2026-10-30", "Asia/Kolkata")).toBe(true);
  expect(localUndated.personal?.target_date).toBeNull();
  const [done] = overviewTasks([{ ...personal, completed_at: "2026-10-29T23:30:00Z" }], []);
  expect(taskActiveToday(done, "2026-10-30", "Asia/Kolkata")).toBe(true);
  expect(taskActiveToday(done, "2026-10-30", "America/New_York")).toBe(false);
  expect(zonedDateKey(new Date("2026-12-31T23:00:00Z"), "Asia/Kolkata")).toBe("2027-01-01");
});
