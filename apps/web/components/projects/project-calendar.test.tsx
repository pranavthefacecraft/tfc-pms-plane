/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TProjectListTask, TProjectTaskList } from "@/services/project/project-task-list.service";
import { ProjectCalendar, projectCalendarRows } from "./project-calendar";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  fetchSections: vi.fn(),
  sections: [{ id: "s1", name: "To Do", sort_order: 1 }],
  setPeekIssue: vi.fn(),
  canEdit: true,
}));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@plane/blocks/toast", () => ({ setToast: vi.fn() }));
vi.mock("@/services/project/project-task-list.service", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ProjectTaskListService: class {
    list = mocks.list;
  },
}));
vi.mock("@/services/issue/issue.service", () => ({
  IssueService: class {
    patchIssue = vi.fn();
  },
}));
vi.mock("@/hooks/store/use-project-section", () => ({
  useProjectSection: () => ({ fetch: mocks.fetchSections, getSections: () => mocks.sections, create: vi.fn() }),
}));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({ data: { id: "me", user_timezone: "UTC" } }),
  useUserPermissions: () => ({ allowPermissions: () => mocks.canEdit }),
}));
vi.mock("@/hooks/use-current-time", () => ({
  useCurrentTime: () => ({ currentTime: new Date("2026-11-03T12:00:00Z") }),
}));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ peekIssue: undefined, setPeekIssue: mocks.setPeekIssue }),
}));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({ getUserDetails: () => ({ display_name: "Maya Patel" }) }),
}));
vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({ getProjectById: () => ({ name: "Website Redesign" }) }),
}));
vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => ({ getWorkspaceBySlug: () => ({ name: "Team Space" }) }),
}));
vi.mock("@/components/issues/peek-overview", () => ({ IssuePeekOverview: () => null }));
vi.mock("@/components/issues/create-task-entry", () => ({
  CreateTaskEntry: ({ isOpen, data }: { isOpen: boolean; data: Record<string, unknown> }) =>
    isOpen ? <div data-testid="create-modal">{JSON.stringify(data)}</div> : null,
}));
vi.mock("./project-list-filters", () => ({ ProjectListFilters: () => <button type="button">Filter</button> }));

const task = (patch: Partial<TProjectListTask>): TProjectListTask => ({
  id: "t1",
  name: "Task",
  sequence_id: 1,
  priority: "none",
  start_date: null,
  target_date: null,
  state_id: "todo",
  state_group: "unstarted",
  parent_id: null,
  section_id: "s1",
  comment_count: 0,
  assignee_ids: [],
  ...patch,
});
const TASKS = [
  task({ id: "t1", name: "Wireframes", start_date: "2026-11-02", target_date: "2026-11-04", assignee_ids: ["me"] }),
  task({ id: "t2", name: "Launch", target_date: "2026-11-10", state_group: "completed", state_id: "done" }),
  task({ id: "t3", name: "Someday" }),
];
const RESPONSE: TProjectTaskList = {
  project_identifier: "WEB",
  completed_state_id: "done",
  default_state_id: "todo",
  truncated: false,
  results: TASKS,
};

describe("projectCalendarRows", () => {
  it("maps every grouped task to a calendar row with its dates and completion", () => {
    const rows = projectCalendarRows([{ key: "s1", sectionId: "s1", name: "To Do", tasks: TASKS }]);
    expect(rows.map(({ key, due, completed, project }) => [key, due, completed, project.start_date])).toEqual([
      ["t1", "2026-11-04", false, "2026-11-02"],
      ["t2", "2026-11-10", true, null],
      ["t3", null, false, null],
    ]);
  });
});

