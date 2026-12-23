import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SWRConfig } from "swr";
import { MemoryRouter } from "react-router";
import { MyTasksPage } from "./my-tasks-page";
import type { TPersonalTask } from "@/services/personal-task.service";
import type { TMyTaskListItem } from "@/services/workspace-my-tasks.service";

const state = vi.hoisted(() => ({
  personal: vi.fn(),
  assigned: vi.fn(),
  update: vi.fn(),
  patch: vi.fn(),
  createIssue: vi.fn(),
  peek: vi.fn(),
  toast: vi.fn(),
  files: vi.fn(),
  workspaceInfo: vi.fn(),
  permissions: vi.fn(),
  projectDetails: vi.fn(),
  fields: vi.fn(),
  setField: vi.fn(),
  memberPicker: vi.fn(),
  order: vi.fn(),
  saveOrder: vi.fn(),
  subtasks: vi.fn(),
  canCreate: true,
  workspaces: {
    team: { id: "team", slug: "team", name: "Team", role: 20, is_personal: false, created_at: "2026-01-01" },
  } as Record<
    string,
    { id: string; slug: string; name: string; role: number; is_personal: boolean; created_at: string }
  >,
}));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({ data: { id: "me", display_name: "Maya Patel", user_timezone: "UTC" } }),
  useUserProfile: () => ({ data: { start_of_the_week: 0 } }),
  useUserPermissions: () => ({
    allowPermissions: () => state.canCreate,
    fetchUserWorkspaceInfo: state.workspaceInfo,
    fetchUserProjectPermissions: state.permissions,
  }),
}));
vi.mock("@/hooks/store/use-workspace", () => ({ useWorkspace: () => ({ workspaces: state.workspaces }) }));
vi.mock("@/hooks/store/use-project", () => ({ useProject: () => ({ fetchProjectDetails: state.projectDetails }) }));
vi.mock("@/hooks/use-organization-projects", () => ({
  orderedOrganizations: (workspaces: Record<string, unknown>) => Object.values(workspaces),
}));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({ getUserDetails: () => ({ display_name: "Maya Patel" }) }),
}));
vi.mock("@/components/dropdowns/member/member-select", () => ({
  MemberSelect: (props: {
    workspaceSlug: string;
    projectId: string;
    excludeIds: string[];
    placeholder: string;
    disabled: boolean;
    onChange: (id: string) => void;
  }) => {
    state.memberPicker(props);
    return (
      <button
        type="button"
        aria-label={props.placeholder}
        disabled={props.disabled}
        onClick={() => props.onChange("colleague")}
      >
        +
      </button>
    );
  },
}));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ peekIssue: null, setPeekIssue: state.peek }),
}));
vi.mock("@/hooks/use-current-time", () => ({
  useCurrentTime: () => ({ currentTime: new Date("2026-10-31T12:00:00Z") }),
}));
vi.mock("@/services/workspace-my-tasks.service", () => ({
  MyTasksService: class {
    all = state.assigned;
    files = state.files;
    order = state.order;
    saveOrder = state.saveOrder;
    subtasks = state.subtasks;
  },
}));
vi.mock("@/services/issue/issue.service", () => ({
  IssueService: class {
    patchIssue = state.patch;
    createIssue = state.createIssue;
  },
}));
vi.mock("@/services/personal-task.service", () => ({
  personalTaskService: { list: state.personal, update: state.update },
  personalTasksKey: (slug: string, id: string) => ["personal-tasks", slug, id],
  personalTaskError: () => "Please try again.",
}));
vi.mock("@/components/projects/custom-fields/service", () => ({
  customFields: { list: state.fields, setValue: state.setField },
}));
vi.mock("@plane/blocks/toast", () => ({ setToast: state.toast }));
vi.mock("@/components/issues/peek-overview", () => ({ IssuePeekOverview: () => null }));
vi.mock("@/components/issues/issue-modal/edit-task-panel", () => ({
  EditTaskPanel: ({
    slug,
    projectId,
    issueId,
    onClose,
    dismissOnOutsideClick,
  }: {
    slug: string;
    projectId: string;
    issueId: string;
    onClose: () => void;
    dismissOnOutsideClick?: boolean;
  }) => (
    <div
      role="dialog"
      data-workspace={slug}
      data-project={projectId}
      data-issue={issueId}
      data-dismiss-on-outside-click={dismissOnOutsideClick}
    >
      <button onClick={onClose}>Close editor</button>
    </div>
  ),
}));
vi.mock("@/components/core/page-title", () => ({ PageHead: () => null }));
vi.mock("./my-tasks-timeline", () => ({
  MyTasksTimeline: ({
    rows,
    canEdit,
    onReschedule,
  }: {
    rows: { key: string; name: string }[];
    canEdit: (row: { key: string; name: string }) => boolean;
    onReschedule: (row: { key: string; name: string }, dates: Record<string, string>) => Promise<void>;
  }) => (
    <section aria-label="Task timeline">
      {rows.map((row) => (
        <button
          key={row.key}
          type="button"
          disabled={!canEdit(row)}
          onClick={() => void onReschedule(row, { start_date: "2026-11-02", target_date: "2026-11-05" })}
        >
          Reschedule {row.name}
        </button>
      ))}
    </section>
  ),
}));
vi.mock("./create-task-button", () => ({
  ProfileCreateTaskButton: ({
    ariaLabel,
    defaultDueDate,
    appearance,
  }: {
    ariaLabel?: string;
    defaultDueDate?: string | null;
    appearance?: string;
  }) => (
    <button
      aria-label={ariaLabel}
      data-appearance={appearance}
      data-due={defaultDueDate === null ? "none" : defaultDueDate}
    >
      Add task
    </button>
  ),
}));
vi.mock("./personal-task-dialog", () => ({
  PersonalTaskDialog: ({ task, dismissOnOutsideClick }: { task: TPersonalTask; dismissOnOutsideClick?: boolean }) => (
    <div role="dialog" data-dismiss-on-outside-click={dismissOnOutsideClick}>
      {task.name}
    </div>
  ),
}));
const personal: TPersonalTask = {
  id: "private",
  name: "Buy supplies",
  priority: "none",
  description: "",
  start_date: null,
  target_date: null,
  completed_at: null,
  stage: "todo",
  created_at: "2026-10-31",
  updated_at: "2026-10-31",
};
const project: TMyTaskListItem = {
  id: "assigned",
  name: "Website Builder",
  project_id: "project",
  project_identifier: "WEB",
  project_name: "Website Redesign",
  project_role: 20,
  status_name: "On Track",
  assignee_ids: ["me"],
  sequence_id: 1,
  priority: "none",
  target_date: "2026-10-31",
  completed_at: null,
  state_id: "started",
  state_group: "started",
  state_name: "In progress",
  state_color: "#135DDD",
  completed_state_id: "done",
  default_state_id: "todo",
  section_id: "review",
  section_name: "Waiting for review",
  start_date: "2026-10-30",
  updated_at: "2026-11-01T10:00:00Z",
};
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
beforeEach(() => {
  vi.clearAllMocks();
  state.canCreate = true;
  state.workspaces = {
    team: { id: "team", slug: "team", name: "Team", role: 20, is_personal: false, created_at: "2026-01-01" },
  };
  state.workspaceInfo.mockResolvedValue({});
  state.permissions.mockResolvedValue({});
  state.projectDetails.mockResolvedValue({});
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
  );
  // oxlint-disable-next-line no-extend-native -- JSDOM does not implement the Web Animations API.
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  state.personal.mockResolvedValue([personal]);
  state.assigned.mockResolvedValue([project]);
  state.files.mockResolvedValue([]);
  state.order.mockResolvedValue([]);
  state.saveOrder.mockImplementation(async (order: string[]) => order);
  state.subtasks.mockResolvedValue([]);
  state.update.mockResolvedValue({});
  state.patch.mockResolvedValue({});
  state.createIssue.mockResolvedValue({});
  state.fields.mockResolvedValue([
    {
      id: "status-field",
      name: "Status",
      field_type: "single_select",
      options: [
        { id: "on-track", name: "On Track" },
        { id: "attention", name: "Needs Attention" },
      ],
    },
  ]);
  state.setField.mockResolvedValue({});
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  // oxlint-disable-next-line no-extend-native -- Restore the browser API after each test.
  if (animationsDescriptor) Object.defineProperty(Element.prototype, "getAnimations", animationsDescriptor);
  else Reflect.deleteProperty(Element.prototype, "getAnimations");
});
async function render(path = "/") {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
          <MyTasksPage workspaceSlug="team" />
        </SWRConfig>
      </MemoryRouter>
    )
  );
}
async function click(label: string) {
  const button = Array.from(host.querySelectorAll("button")).find(
    (element) => element.textContent === label || element.getAttribute("aria-label") === label
  );
  expect(button).toBeDefined();
  await act(() => button?.click());
}

