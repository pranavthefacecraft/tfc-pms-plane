import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { MySubtasks, MyTaskCounts } from "./my-task-counts";
import { MyTasksList } from "./my-tasks-list";

const state = vi.hoisted(() => ({
  data: undefined as { id: string; name: string }[] | undefined,
  error: false,
  mutate: vi.fn(),
}));
vi.mock("swr", () => ({ default: () => state, useSWRConfig: () => ({ mutate: state.mutate }) }));
vi.mock("@/services/workspace-my-tasks.service", () => ({
  MyTasksService: class {
    subtasks = vi.fn();
  },
}));
vi.mock("@plane/blocks/toast", () => ({ setToast: vi.fn() }));
vi.mock("@/components/projects/custom-fields/service", () => ({ customFields: {} }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ peekIssue: undefined, setPeekIssue: vi.fn() }),
}));
vi.mock("@/hooks/store/user", () => ({
  useUserPermissions: () => ({ fetchUserWorkspaceInfo: vi.fn(), fetchUserProjectPermissions: vi.fn() }),
  useUserProfile: () => ({ data: undefined }),
}));
vi.mock("@/services/issue/issue.service", () => ({
  IssueService: class {
    patchIssue = vi.fn();
  },
}));
vi.mock("@/services/personal-task.service", () => ({ personalTaskService: {}, personalTaskError: vi.fn() }));
vi.mock("@/services/project/project-task-list.service", () => ({ projectTaskListKey: vi.fn() }));
vi.mock("./my-tasks-properties", () => ({
  TaskAssigneesCell: () => null,
  TaskDueDateCell: () => null,
  TaskPriorityCell: () => null,
  TaskStatusCell: () => null,
}));
vi.mock("./personal-task-dialog", () => ({ PersonalTaskDialog: () => null }));
vi.mock("./create-task-button", () => ({ ProfileCreateTaskButton: () => null }));

const task = {
  key: "team:project:parent",
  name: "Parent",
  organization: { slug: "team" },
  project: { id: "parent", project_id: "project", attachment_count: 2, comment_count: 1, subtask_count: 3 },
} as Extract<TProfileTask, { project: object }>;
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  state.data = undefined;
  state.error = false;
  state.mutate.mockReset();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("shows only real nonzero counts as noninteractive indicators", async () => {
  await act(() => root.render(<MyTaskCounts task={task} />));
  expect(host.querySelector('[aria-label="2 attachments"]')).not.toBeNull();
  expect(host.querySelector('[aria-label="1 comments"]')).not.toBeNull();
  expect(host.querySelector('[aria-label="3 subtasks"]')).not.toBeNull();
  expect(host.querySelector("button")).toBeNull();
  await act(() =>
    root.render(
      <MyTaskCounts
        task={{ ...task, project: { ...task.project, attachment_count: 0, comment_count: 0, subtask_count: 0 } }}
      />
    )
  );
  expect(host.textContent).toBe("");
  await act(() =>
    root.render(<MyTaskCounts task={{ ...task, project: undefined, personal: { id: "personal" } } as TProfileTask} />)
  );
  expect(host.textContent).toBe("");
});

it("places the accessible chevron before completion, reserving its space for tasks without subtasks", async () => {
  const noChildren = {
    ...task,
    key: "team:project:other",
    name: "Other",
    project: { ...task.project, id: "other", subtask_count: 0 },
  };
  await act(() =>
    root.render(
      <MyTasksList
        rows={[task, noChildren]}
        today="2026-12-15"
        workspaceSlug="team"
        userId="user"
        canCreate={false}
        busy={new Set()}
        filtered={false}
        reset={vi.fn()}
        toggle={vi.fn()}
        refresh={vi.fn()}
        onMove={vi.fn()}
        onOpen={vi.fn()}
        manualOrder
      />
    )
  );
  const expand = host.querySelector<HTMLButtonElement>('[aria-label="Expand subtasks for Parent"]')!;
  const complete = host.querySelector('[aria-label="Complete Parent"]')!;
  expect(expand.nextElementSibling).toBe(complete);
  expect(expand.getAttribute("aria-expanded")).toBe("false");
  const otherComplete = host.querySelector('[aria-label="Complete Other"]')!;
  expect(otherComplete.previousElementSibling?.getAttribute("aria-hidden")).toBe("true");
  expect(otherComplete.previousElementSibling?.classList.contains("size-4")).toBe(true);
  await act(() => expand.click());
  expect(expand.getAttribute("aria-expanded")).toBe("true");
  expect(expand.getAttribute("aria-label")).toBe("Collapse subtasks for Parent");
  expect(host.querySelector('[role="status"]')?.textContent).toContain("Loading subtasks");
  await act(() => expand.click());
  expect(expand.getAttribute("aria-expanded")).toBe("false");
  expect(host.querySelector('[role="status"]')).toBeNull();
});

it("shows loading, failure and retry, and opens returned children", async () => {
  const open = vi.fn();
  const render = () =>
    act(() =>
      root.render(
        <table>
          <tbody>
            <MySubtasks
              task={task}
              open={open}
              order={[]}
              draggable={false}
              onDragStart={vi.fn()}
              onDragOver={vi.fn()}
              onDrop={vi.fn()}
              onDragEnd={vi.fn()}
              dropIndicator={null}
            />
          </tbody>
        </table>
      )
    );
  await render();
  expect(host.querySelector('[role="status"]')?.textContent).toContain("Loading");
  state.error = true;
  await render();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not load");
  await act(() => host.querySelector("button")!.click());
  expect(state.mutate).toHaveBeenCalledOnce();
  state.error = false;
  state.data = [{ id: "child", name: "Child" }];
  await render();
  await act(() =>
    Array.from(host.querySelectorAll("button"))
      .find((button) => button.textContent === "Child")!
      .click()
  );
  expect(open.mock.calls[0][0].project.id).toBe("child");
});