describe("ProjectCalendar", () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canEdit = true;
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
    mocks.list.mockResolvedValue(RESPONSE);
    mocks.fetchSections.mockResolvedValue(mocks.sections);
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

  async function render() {
    await act(async () => {
      root.render(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
          <ProjectCalendar workspaceSlug="acme" projectId="p1" />
        </SWRConfig>
      );
    });
  }
  const day = (label: string) => host.querySelector(`[aria-label="${label}"]`) as HTMLElement;
  const button = (label: string) =>
    [...host.querySelectorAll("button")].find(
      (node) => node.textContent?.trim() === label || node.getAttribute("aria-label") === label
    ) as HTMLButtonElement;

  it("shows the List/Board toolbar and a Week hour grid with tasks in the All day row", async () => {
    await render();
    expect(button("Add task")).toBeDefined();
    expect(button("Filter")).toBeDefined();
    expect(button("Sort")).toBeDefined();
    expect(button("Open search")).toBeDefined();
    expect(host.querySelector('input[aria-label="Search tasks"]')).toBeNull();
    expect(button("Week").getAttribute("aria-pressed")).toBe("true");
    expect(host.textContent).toContain("Nov 2–8, 2026");
    expect(host.textContent).toContain("UTC");
    expect(host.textContent).toContain("All day");
    for (const hour of ["9 AM", "12 PM", "4 PM"]) expect(host.textContent).toContain(hour);
    for (const date of ["Monday, 2 November 2026", "Tuesday, 3 November 2026", "Wednesday, 4 November 2026"])
      expect(day(date).textContent).toContain("Wireframes");
    expect(day("Thursday, 5 November 2026").textContent).not.toContain("Wireframes");
    expect(host.textContent).toContain("Project tasks");
    expect(host.textContent).toContain("Completed");
    expect(host.textContent).toContain("1 task without dates are only shown in List and Board.");
  });

  it("slides the view highlight on hover without changing the selected view", async () => {
    await render();
    const group = host.querySelector('[aria-label="Calendar view"]')!;
    const highlight = group.querySelector<HTMLElement>("[data-calendar-hover]")!;
    expect(highlight.style.transform).toBe("translateX(100%)");
    await act(() => button("Month").dispatchEvent(new MouseEvent("mouseover", { bubbles: true })));
    expect(highlight.style.transform).toBe("translateX(200%)");
    expect(button("Week").getAttribute("aria-pressed")).toBe("true");
    await act(() => button("Month").dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: host })));
    expect(highlight.style.transform).toBe("translateX(100%)");
  });

  it("sorts and searches tasks within the calendar", async () => {
    mocks.list.mockResolvedValue({
      ...RESPONSE,
      results: [TASKS[0], task({ id: "alpha", name: "Alpha", target_date: "2026-11-03" })],
    });
    await render();
    const names = () =>
      [
        ...day("Tuesday, 3 November 2026").querySelectorAll<HTMLButtonElement>(
          'button[aria-label]:not([aria-label^="Add task"])'
        ),
      ].map((item) => item.getAttribute("aria-label"));
    expect(names()).toEqual(["Wireframes", "Alpha"]);
    await act(async () => button("Sort").click());
    const option = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.textContent?.trim() === "Name (A–Z)"
    )!;
    await act(async () => option.click());
    expect(names()).toEqual(["Alpha", "Wireframes"]);
    await act(() => button("Open search").click());
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Search tasks"]')!;
    expect(document.activeElement).toBe(input);
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(() => {
      setValue.call(input, "wire");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(names()).toEqual(["Wireframes"]);
    await act(() => input.blur());
    expect(host.querySelector<HTMLInputElement>('input[aria-label="Search tasks"]')?.value).toBe("wire");
    await act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(button("Open search")).toBeDefined();
    expect(names()).toEqual(["Alpha", "Wireframes"]);
  });

  it("collapses an empty search on blur", async () => {
    await render();
    await act(() => button("Open search").click());
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Search tasks"]')!;
    expect(document.activeElement).toBe(input);
    await act(() => input.blur());
    expect(button("Open search")).toBeDefined();
  });

  it("shows task details on keyboard focus and highlights today in month view", async () => {
    await render();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    await act(() => button("Wireframes").focus());
    const tooltip = document.querySelector('[role="tooltip"]');
    expect(tooltip).not.toBeNull();
    expect(button("Wireframes").getAttribute("aria-describedby")).toBe(tooltip?.id);
    expect(tooltip?.textContent).toContain("Due Wed, Nov 4, 2026");
    expect(tooltip?.textContent).toContain("Team Space");
    expect(tooltip?.textContent).toContain("Website Redesign");
    expect(tooltip?.querySelector('[aria-label="Maya Patel"]')).not.toBeNull();
    await act(() => button("Month").click());
    expect(day("Tuesday, 3 November 2026").querySelector(".bg-\\[\\#135DDD\\]")?.textContent).toBe("3");
  });

  it("switches to the Day and Month views", async () => {
    await render();
    await act(async () => button("Day").click());
    expect(host.textContent).toContain("Tuesday, November 3");
    expect(day("Tuesday, 3 November 2026").textContent).toContain("Wireframes");
    await act(async () => button("Month").click());
    expect(host.textContent).toContain("November 2026");
    expect(day("Tuesday, 10 November 2026").querySelector('[aria-label="Completed"]')).not.toBeNull();
    await act(async () => button("Next period").click());
    expect(host.textContent).toContain("December 2026");
  });

  it.each([
    ["Day", "Sat, Oct 31, 2026"],
    ["Week", "Oct 26 – Nov 1, 2026"],
    ["Month", "October 2026"],
  ])("selects a date without changing the %s view", async (view, period) => {
    await render();
    await act(() => button(view).click());
    await act(() => button("Choose calendar date").click());
    const popup = document.querySelector('[role="dialog"][aria-label="Choose calendar date"]')!;
    const date = popup.querySelector<HTMLButtonElement>('[data-day="2026-10-31"] button')!;
    expect(date).not.toBeNull();
    await act(() => date.click());
    expect(button("Choose calendar date").getAttribute("aria-expanded")).toBe("false");
    expect(button("Choose calendar date").textContent).toBe(period);
    expect(button(view).getAttribute("aria-pressed")).toBe("true");
    expect(day("Saturday, 31 October 2026")).not.toBeNull();
  });

  it("opens a task in the peek view and adds a task due on a chosen day", async () => {
    await render();
    await act(async () => button("Wireframes").click());
    expect(mocks.setPeekIssue).toHaveBeenCalledWith({ workspaceSlug: "acme", projectId: "p1", issueId: "t1" });
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Add task on 5 November 2026"]')!.click());
    expect(JSON.parse(host.querySelector('[data-testid="create-modal"]')!.textContent!)).toEqual({
      project_id: "p1",
      target_date: "2026-11-05",
    });
  });

  it("is read-only for guests", async () => {
    mocks.canEdit = false;
    await render();
    expect(button("Add task")).toBeUndefined();
    expect(host.querySelector('[aria-label^="Add task on"]')).toBeNull();
  });
});