async function dragListItem(source: string, target: Element | null) {
  const handle = host.querySelector(`[aria-label="${source}"]`);
  expect(handle).not.toBeNull();
  expect(target).not.toBeNull();
  const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: "", dropEffect: "" };
  const dispatch = async (element: Element | null, type: string) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    await act(async () => element?.dispatchEvent(event));
  };
  await dispatch(handle, "dragstart");
  await dispatch(target, "dragover");
  await dispatch(target, "drop");
}

it("provides a keyboard-focusable region for the task table", async () => {
  await render();
  const region = host.querySelector<HTMLElement>('[role="region"][aria-label="My Tasks table"]');
  expect(region?.querySelector("table")).not.toBeNull();
  region?.focus();
  expect(document.activeElement).toBe(region);
});

it("reorders tasks privately within a group and disables drag when sorting", async () => {
  state.personal.mockResolvedValue([{ ...personal, target_date: project.target_date }]);
  await render();
  const target = host.querySelector('[aria-label="Drag task Website Builder"]')?.closest("tr") ?? null;
  await dragListItem("Drag task Buy supplies", target);
  expect(state.saveOrder).toHaveBeenCalledWith(["team:personal:private", "team:project:assigned"], []);
  expect(
    Array.from(host.querySelectorAll('tbody[aria-label="Due Today"] tr td:first-child:not([colspan])')).map(
      (node) => node.textContent
    )
  ).toEqual([expect.stringContaining("Buy supplies"), expect.stringContaining("Website Builder")]);
  await click("Sort");
  const choice = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
    (item) => item.textContent?.trim() === "Name (A–Z)"
  );
  await act(() => choice?.click());
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Drag task Buy supplies"]')?.disabled).toBe(true);
});

it("shows a named drag preview and an accurate insertion line when moving after a task", async () => {
  state.personal.mockResolvedValue([{ ...personal, target_date: project.target_date }]);
  await render();
  const handle = host.querySelector<HTMLElement>('[aria-label="Drag task Website Builder"]')!;
  const target = host.querySelector<HTMLElement>('[aria-label="Drag task Buy supplies"]')!.closest("tr")!;
  vi.spyOn(target, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    bottom: 40,
    left: 0,
    right: 100,
    width: 100,
    height: 40,
    toJSON: () => ({}),
  });
  let previewName = "";
  const dataTransfer = {
    setData: vi.fn(),
    setDragImage: vi.fn((preview: HTMLElement) => {
      expect(document.body.contains(preview)).toBe(true);
      previewName = preview.textContent ?? "";
    }),
    effectAllowed: "",
    dropEffect: "",
  };
  const fire = async (element: Element, type: string, clientY: number) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    await act(() => element.dispatchEvent(event));
  };
  await fire(handle, "dragstart", 0);
  expect(previewName).toBe("Website Builder");
  expect(dataTransfer.setDragImage).toHaveBeenCalledOnce();
  await fire(target, "dragover", 10);
  expect(target.className).toContain("shadow-[inset_0_2px_0_#135DDD]");
  await fire(target, "dragover", 30);
  expect(target.className).toContain("shadow-[inset_0_-2px_0_#135DDD]");
  await fire(target, "drop", 30);
  expect(state.saveOrder).toHaveBeenCalledWith(["team:personal:private", "team:project:assigned"], []);
  expect(target.className).not.toContain("shadow-[inset_");
});

it("shows a named subtask preview and clears its insertion line when cancelled", async () => {
  state.assigned.mockResolvedValue([{ ...project, subtask_count: 2 }]);
  state.subtasks.mockResolvedValue([
    { id: "child-a", name: "Child A" },
    { id: "child-b", name: "Child B" },
  ]);
  await render();
  await click("Expand subtasks for Website Builder");
  const handle = host.querySelector<HTMLElement>('[aria-label="Drag subtask Child B"]')!;
  const target = host.querySelector<HTMLElement>('[aria-label="Drag subtask Child A"]')!.closest("li")!;
  let previewName = "";
  const dataTransfer = {
    setData: vi.fn(),
    setDragImage: vi.fn((preview: HTMLElement) => {
      previewName = preview.textContent ?? "";
    }),
    effectAllowed: "",
  };
  const fire = async (element: Element, type: string) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    await act(() => element.dispatchEvent(event));
  };
  await fire(handle, "dragstart");
  expect(previewName).toBe("Child B");
  await fire(target, "dragover");
  expect(target.className).toContain("shadow-[inset_0_2px_0_#135DDD]");
  await fire(handle, "dragend");
  expect(target.className).not.toContain("shadow-[inset_");
  expect(state.saveOrder).not.toHaveBeenCalled();
});

it("places the after indicator below an expanded task and its subtasks", async () => {
  state.personal.mockResolvedValue([{ ...personal, target_date: project.target_date }]);
  state.assigned.mockResolvedValue([{ ...project, subtask_count: 1 }]);
  state.subtasks.mockResolvedValue([{ id: "child", name: "Child" }]);
  await render();
  await click("Expand subtasks for Website Builder");
  const handle = host.querySelector<HTMLElement>('[aria-label="Drag task Buy supplies"]')!;
  const target = host.querySelector<HTMLElement>('[aria-label="Drag task Website Builder"]')!.closest("tr")!;
  const children = host.querySelector<HTMLElement>('[aria-label="Drag subtask Child"]')!.closest("tr")!;
  vi.spyOn(target, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    bottom: 40,
    left: 0,
    right: 100,
    width: 100,
    height: 40,
    toJSON: () => ({}),
  });
  const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: "" };
  const fire = async (element: Element, type: string, clientY: number) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    await act(() => element.dispatchEvent(event));
  };
  await fire(handle, "dragstart", 0);
  await fire(target, "dragover", 30);
  expect(target.className).not.toContain("shadow-[inset_0_-2px_0_#135DDD]");
  expect(children.className).toContain("shadow-[inset_0_-2px_0_#135DDD]");
  await fire(handle, "dragend", 0);
  expect(children.className).not.toContain("shadow-[inset_");
});

it("reorders a subtask after the hovered subtask", async () => {
  state.assigned.mockResolvedValue([{ ...project, subtask_count: 2 }]);
  state.subtasks.mockResolvedValue([
    { id: "child-a", name: "Child A" },
    { id: "child-b", name: "Child B" },
  ]);
  await render();
  await click("Expand subtasks for Website Builder");
  const handle = host.querySelector<HTMLElement>('[aria-label="Drag subtask Child A"]')!;
  const target = host.querySelector<HTMLElement>('[aria-label="Drag subtask Child B"]')!.closest("li")!;
  vi.spyOn(target, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    bottom: 40,
    left: 0,
    right: 100,
    width: 100,
    height: 40,
    toJSON: () => ({}),
  });
  const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: "" };
  const fire = async (element: Element, type: string) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY: 30 });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    await act(() => element.dispatchEvent(event));
  };
  await fire(handle, "dragstart");
  await fire(target, "dragover");
  expect(target.className).toContain("shadow-[inset_0_-2px_0_#135DDD]");
  await fire(target, "drop");
  expect(state.saveOrder).toHaveBeenCalledWith(["team:subtask:child-b", "team:subtask:child-a"], []);
});

