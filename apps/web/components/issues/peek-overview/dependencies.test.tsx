import { act } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PeekOverviewDependencies } from "./dependencies";

const state = vi.hoisted(() => ({ search: vi.fn(), create: vi.fn() }));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: () => "Dependencies" }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    createRelation: state.create,
    relation: {
      getRelationByIssueIdRelationType: (_: string, type: string) =>
        type === "blocked_by" ? ["prerequisite"] : ["waiting"],
    },
  }),
}));
vi.mock("../issue-detail/relation-select", () => ({ IssueRelationSelect: () => null }));
vi.mock("@/services/project", () => ({
  ProjectService: class {
    projectIssuesSearch = state.search;
  },
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  Reflect.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  state.create.mockResolvedValue([]);
  state.search.mockImplementation(async (_slug, _project, params: { search: string }) =>
    [
      { id: "task", name: "Current task", project_id: "project", project__name: "Website Redesign" },
      { id: "prerequisite", name: "Existing prerequisite", project_id: "project", project__name: "Website Redesign" },
      { id: "waiting", name: "Existing waiting task", project_id: "project", project__name: "Website Redesign" },
      {
        id: "wireframes",
        name: "Prepare Homepage Wireframes",
        project_id: "project",
        project__name: "Website Redesign",
      },
      { id: "copy", name: "Write copy", project_id: "other", project__name: "Content" },
    ].filter((task) => task.name.toLowerCase().includes(params.search.toLowerCase()))
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  if (animationsDescriptor) Reflect.defineProperty(Element.prototype, "getAnimations", animationsDescriptor);
  else Reflect.deleteProperty(Element.prototype, "getAnimations");
});
const popup = () => document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Add Dependency"]')!;
const radio = (label: string) =>
  [...popup().querySelectorAll("label")].find((item) => item.textContent === label)!.querySelector("input")!;
const add = () => [...popup().querySelectorAll("button")].find((item) => item.textContent === "Add dependency")!;
async function render(disabled = false) {
  await act(async () =>
    root.render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <PeekOverviewDependencies workspaceSlug="workspace" projectId="project" issueId="task" disabled={disabled} />
      </SWRConfig>
    )
  );
}
async function open() {
  await act(async () => host.querySelector<HTMLButtonElement>("button")!.click());
}
async function typeSearch(value: string) {
  await act(async () => {
    const input = popup().querySelector<HTMLInputElement>('[aria-label="Search tasks"]')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function searchFor(value: string) {
  await typeSearch(value);
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(state.search).toHaveBeenLastCalledWith(
      "workspace",
      "project",
      expect.objectContaining({ search: value.trim() })
    );
  });
}

it("searches project-grouped tasks, excludes self and existing links, and saves the chosen direction immediately", async () => {
  await render();
  expect(host.querySelector("button")?.nextElementSibling?.textContent).toBe("Waiting for 1 linked task");
  await open();
  expect(popup().textContent).toContain("Blocked by: this task waits.");
  expect(radio("Blocked by").checked).toBe(true);
  expect(add().disabled).toBe(true);
  expect(state.search).not.toHaveBeenCalled();
  expect(popup().textContent).not.toContain("Website Redesign");
  await searchFor("i");
  expect(popup().textContent).toContain("Website Redesign");
  expect(popup().textContent).toContain("Content");
  expect(popup().textContent).not.toContain("Current task");
  expect(popup().textContent).not.toContain("Existing prerequisite");
  expect(popup().textContent).not.toContain("Existing waiting task");
  await searchFor("Wireframes");
  expect(state.search).toHaveBeenLastCalledWith("workspace", "project", {
    search: "Wireframes",
    workspace_search: true,
    issue_relation: true,
    issue_id: "task",
  });
  expect(popup().textContent).not.toContain("Write copy");
  await act(async () => radio("Blocking").click());
  await act(async () => radio("Prepare Homepage Wireframes").click());
  expect(state.create).not.toHaveBeenCalled();
  await act(async () => add().click());
  expect(state.create).toHaveBeenCalledExactlyOnceWith("workspace", "project", "task", "blocking", ["wireframes"]);
});

it("keeps blank searches empty and clears stale results and selection as soon as the query changes", async () => {
  await render();
  await open();
  vi.useFakeTimers();
  await typeSearch("   ");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(350);
  });
  expect(state.search).not.toHaveBeenCalled();
  expect(popup().querySelector('[role="status"]')).toBeNull();
  expect(popup().querySelectorAll('input[type="radio"]')).toHaveLength(2);
  await typeSearch("Wireframes");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(350);
  });
  await act(async () => radio("Prepare Homepage Wireframes").click());
  expect(add().disabled).toBe(false);
  await typeSearch("copy");
  expect(popup().textContent).not.toContain("Prepare Homepage Wireframes");
  expect(add().disabled).toBe(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(350);
  });
  expect(popup().textContent).toContain("Write copy");
  await typeSearch("");
  expect(popup().textContent).not.toContain("Write copy");
  expect(popup().querySelector('[role="status"]')).toBeNull();
  expect(add().disabled).toBe(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(350);
  });
  expect(state.search).toHaveBeenCalledTimes(2);
});

it("shows failed searches explicitly and lets the user retry", async () => {
  state.search.mockRejectedValueOnce(new Error("offline"));
  await render();
  await open();
  await searchFor("Wireframes");
  expect(popup().querySelector('[role="alert"]')?.textContent).toContain("Tasks could not be loaded");
  expect(add().disabled).toBe(true);
  await act(async () => [...popup().querySelectorAll("button")].find((item) => item.textContent === "Retry")!.click());
  expect(radio("Prepare Homepage Wireframes")).not.toBeNull();
  expect(state.search).toHaveBeenCalledTimes(2);
});

it("preserves the selection when saving fails and supports retrying without dismissing the popup", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  state.create.mockRejectedValueOnce(new Error("offline"));
  await render();
  await open();
  await searchFor("Wireframes");
  await act(async () => radio("Prepare Homepage Wireframes").click());
  await act(async () => add().click());
  expect(popup().querySelector('[role="alert"]')?.textContent).toContain("Could not add the dependency");
  expect(error).toHaveBeenCalledWith("Could not add task dependency", expect.any(Error));
  expect(radio("Prepare Homepage Wireframes").checked).toBe(true);
  await act(async () => add().click());
  expect(state.create).toHaveBeenCalledTimes(2);
  expect(state.create).toHaveBeenLastCalledWith("workspace", "project", "task", "blocked_by", ["wireframes"]);
});

it("does not offer dependency editing for a read-only task", async () => {
  await render(true);
  expect(host.querySelector("button")).toBeNull();
  expect(state.search).not.toHaveBeenCalled();
  expect(state.create).not.toHaveBeenCalled();
});