it("reschedules a task when it is dropped into another date group", async () => {
  await render();
  await dragListItem("Drag task Buy supplies", host.querySelector('tbody[aria-label="Due Today"]'));
  expect(state.update).toHaveBeenCalledWith("team", "private", { target_date: "2026-10-31" });
  expect(state.saveOrder).toHaveBeenCalledOnce();
});

it("moves a subtask to a different parent in the same project", async () => {
  state.assigned.mockResolvedValue([
    { ...project, subtask_count: 1 },
    { ...project, id: "another", name: "Another task", subtask_count: 0 },
  ]);
  state.subtasks.mockResolvedValue([{ id: "child", name: "Child task" }]);
  await render();
  await click("Expand subtasks for Website Builder");
  await dragListItem(
    "Drag subtask Child task",
    host.querySelector('[aria-label="Drag task Another task"]')?.closest("tr") ?? null
  );
  expect(state.patch).toHaveBeenCalledWith("team", "project", "child", { parent_id: "another" });
  expect(state.saveOrder).toHaveBeenCalledOnce();
});

it("reorders subtasks privately and rejects moves across projects", async () => {
  state.assigned.mockResolvedValue([
    { ...project, subtask_count: 2 },
    { ...project, id: "another", project_id: "other-project", name: "Other project task", subtask_count: 0 },
  ]);
  state.subtasks.mockResolvedValue([
    { id: "child-a", name: "Child A" },
    { id: "child-b", name: "Child B" },
  ]);
  await render();
  await click("Expand subtasks for Website Builder");
  await dragListItem(
    "Drag subtask Child B",
    host.querySelector('[aria-label="Drag subtask Child A"]')?.closest("li") ?? null
  );
  expect(state.patch).not.toHaveBeenCalled();
  expect(state.saveOrder).toHaveBeenCalledWith(["team:subtask:child-b", "team:subtask:child-a"], []);
  await dragListItem(
    "Drag subtask Child A",
    host.querySelector('[aria-label="Drag task Other project task"]')?.closest("tr") ?? null
  );
  expect(state.patch).not.toHaveBeenCalled();
  expect(state.toast).toHaveBeenCalledWith(
    expect.objectContaining({ type: "error", title: "Subtasks can only move within the same project" })
  );
});

it("does not save an order if rescheduling fails", async () => {
  state.update.mockRejectedValue(new Error("Cannot change due date"));
  await render();
  await dragListItem("Drag task Buy supplies", host.querySelector('tbody[aria-label="Due Today"]'));
  expect(state.saveOrder).not.toHaveBeenCalled();
  expect(state.toast).toHaveBeenCalledWith(
    expect.objectContaining({ type: "error", message: "Cannot change due date" })
  );
});

it("opens an owned personal task from a global search link", async () => {
  await render(`/?personal_task=${personal.id}`);
  expect(host.querySelector('[role="dialog"]')?.textContent).toBe(personal.name);
});

it("reports stale personal task links without opening another user's task", async () => {
  await render("/?personal_task=missing");
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  expect(state.toast).toHaveBeenCalledWith(
    expect.objectContaining({ type: "error", title: "Personal task not available" })
  );
});
it("renders Figma columns and actual personal/project task data without legacy profile widgets", async () => {
  await render();
  expect(host.querySelector("h1")?.textContent).toBe("My Tasks");
  expect(Array.from(host.querySelectorAll("th")).map((item) => item.textContent)).toEqual([
    "Name",
    "Due date",
    "Assigned to",
    "Organisation",
    "Projects",
    "Priority",
    "Status",
    "Overdue",
    "Due Today",
    "Due Soon",
    "Later",
    "No Due Date",
  ]);
  expect(host.querySelectorAll("tbody td:first-child:not([colspan])")).toHaveLength(2);
  expect(host.textContent).toContain("Today");
  expect(host.textContent).toContain("Set due date");
  expect(host.textContent).not.toContain("Summary");
  await click("Open details for Website Builder");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("assigned");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-dismiss-on-outside-click")).toBe("true");
  await click("Close editor");
  await click("Open details for Buy supplies");
  expect(host.querySelector('[role="dialog"]')?.textContent).toBe("Buy supplies");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-dismiss-on-outside-click")).toBe("true");
});

it("opens task details from empty name-cell space without hijacking title editing", async () => {
  await render();
  await click("Website Builder");
  expect(host.querySelector('input[aria-label="Edit task name Website Builder"]')).not.toBeNull();
  expect(state.peek).not.toHaveBeenCalled();
  await act(() =>
    host
      .querySelector<HTMLInputElement>('input[aria-label="Edit task name Website Builder"]')
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );

  const taskCell = host
    .querySelector<HTMLButtonElement>('[aria-label="Open details for Website Builder"]')
    ?.closest("td");
  expect(taskCell).not.toBeNull();
  await act(async () => taskCell?.click());
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("assigned");
});

async function editTaskName(name: string, value: string) {
  await click(name);
  const input = host.querySelector<HTMLInputElement>(`input[aria-label="Edit task name ${name}"]`);
  expect(input).not.toBeNull();
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
    input?.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input!;
}

it("saves project and personal task names inline using their owning organisations", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, id: "other-task", name: "Other task" }] : [project]
  );
  state.personal.mockImplementation(async (slug: string) => (slug === "team" ? [personal] : []));
  await render();

  const projectInput = await editTaskName("Other task", "  Renamed project task  ");
  expect(projectInput.maxLength).toBe(255);
  await act(() => projectInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  expect(state.patch).toHaveBeenCalledWith("other", "project", "other-task", { name: "Renamed project task" });
  expect(host.querySelector('[aria-label="Open details for Renamed project task"]')).not.toBeNull();
  expect(host.querySelector('[role="dialog"]')).toBeNull();

  const personalInput = await editTaskName("Buy supplies", "Renamed personal task");
  await act(() => personalInput.blur());
  expect(state.update).toHaveBeenCalledWith("team", "private", { name: "Renamed personal task" });
});

it("does not save a blank name or an edit cancelled with Escape", async () => {
  await render();
  const input = await editTaskName("Website Builder", "   ");
  await act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Task name is required");
  expect(state.patch).not.toHaveBeenCalled();
  await act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(host.querySelector('input[aria-label="Edit task name Website Builder"]')).toBeNull();
  expect(host.textContent).toContain("Website Builder");
  const secondInput = await editTaskName("Website Builder", "Discard this change");
  await act(() => secondInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(host.textContent).toContain("Website Builder");
  expect(host.textContent).not.toContain("Discard this change");
  expect(state.patch).not.toHaveBeenCalled();
});

it("retains a failed draft and allows retrying it", async () => {
  state.patch.mockRejectedValueOnce(new Error("offline"));
  await render();
  const input = await editTaskName("Website Builder", "New title");
  await act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  expect(input.value).toBe("New title");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not save task name");
  expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Could not update task" }));
  await act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  expect(state.patch).toHaveBeenCalledTimes(2);
  expect(host.querySelector('input[aria-label="Edit task name Website Builder"]')).toBeNull();
});

it("reports a refresh failure separately when the name was saved", async () => {
  await render();
  state.assigned.mockRejectedValueOnce(new Error("refresh offline"));
  const input = await editTaskName("Website Builder", "New title");
  await act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { name: "New title" });
  expect(host.querySelector('button[aria-label="Open details for New title"]')).not.toBeNull();
  expect(host.textContent).toContain("Could not refresh your tasks. Showing previously loaded data.");
});

it("saves only once when Enter is followed by blur or opening details", async () => {
  let resolveSave: (() => void) | undefined;
  state.patch.mockImplementationOnce(() => new Promise<void>((resolve) => (resolveSave = resolve)));
  await render();
  const input = await editTaskName("Website Builder", "New title");
  await act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  await act(() => input.blur());
  await click("Open details for Website Builder");
  expect(state.patch).toHaveBeenCalledTimes(1);
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  await act(async () => resolveSave?.());
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("assigned");
});

it("keeps guest and read-only project task titles non-editable while allowing details", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 5,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, id: "guest", name: "Guest task" }] : [{ ...project, project_role: 5 }]
  );
  state.personal.mockResolvedValue([]);
  await render();
  await click("Website Builder");
  expect(host.querySelector('input[aria-label^="Edit task name"]')).toBeNull();
  expect(state.patch).not.toHaveBeenCalled();
  expect(state.peek).toHaveBeenCalledWith({ workspaceSlug: "team", projectId: "project", issueId: "assigned" });
  await click("Open details for Guest task");
  expect(state.peek).toHaveBeenCalledWith({ workspaceSlug: "other", projectId: "project", issueId: "guest" });
});

it("updates personal and project priority and statuses using the owning organisation", async () => {
  await render();
  const choose = async (trigger: string, option: string) => {
    await click(trigger);
    const item = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find((element) =>
      element.textContent?.includes(option)
    );
    expect(item, option).toBeDefined();
    await act(async () => item?.click());
  };
  await choose("Set priority for Buy supplies: None", "High");
  expect(state.update).toHaveBeenCalledWith("team", "private", { priority: "high" });
  await choose("Set priority for Website Builder: None", "Medium");
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { priority: "medium" });
  await choose("Set status for Buy supplies: No Status", "Needs Attention");
  expect(state.update).toHaveBeenCalledWith("team", "private", { status: "needs_attention" });
  await choose("Set status for Website Builder: On Track", "Needs Attention");
  expect(state.fields).toHaveBeenCalledWith("team", "project");
  expect(state.setField).toHaveBeenCalledWith("team", "project", "assigned", "status-field", "attention");
});

it("keeps guest project properties read-only", async () => {
  state.assigned
    .mockResolvedValueOnce([{ ...project, project_role: 5 }])
    .mockResolvedValue([{ ...project, project_role: 5 }]);
  await render();
  expect(host.querySelector('[aria-label^="Set priority for Website Builder"]')).toBeNull();
  expect(host.querySelector('[aria-label^="Set status for Website Builder"]')).toBeNull();
  expect(host.querySelector('[aria-label="Due date for Website Builder"]')).toBeNull();
  expect(host.querySelector('[aria-label="Add assignee to Website Builder"]')).toBeNull();
});

it("sets and clears due dates through the owning task APIs", async () => {
  state.update.mockImplementation(async (_slug: string, _id: string, data: { target_date?: string | null }) => {
    state.personal.mockResolvedValue([{ ...personal, target_date: data.target_date ?? null }]);
  });
  await render();
  const personalDate = host.querySelector<HTMLButtonElement>('[aria-label="Due date for Buy supplies"] button');
  expect(personalDate?.textContent).toBe("Set due date");
  await act(async () => personalDate?.click());
  const day = [...document.body.querySelectorAll<HTMLButtonElement>("button")].find((item) =>
    item.getAttribute("aria-label")?.includes("October 29th, 2026")
  );
  expect(day?.disabled).toBe(false);
  await act(async () => day?.click());
  expect(state.update).toHaveBeenCalledWith("team", "private", { target_date: "2026-10-29" });
  expect(host.querySelector('tbody[aria-label="Overdue"]')?.textContent).toContain("Buy supplies");

  const projectDate = host.querySelector<HTMLButtonElement>('[aria-label="Due date for Website Builder"] button');
  await act(async () => projectDate?.click());
  const beforeStart = [...document.body.querySelectorAll<HTMLButtonElement>("button")].find((item) =>
    item.getAttribute("aria-label")?.includes("October 29th, 2026")
  );
  expect(beforeStart?.disabled).toBe(true);
  const clear = [...document.body.querySelectorAll<HTMLButtonElement>("button")].find(
    (item) => item.textContent === "Clear due date"
  );
  expect(clear).toBeDefined();
  await act(async () => clear?.click());
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { target_date: null });
  expect(state.peek).not.toHaveBeenCalled();
});

it("changes a project due date in its source organisation and reports failures", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.personal.mockResolvedValue([]);
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, id: "other-task", name: "Other task" }] : []
  );
  state.patch.mockRejectedValueOnce(new Error("Cannot change due date"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await render();
    const trigger = host.querySelector<HTMLButtonElement>('[aria-label="Due date for Other task"] button');
    await act(async () => trigger?.click());
    const day = [...document.body.querySelectorAll<HTMLButtonElement>("button")].find((item) =>
      item.getAttribute("aria-label")?.includes("October 30th, 2026")
    );
    expect(day?.disabled).toBe(false);
    await act(async () => day?.click());
    expect(state.patch).toHaveBeenCalledWith("other", "project", "other-task", { target_date: "2026-10-30" });
    expect(state.toast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error", message: "Cannot change due date" })
    );
    expect(trigger?.textContent).toBe("Today");
  } finally {
    log.mockRestore();
  }
});

it("adds a project member without assigning personal tasks or replacing existing assignees", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.personal.mockResolvedValue([personal]);
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, id: "other-task", name: "Other task" }] : []
  );
  await render();
  expect(host.querySelector('[aria-label="Add assignee to Buy supplies"]')).toBeNull();
  expect(state.memberPicker).toHaveBeenCalledWith(
    expect.objectContaining({ workspaceSlug: "other", projectId: "project", excludeIds: ["me"] })
  );
  await click("Add assignee to Other task");
  expect(state.patch).toHaveBeenCalledWith("other", "project", "other-task", { assignee_ids: ["me", "colleague"] });
});

it("reports status option loading failures and retries", async () => {
  state.fields.mockRejectedValueOnce(new Error("offline"));
  await render();
  await click("Set status for Website Builder: On Track");
  expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("Could not load statuses");
  await act(async () => {
    [...document.body.querySelectorAll("button")].find((button) => button.textContent === "Retry")?.click();
  });
  expect(
    [...document.body.querySelectorAll('[role="menuitemradio"]')].some((item) => item.textContent === "Needs Attention")
  ).toBe(true);
});

it("updates a project status in its own organisation and reports save failures", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, id: "other-task", name: "Other task" }] : [project]
  );
  state.personal.mockResolvedValue([]);
  state.setField.mockRejectedValueOnce(new Error("Cannot update status"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await render();
    await click("Set status for Other task: On Track");
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find((item) =>
      item.textContent?.includes("Needs Attention")
    );
    expect(option).toBeDefined();
    await act(async () => option?.click());
    expect(state.setField).toHaveBeenCalledWith("other", "project", "other-task", "status-field", "attention");
    expect(state.toast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error", message: "Cannot update status" })
    );
    expect(host.querySelector('[aria-label="Set status for Other task: On Track"]')).not.toBeNull();
  } finally {
    log.mockRestore();
  }
});
it("completes personal and assigned project tasks through existing APIs", async () => {
  await render();
  await click("Complete Buy supplies");
  expect(state.update).toHaveBeenCalledWith("team", "private", { is_completed: true });
  await click("Complete Website Builder");
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { state_id: "done" });
});

it("shows all fixed date groups and classifies completed tasks by due date", async () => {
  state.personal.mockResolvedValue([]);
  state.assigned.mockResolvedValue([
    { ...project, id: "recent", name: "Recent", target_date: null, created_at: "2026-10-30T12:00:00Z" },
    { ...project, id: "old", name: "Undated", target_date: null, created_at: "2026-10-29T12:00:00Z" },
    { ...project, id: "today", name: "Due today", created_at: "2026-10-31T12:00:00Z" },
    { ...project, id: "overdue", name: "Late", target_date: "2026-10-30", created_at: "2026-10-31T12:00:00Z" },
    { ...project, id: "soon", name: "Within three days", target_date: "2026-11-03" },
    { ...project, id: "later", name: "Later task", target_date: "2026-11-04" },
    { ...project, id: "done", name: "Finished", state_group: "completed", created_at: "2026-10-31T12:00:00Z" },
  ]);
  await render();
  const contents = (group: string) => host.querySelector(`tbody[aria-label="${group}"]`)?.textContent;
  expect([...host.querySelectorAll("tbody")].map((item) => item.getAttribute("aria-label"))).toEqual([
    "Overdue",
    "Due Today",
    "Due Soon",
    "Later",
    "No Due Date",
  ]);
  expect(contents("No Due Date")).toContain("Recent");
  expect(contents("Due Today")).toContain("Due today");
  expect(contents("Due Today")).toContain("Finished");
  expect(contents("Overdue")).toContain("Late");
  expect(contents("Due Soon")).toContain("Within three days");
  expect(contents("Later")).toContain("Later task");
  expect(contents("No Due Date")).toContain("Undated");
  expect(host.querySelectorAll("tbody td:first-child:not([colspan])")).toHaveLength(7);
  await click("Due Today");
  expect(contents("Due Today")).not.toContain("Due today");
  await click("Due Today");
  expect(contents("Due Today")).toContain("Due today");
});

it("offers a group-specific task link in every expanded list group", async () => {
  await render();
  for (const [group, due] of [
    ["Overdue", "2026-10-30"],
    ["Due Today", "2026-10-31"],
    ["Due Soon", "2026-11-01"],
    ["Later", "2026-11-04"],
    ["No Due Date", "none"],
  ]) {
    const section = host.querySelector(`tbody[aria-label="${group}"]`);
    const link = section?.querySelector(`button[aria-label="Add task in ${group}"]`);
    expect(link?.getAttribute("data-due")).toBe(due);
    expect(section?.lastElementChild?.contains(link ?? null)).toBe(true);
  }
  await click("Due Today");
  expect(host.querySelector('button[aria-label="Add task in Due Today"]')).toBeNull();
  await click("Due Today");
  expect(host.querySelector('button[aria-label="Add task in Due Today"]')).not.toBeNull();
});

it("does not offer list creation links without permission", async () => {
  state.canCreate = false;
  await render();
  expect(host.querySelector('button[aria-label^="Add task in "]')).toBeNull();
});

it("opens and completes tasks in their source organisations", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, id: "other-task", name: "Other task" }] : [project]
  );
  state.personal.mockImplementation(async (slug: string) => (slug === "team" ? [personal] : []));
  await render();
  expect(host.textContent).toContain("Other organisation");
  await click("Open details for Other task");
  expect(state.workspaceInfo).toHaveBeenCalledWith("other", { background: true });
  expect(state.permissions).toHaveBeenCalledWith("other");
  expect(state.projectDetails).toHaveBeenCalledWith("other", "project");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-workspace")).toBe("other");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("other-task");
  await click("Close editor");
  await click("Complete Other task");
  expect(state.patch).toHaveBeenCalledWith("other", "project", "other-task", { state_id: "done" });
});

it("refreshes the task list when the editor closes", async () => {
  await render();
  await click("Open details for Website Builder");
  const calls = state.assigned.mock.calls.length;
  await click("Close editor");
  await vi.waitFor(() => expect(state.assigned.mock.calls.length).toBeGreaterThan(calls));
});

it("opens a subtask in the shared editor and refreshes the expanded list on close", async () => {
  state.assigned.mockResolvedValue([{ ...project, subtask_count: 1 }]);
  state.subtasks.mockResolvedValue([{ id: "child", name: "Child task" }]);
  await render();
  await click("Expand subtasks for Website Builder");
  await click("Child task");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("child");
  const calls = state.subtasks.mock.calls.length;
  await click("Close editor");
  await vi.waitFor(() => expect(state.subtasks.mock.calls.length).toBeGreaterThan(calls));
});

it("reports a failure to prepare the task editor", async () => {
  state.projectDetails.mockRejectedValueOnce(new Error("offline"));
  await render();
  await click("Open details for Website Builder");
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error", title: "Could not open task" }));
});

it("shows tasks from other organisations in board, calendar, and timeline and updates their source", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, id: "other-task", name: "Other task" }] : []
  );
  state.personal.mockResolvedValue([]);
  await render();
  expect(host.querySelector("tbody")?.textContent).not.toContain("Other task");
  expect(host.querySelector('tbody[aria-label="Due Today"]')?.textContent).toContain("Other task");
  await click("Board");
  expect(column("Due Today")?.textContent).toContain("Other task");
  await click("Other task");
  expect(state.workspaceInfo).toHaveBeenCalledWith("other", { background: true });
  expect(host.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe("Board");
  expect(host.querySelector('[aria-label="My Tasks board"]')).not.toBeNull();
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("other-task");
  await click("Close editor");
  await drag("Other task", "Later");
  expect(state.patch).toHaveBeenCalledWith("other", "project", "other-task", { target_date: "2026-11-04" });
  await click("Task Calendar");
  expect(day("Saturday, 31 October 2026")?.textContent).toContain("Other task");
  await click("Timeline");
  expect(host.querySelector('section[aria-label="Task timeline"]')?.textContent).toContain("Other task");
  await click("Reschedule Other task");
  expect(state.patch).toHaveBeenCalledWith("other", "project", "other-task", {
    start_date: "2026-11-02",
    target_date: "2026-11-05",
  });
});

it("keeps other organisations' guest tasks read-only on board and timeline", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 5,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, id: "other-task", name: "Guest task" }] : []
  );
  state.personal.mockResolvedValue([]);
  await render();
  await click("Board");
  expect(host.querySelector<HTMLButtonElement>('button[aria-label="Guest task"]')?.draggable).toBe(false);
  await click("Guest task");
  expect(state.peek).toHaveBeenCalledWith({ workspaceSlug: "other", projectId: "project", issueId: "other-task" });
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  expect(state.projectDetails).not.toHaveBeenCalled();
  await click("Timeline");
  const reschedule = [...host.querySelectorAll("button")].find(
    (button) => button.textContent === "Reschedule Guest task"
  );
  expect(reschedule?.disabled).toBe(true);
});

it("opens and reschedules personal tasks in their source organisation", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.assigned.mockResolvedValue([]);
  state.personal.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...personal, id: "other-private", name: "Other personal task" }] : []
  );
  await render();
  await click("Board");
  expect(column("No Due Date")?.textContent).toContain("Other personal task");
  await click("Other personal task");
  expect(host.querySelector('[role="dialog"]')?.textContent).toBe("Other personal task");
  await drag("Other personal task", "Due Today");
  expect(state.update).toHaveBeenCalledWith("other", "other-private", { target_date: "2026-10-31" });
});

it("reports load failure separately from an empty list and supports retry", async () => {
  state.assigned.mockRejectedValue(new Error("offline"));
  await render();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not load");
  expect(host.textContent).not.toContain("No tasks yet");
  state.assigned.mockResolvedValue([project]);
  await click("Retry");
  expect(host.querySelectorAll("tbody td:first-child:not([colspan])")).toHaveLength(2);
});
it("surfaces failed completion without claiming success", async () => {
  state.update.mockRejectedValue(new Error("Permission denied"));
  await render();
  await click("Complete Buy supplies");
  expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error", message: "Permission denied" }));
});

async function openFilters() {
  const trigger = host.querySelector<HTMLButtonElement>('button[aria-label^="Filter"]');
  expect(trigger).not.toBeNull();
  await act(() => trigger?.click());
}
function checkbox(label: string) {
  return Array.from(document.querySelectorAll<HTMLLabelElement>('[aria-label="Filter My Tasks"] label'))
    .find((item) => item.textContent === label)
    ?.querySelector<HTMLInputElement>('input[type="checkbox"]');
}
async function applyFilters(...labels: string[]) {
  await openFilters();
  for (const label of labels) {
    const input = checkbox(label);
    expect(input, label).toBeDefined();
    // oxlint-disable-next-line no-await-in-loop -- Each toggle updates the draft before the next one.
    await act(() => input?.click());
  }
  const apply = Array.from(document.querySelectorAll("button")).find((item) => item.textContent === "Apply");
  await act(() => apply?.click());
}
function rowNames() {
  return Array.from(host.querySelectorAll("tbody tr"))
    .filter((row) => row.querySelector("td:not([colspan])"))
    .map((row) => row.textContent ?? "");
}

it("sorts tasks within a group and restores their default order", async () => {
  state.assigned.mockResolvedValue([{ ...project, target_date: "2026-11-01", created_at: "2026-10-31T10:00:00Z" }]);
  state.personal.mockResolvedValue([{ ...personal, target_date: "2026-11-01" }]);
  await render();
  const taskNames = () =>
    [...host.querySelectorAll("tbody tr td:first-child:not([colspan]) button[data-task-title]")].map(
      (node) => node.textContent
    );
  expect(taskNames()).toEqual(["Website Builder", "Buy supplies"]);
  const choose = async (label: string) => {
    await click("Sort");
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.textContent?.trim() === label
    );
    expect(option).toBeDefined();
    await act(async () => option?.click());
  };
  await choose("Name (A–Z)");
  expect(taskNames()).toEqual(["Buy supplies", "Website Builder"]);
  await choose("Default order");
  expect(taskNames()).toEqual(["Website Builder", "Buy supplies"]);
});

it("filters organisations only after applying and shows unavailable sources", async () => {
  await render();
  await openFilters();
  expect(checkbox("Personal")?.checked).toBe(true);
  expect(checkbox("Team")?.checked).toBe(true);
  expect(checkbox("PMS")?.disabled).toBe(true);
  expect(checkbox("Clevdex")?.disabled).toBe(true);
  expect(document.body.textContent).toContain("Source filtering is unavailable.");
  await act(() => checkbox("Personal")?.click());
  expect(host.querySelectorAll("tbody td:first-child:not([colspan])")).toHaveLength(2);
  const apply = Array.from(document.querySelectorAll("button")).find((item) => item.textContent === "Apply");
  await act(() => apply?.click());
  expect(host.querySelector('button[aria-label^="Filter"]')?.getAttribute("aria-expanded")).toBe("false");
  expect(rowNames()).toEqual([expect.stringContaining("Website Builder")]);
  expect(host.querySelector('button[aria-label="Filter (1 active)"]')).not.toBeNull();
});

it("keeps applied checkboxes, resets them and clears filters from the empty state", async () => {
  await render();
  await applyFilters("Personal", "Team");
  expect(host.textContent).toContain("No matching tasks");
  await openFilters();
  expect(checkbox("Personal")?.checked).toBe(false);
  const reset = Array.from(document.querySelectorAll("button")).find((item) => item.textContent === "Reset");
  await act(() => reset?.click());
  expect(checkbox("Personal")?.checked).toBe(true);
  expect(checkbox("Team")?.checked).toBe(true);
  await act(() =>
    Array.from(document.querySelectorAll("button"))
      .find((item) => item.textContent === "Apply")
      ?.click()
  );
  expect(host.querySelectorAll("tbody td:first-child:not([colspan])")).toHaveLength(2);
  expect(host.querySelector('button[aria-label="Filter"]')).not.toBeNull();

  await applyFilters("Due Date");
  expect(host.textContent).toContain("No matching tasks");
  await click("Clear filters");
  expect(host.querySelectorAll("tbody td:first-child:not([colspan])")).toHaveLength(2);
});

it("filters by due soon and combines task filters", async () => {
  state.assigned.mockResolvedValue([{ ...project, target_date: "2026-11-03" }]);
  await render();
  await applyFilters("Due Date", "Completion Status", "Assigned To", "Status", "Project");
  expect(rowNames()).toEqual([expect.stringContaining("Website Builder")]);
  expect(host.querySelector('button[aria-label="Filter (5 active)"]')).not.toBeNull();
});

it("includes newly available organisations and distinguishes personal workspace projects", async () => {
  state.workspaces.private = {
    id: "private-workspace",
    slug: "private-workspace",
    name: "Personal",
    role: 20,
    is_personal: true,
    created_at: "2026-01-01",
  };
  await render();
  await applyFilters("Team");
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  await render();
  await openFilters();
  expect(checkbox("Team")?.checked).toBe(false);
  expect(checkbox("Other organisation")?.checked).toBe(true);
  expect(checkbox("Personal (organisation)")?.checked).toBe(true);
});

it("expands search from its icon, searches task names and clears a no-match search", async () => {
  await render();
  expect(host.querySelector('[aria-label="Search tasks"]')).toBeNull();
  await click("Open search");
  const input = host.querySelector<HTMLInputElement>('[aria-label="Search tasks"]');
  expect(document.activeElement).toBe(input);
  expect(input?.placeholder).toBe("Search Task Name");
  expect(input?.closest("label")?.classList.contains("bg-white")).toBe(true);
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  await act(() => {
    setter?.call(input, "unmatched");
    input?.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(host.textContent).toContain("No matching tasks");
  await click("Clear filters");
  expect(host.querySelectorAll("tbody td:first-child:not([colspan])")).toHaveLength(2);
  await act(() =>
    host
      .querySelector('[aria-label="Search tasks"]')
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(host.querySelector('[aria-label="Search tasks"]')).toBeNull();
  expect(host.querySelector('[aria-label="Open search"]')).not.toBeNull();
});

async function openBoard() {
  await render();
  const tab = Array.from(host.querySelectorAll('[role="tab"]')).find((item) => item.textContent === "Board");
  await act(() => (tab as HTMLButtonElement | undefined)?.click());
}
function column(label: string) {
  return host.querySelector<HTMLElement>(`section[aria-label="${label}"]`);
}
async function drag(name: string, target: string) {
  const card = host.querySelector<HTMLButtonElement>(`section button[aria-label="${name}"]`);
  const dataTransfer = { setData: vi.fn(), effectAllowed: "", dropEffect: "" };
  const fire = async (element: Element | null, type: string) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    await act(() => element?.dispatchEvent(event));
  };
  await fire(card, "dragstart");
  await fire(column(target), "dragover");
  await fire(column(target), "drop");
}

it("shows fixed date groups on the board, including empty groups", async () => {
  await openBoard();
  expect(host.querySelector("table")).toBeNull();
  expect(Array.from(host.querySelectorAll("section h3")).map((item) => item.textContent)).toEqual([
    "Overdue",
    "Due Today",
    "Due Soon",
    "Later",
    "No Due Date",
  ]);
  expect(column("No Due Date")?.textContent).toContain("Buy supplies");
  expect(column("Due Today")?.textContent).toContain("Website Builder");
  expect(column("Due Today")?.textContent).toContain("Due today");
  expect(column("Due Today")?.textContent).toContain("Website Redesign");
  expect(column("Due Soon")?.querySelector("header")?.textContent).toContain("0");
  expect(
    column("Due Soon")?.querySelector('[aria-label="Add task in Due Soon"]')?.getAttribute("data-appearance")
  ).toBe("inline");
  expect(
    column("Due Today")?.querySelector('[aria-label="Add task in Due Today"]')?.getAttribute("data-appearance")
  ).toBe("link");
  expect(column("No Due Date")?.querySelector("header")?.lastElementChild?.textContent).toBe("1");
  expect(host.textContent).not.toContain("Add Stage");
  expect(column("Due Today")?.querySelector('[aria-label="Add task in Due Today"]')?.getAttribute("data-due")).toBe(
    "2026-10-31"
  );
  expect(column("No Due Date")?.querySelector('[aria-label="Add task in No Due Date"]')?.getAttribute("data-due")).toBe(
    "none"
  );
  await click("Website Builder");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("assigned");
});

it("shows project counts and expands subtasks with priority and completion", async () => {
  state.assigned.mockResolvedValue([
    { ...project, priority: "high", attachment_count: 2, comment_count: 1, subtask_count: 2 },
  ]);
  state.subtasks.mockResolvedValue([
    { id: "child-a", name: "Build homepage", priority: "high", state_group: "started" },
    { id: "child-b", name: "Plan structure", priority: "low", state_group: "completed" },
  ]);
  await openBoard();
  const card = column("Due Today");
  expect(card?.textContent).toContain("High");
  expect(card?.textContent).toContain("On Track");
  expect(card?.querySelector('[aria-label="2 attachments"]')).not.toBeNull();
  expect(card?.querySelector('[aria-label="1 comments"]')).not.toBeNull();
  expect(card?.querySelector('[aria-label="2 subtasks"]')).not.toBeNull();
  await click("Expand subtasks for Website Builder");
  expect(card?.textContent).toContain("Build homepage");
  expect(card?.querySelector<HTMLInputElement>('[aria-label="Reopen Plan structure"]')?.checked).toBe(true);
  const checkbox = card?.querySelector<HTMLInputElement>('[aria-label="Complete Build homepage"]');
  await act(() => checkbox?.click());
  expect(state.patch).toHaveBeenCalledWith("team", "project", "child-a", { state_id: "done" });
  await click("Collapse subtasks for Website Builder");
  expect(card?.textContent).not.toContain("Build homepage");
});

it("completes and reopens a board subtask", async () => {
  state.assigned.mockResolvedValue([{ ...project, subtask_count: 1 }]);
  let stateGroup = "started";
  state.subtasks.mockImplementation(async () => [
    { id: "child", name: "Build homepage", priority: "none", state_group: stateGroup },
  ]);
  state.patch.mockImplementation(async (_slug: string, _project: string, _id: string, data: { state_id: string }) => {
    stateGroup = data.state_id === "done" ? "completed" : "unstarted";
  });
  await openBoard();
  await click("Expand subtasks for Website Builder");
  await act(() => host.querySelector<HTMLInputElement>('[aria-label="Complete Build homepage"]')?.click());
  expect(state.patch).toHaveBeenLastCalledWith("team", "project", "child", { state_id: "done" });
  expect(host.querySelector<HTMLInputElement>('[aria-label="Reopen Build homepage"]')?.checked).toBe(true);
  await act(() => host.querySelector<HTMLInputElement>('[aria-label="Reopen Build homepage"]')?.click());
  expect(state.patch).toHaveBeenLastCalledWith("team", "project", "child", { state_id: "todo" });
  expect(host.querySelector<HTMLInputElement>('[aria-label="Complete Build homepage"]')?.checked).toBe(false);
});

it("creates a subtask for the correct project and reports failures", async () => {
  state.assigned.mockResolvedValue([{ ...project, subtask_count: 0 }]);
  state.createIssue.mockRejectedValueOnce(new Error("network"));
  await openBoard();
  await click("+ Add subtask");
  const input = host.querySelector<HTMLInputElement>('[aria-label="New subtask for Website Builder"]');
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "Draft copy");
    input?.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await click("Save");
  expect(state.createIssue).toHaveBeenCalledWith("team", "project", { name: "Draft copy", parent_id: "assigned" });
  expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error", title: "Could not save subtask" }));
  expect(host.querySelector('[aria-label="New subtask for Website Builder"]')).not.toBeNull();
  await click("Save");
  expect(state.createIssue).toHaveBeenCalledTimes(2);
  expect(host.querySelector('[aria-label="New subtask for Website Builder"]')).toBeNull();
});

it("keeps guest subtasks read-only on the board", async () => {
  state.assigned.mockResolvedValue([{ ...project, project_role: 5, subtask_count: 1 }]);
  state.subtasks.mockResolvedValue([{ id: "child", name: "Child", priority: "none", state_group: "started" }]);
  await openBoard();
  await click("Expand subtasks for Website Builder");
  expect(host.querySelector<HTMLInputElement>('[aria-label="Complete Child"]')?.disabled).toBe(true);
  expect(column("Due Today")?.textContent).not.toContain("Add subtask");
});

it("reports when a project has no completion state", async () => {
  state.assigned.mockResolvedValue([{ ...project, completed_state_id: null, subtask_count: 1 }]);
  state.subtasks.mockResolvedValue([{ id: "child", name: "Child", priority: "none", state_group: "started" }]);
  await openBoard();
  await click("Expand subtasks for Website Builder");
  await act(() => host.querySelector<HTMLInputElement>('[aria-label="Complete Child"]')?.click());
  expect(state.patch).not.toHaveBeenCalled();
  expect(state.toast).toHaveBeenCalledWith(
    expect.objectContaining({ type: "error", title: "Could not update subtask" })
  );
});

it("sorts board cards within their fixed date groups", async () => {
  state.assigned.mockResolvedValue([
    { ...project, id: "z", name: "Zebra" },
    { ...project, id: "a", name: "Apple" },
  ]);
  await openBoard();
  await click("Sort");
  const choice = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
    (item) => item.textContent?.trim() === "Name (A–Z)"
  );
  await act(() => choice?.click());
  const cards = column("Due Today")?.querySelectorAll("article > button[aria-label]");
  expect(Array.from(cards ?? []).map((card) => card.getAttribute("aria-label"))).toEqual(["Apple", "Zebra"]);
});

it("reschedules project and personal tasks when dropped into date groups", async () => {
  await openBoard();
  await drag("Website Builder", "Overdue");
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { target_date: "2026-10-30" });
  await drag("Website Builder", "Later");
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { target_date: "2026-11-04" });
  await drag("Website Builder", "No Due Date");
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", { target_date: null });
  await drag("Buy supplies", "Due Today");
  expect(state.update).toHaveBeenCalledWith("team", "private", { target_date: "2026-10-31" });
  await drag("Buy supplies", "Due Soon");
  expect(state.update).toHaveBeenCalledWith("team", "private", { target_date: "2026-11-01" });
});

it("refreshes the new date group on both board and list after a drop", async () => {
  state.patch.mockImplementation(
    async (_slug: string, _project: string, _id: string, data: { target_date: string }) => {
      state.assigned.mockResolvedValue([{ ...project, target_date: data.target_date }]);
    }
  );
  await openBoard();
  await drag("Website Builder", "Later");
  expect(column("Later")?.textContent).toContain("Website Builder");
  expect(column("Due Today")?.textContent).not.toContain("Website Builder");
  const tab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((item) => item.textContent === "List");
  await act(() => tab?.click());
  expect(host.querySelector('tbody[aria-label="Later"]')?.textContent).toContain("Website Builder");
});

it("rejects a drop before the start date without updating the task", async () => {
  state.assigned.mockResolvedValue([{ ...project, start_date: "2026-10-31" }]);
  await openBoard();
  await drag("Website Builder", "Overdue");
  expect(state.patch).not.toHaveBeenCalled();
  expect(state.toast).toHaveBeenCalledWith(
    expect.objectContaining({ type: "error", message: "Due date must be on or after the task's start date." })
  );
});

it("keeps guest project tasks clickable but not draggable", async () => {
  state.assigned.mockResolvedValue([{ ...project, project_role: 5 }]);
  await openBoard();
  const card = host.querySelector<HTMLButtonElement>('section button[aria-label="Website Builder"]');
  expect(card?.draggable).toBe(false);
  await drag("Website Builder", "Later");
  expect(state.patch).not.toHaveBeenCalled();
  await click("Website Builder");
  expect(state.peek).toHaveBeenCalledWith({ workspaceSlug: "team", projectId: "project", issueId: "assigned" });
});

it("applies filters to the board", async () => {
  await openBoard();
  await applyFilters("Personal");
  expect(column("No Due Date")?.textContent).not.toContain("Buy supplies");
  expect(column("Due Today")?.textContent).toContain("Website Builder");
});

async function openCalendar() {
  await render();
  const tab = Array.from(host.querySelectorAll('[role="tab"]')).find((item) => item.textContent === "Task Calendar");
  await act(() => (tab as HTMLButtonElement | undefined)?.click());
}
function day(label: string) {
  return host.querySelector<HTMLElement>(`[aria-label="${label}"]`);
}

it("shows dated tasks on a Monday-first month calendar and opens them", async () => {
  await openCalendar();
  const calendar = host.querySelector('section[aria-label="Task calendar"]');
  expect(calendar?.textContent).toContain("October 2026");
  expect(Array.from(calendar?.querySelectorAll(".uppercase") ?? []).map((item) => item.textContent)).toEqual([
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
    "Sun",
  ]);
  expect(day("Friday, 30 October 2026")?.textContent).toContain("Website Builder");
  expect(day("Saturday, 31 October 2026")?.textContent).toContain("Website Builder");
  expect(day("Thursday, 29 October 2026")?.textContent).not.toContain("Website Builder");
  expect(calendar?.textContent).toContain("1 task without dates");
  const chip = day("Saturday, 31 October 2026")?.querySelector<HTMLButtonElement>('button[title="Website Builder"]');
  await act(() => chip?.click());
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("assigned");
});

it("navigates calendar periods and returns to today", async () => {
  await openCalendar();
  await click("Next period");
  expect(host.textContent).toContain("November 2026");
  await click("Today");
  expect(host.textContent).toContain("October 2026");
  await click("Week");
  expect(host.querySelectorAll('section[aria-label="Task calendar"] [aria-label$="2026"]')).toHaveLength(7);
  await click("Day");
  expect(day("Saturday, 31 October 2026")?.textContent).toContain("Website Builder");
});

it("shows filtered tasks on the timeline tab and saves rescheduled dates", async () => {
  await render();
  const tab = Array.from(host.querySelectorAll('[role="tab"]')).find((item) => item.textContent === "Timeline");
  await act(() => (tab as HTMLButtonElement | undefined)?.click());
  expect(host.querySelector('section[aria-label="Task timeline"]')).not.toBeNull();
  expect(host.querySelector("table")).toBeNull();
  await click("Reschedule Website Builder");
  expect(state.patch).toHaveBeenCalledWith("team", "project", "assigned", {
    start_date: "2026-11-02",
    target_date: "2026-11-05",
  });
  await click("Reschedule Buy supplies");
  expect(state.update).toHaveBeenCalledWith("team", "private", {
    start_date: "2026-11-02",
    target_date: "2026-11-05",
  });
  expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "success", title: "Task rescheduled" }));
  await applyFilters("Team");
  expect(host.querySelector('section[aria-label="Task timeline"]')?.textContent).not.toContain("Website Builder");
});

const fileBase = {
  size: 10,
  created_at: "2026-10-31T10:00:00Z",
  created_by_name: "Pranav Prashar",
  issue_id: "assigned",
  issue_name: "Website Builder",
  sequence_id: 1,
  project_id: "project",
  project_identifier: "WEB",
  state_group: "started" as const,
};
it("loads files for tasks from their source organisations", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.assigned.mockImplementation(async (slug: string) =>
    slug === "other" ? [{ ...project, name: "Other task" }] : [project]
  );
  state.files.mockImplementation(async (slug: string) => [
    { ...fileBase, id: "same", kind: "link", name: `${slug} file`, mime_type: "", url: "https://example.com" },
  ]);
  await render();
  await click("Files");
  const section = host.querySelector('section[aria-label="Task files"]');
  expect(section?.querySelectorAll("article")).toHaveLength(2);
  expect(section?.textContent).toContain("team file");
  expect(section?.textContent).toContain("other file");
  const other = [...(section?.querySelectorAll("article") ?? [])].find((item) =>
    item.textContent?.includes("other file")
  );
  await act(() => other?.querySelector("button")?.click());
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-workspace")).toBe("other");
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("assigned");
});

it("reports and retries a file loading failure in any organisation", async () => {
  state.workspaces.other = {
    id: "other",
    slug: "other",
    name: "Other organisation",
    role: 20,
    is_personal: false,
    created_at: "2026-01-01",
  };
  state.files.mockImplementation(async (slug: string) => {
    if (slug === "other") throw new Error("offline");
    return [];
  });
  await render();
  await click("Files");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not load files");
  state.files.mockResolvedValue([]);
  await click("Retry");
  expect(host.querySelector('section[aria-label="Task files"]')?.textContent).toContain("No files or links yet");
});

it("shows task attachments and links on the files tab with type filters and search", async () => {
  state.files.mockResolvedValue([
    { ...fileBase, id: "img", kind: "attachment", name: "image.png", mime_type: "image/png", url: "/api/assets/img/" },
    { ...fileBase, id: "zip", kind: "attachment", name: "Images.zip", mime_type: "application/zip", url: "/api/z/" },
    {
      ...fileBase,
      id: "figma",
      kind: "link",
      name: "https://www.figma.com/design/abc",
      mime_type: "",
      url: "https://www.figma.com/design/abc",
    },
    { ...fileBase, id: "bad", kind: "link", name: "Unsafe", mime_type: "", url: "javascript:alert(1)" },
    { ...fileBase, id: "other", kind: "link", name: "Not mine", mime_type: "", url: "https://x.com", issue_id: "gone" },
  ]);
  await render();
  const tab = Array.from(host.querySelectorAll('[role="tab"]')).find((item) => item.textContent === "Files");
  await act(() => (tab as HTMLButtonElement | undefined)?.click());
  const section = () => host.querySelector<HTMLElement>('section[aria-label="Task files"]');
  expect(section()?.querySelectorAll("article")).toHaveLength(4);
  expect(section()?.textContent).not.toContain("Not mine");
  expect(section()?.querySelector("img")?.getAttribute("alt")).toBe("image.png");
  const unsafe = Array.from(section()?.querySelectorAll("a") ?? []).find((link) => link.textContent === "Unsafe");
  expect(unsafe?.getAttribute("href")).toBe("https://alert(1)");
  expect(unsafe?.getAttribute("rel")).toBe("noopener noreferrer");

  await click("Images");
  expect(section()?.querySelectorAll("article")).toHaveLength(1);
  await click("Links");
  expect(section()?.querySelectorAll("article")).toHaveLength(2);
  await click("Documents");
  expect(section()?.textContent).toContain("Images.zip");
  expect(section()?.querySelectorAll("article")).toHaveLength(1);
  await click("All");

  await click("Open search");
  const input = host.querySelector<HTMLInputElement>('[aria-label="Search tasks"]');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  await act(() => {
    setter?.call(input, "figma");
    input?.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(section()?.querySelectorAll("article")).toHaveLength(1);

  const openTask = section()?.querySelector<HTMLButtonElement>('button[title="Open WEB-1"]');
  await act(() => openTask?.click());
  expect(host.querySelector('[role="dialog"]')?.getAttribute("data-issue")).toBe("assigned");

  await act(() =>
    host
      .querySelector('[aria-label="Search tasks"]')
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(section()?.querySelectorAll("article")).toHaveLength(4);
  await applyFilters("Team");
  expect(section()?.textContent).toContain("No files match your filters.");
});

it("explains when no task has files yet", async () => {
  await render();
  const tab = Array.from(host.querySelectorAll('[role="tab"]')).find((item) => item.textContent === "Files");
  await act(() => (tab as HTMLButtonElement | undefined)?.click());
  expect(host.textContent).toContain("No files or links yet.");
});
