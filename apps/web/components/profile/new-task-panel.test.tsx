import { act, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NewTaskPanel } from "./new-task-panel";
import { EditTaskPanel } from "@/components/issues/issue-modal/edit-task-panel";
import { IssueAssignmentAndDueDate } from "@/components/issues/issue-detail/summary-properties";
import type { TNewTaskDraft } from "./new-task.helpers";
import { PERSONAL_STATUSES } from "./my-tasks-properties.helpers";

const state = vi.hoisted(() => ({
  create: vi.fn(),
  issue: vi.fn(),
  states: vi.fn(),
  fields: vi.fn(),
  setField: vi.fn(),
  relation: vi.fn(),
  upload: vi.fn(),
  toast: vi.fn(),
  close: vi.fn(),
  saved: vi.fn(),
  invite: vi.fn(),
  pickerClose: vi.fn(),
  retrieve: vi.fn(),
  update: vi.fn(),
  removeRelation: vi.fn(),
  refresh: vi.fn(),
  fetchIssue: vi.fn(),
  subIssues: vi.fn(),
  fetchMembers: vi.fn(),
  search: vi.fn(),
  role: 20,
  memberIds: ["teammate"] as string[] | null,
  memberDetailsAvailable: true,
  fileSizeLimit: 5 * 1024 * 1024,
}));
vi.mock("@/hooks/store/use-issues", () => ({ useIssues: () => ({ issues: { updateIssue: state.update } }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    issue: { getIssueById: () => ({ assignee_ids: ["teammate"] }), fetchIssue: state.fetchIssue },
    fetchRelations: state.refresh,
    fetchAttachments: state.refresh,
    fetchSubIssues: state.refresh,
    fetchActivities: state.refresh,
    fetchComments: state.refresh,
  }),
}));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({
    getUserDetails: () =>
      state.memberDetailsAvailable
        ? {
            display_name: "Alex Teammate",
            first_name: "Alex",
            last_name: "Teammate",
            email: "alex@example.com",
          }
        : undefined,
    project: { fetchProjectMembers: state.fetchMembers, getProjectMemberIds: () => state.memberIds },
    workspace: { isUserSuspended: () => false },
  }),
}));
vi.mock("@/components/issues/issue-detail/relation-select", () => ({ IssueRelationSelect: () => null }));
vi.mock("@/components/project-sections/section-select", () => ({
  SectionSelect: ({ value, onChange }: { value?: string | null; onChange: (sectionId: string | null) => void }) => (
    <select aria-label="Section" value={value ?? ""} onChange={(event) => onChange(event.target.value || null)}>
      <option value="">No section</option>
      <option value="section">Planning</option>
    </select>
  ),
}));
vi.mock("@/hooks/store/use-editor-asset", () => ({ useEditorAsset: () => ({}) }));
vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => ({ getWorkspaceBySlug: () => ({ id: "team", name: "Team Space" }) }),
}));
vi.mock("@/components/editor/rich-text", () => ({
  RichTextEditor: ({ initialValue, containerClassName }: { initialValue: string; containerClassName?: string }) => (
    <div data-description={initialValue} className={containerClassName} />
  ),
}));
vi.mock("@/components/issues/issue-detail/issue-activity", () => ({
  IssueActivity: () => <section aria-label="Comments and activity">Comments &amp; Activity</section>,
}));
vi.mock("@/services/issue/issue_relation.service", () => ({
  IssueRelationService: class {
    listIssueRelations = async () => ({
      blocked_by: [{ id: "previous", name: "Previous dependency" }],
      blocking: [{ id: "waiting", name: "Waiting task" }],
    });
    deleteIssueRelation = state.removeRelation;
    createIssueRelations = state.relation;
  },
}));
vi.mock("@plane/blocks/select", () => ({ useSelectContext: () => ({ close: state.pickerClose }) }));
vi.mock("@/services/project-collaborators.service", () => ({
  ProjectCollaboratorsService: class {
    invite = state.invite;
  },
}));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@/hooks/store/user", () => ({
  useUserProfile: () => ({ data: { start_of_the_week: 1 } }),
  useUserPermissions: () => ({
    getProjectRoleByWorkspaceSlugAndProjectId: () => state.role,
    getWorkspaceRoleByWorkspaceSlug: () => state.role,
  }),
}));
vi.mock("@/hooks/store/use-instance", () => ({
  useInstance: () => ({ config: { is_smtp_configured: true, file_size_limit: state.fileSizeLimit } }),
}));
vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({
    joinedProjectIds: ["project", "other"],
    getProjectById: (id: string) => ({ id, name: id === "project" ? "Marketing" : "Other", archived_at: null }),
  }),
}));
vi.mock("@/hooks/store/use-project-state", () => ({
  useProjectState: () => ({
    fetchProjectStates: state.states,
    getProjectDefaultStateId: () => "todo",
    getStateById: () => undefined,
  }),
}));
vi.mock("@/services/personal-task.service", () => ({ personalTaskService: { create: state.create } }));
vi.mock("@/services/issue/issue.service", () => ({
  IssueService: class {
    createIssue = state.issue;
    retrieve = state.retrieve;
    subIssues = state.subIssues;
  },
}));
vi.mock("@/services/issue/issue_attachment.service", () => ({
  IssueAttachmentService: class {
    uploadIssueAttachment = state.upload;
    getIssueAttachments = async () => [{ id: "asset", attributes: { name: "brief.pdf" } }];
  },
}));
vi.mock("@/components/projects/custom-fields/service", () => ({
  customFields: { list: state.fields, setValue: state.setField, values: async () => ({ status: "approved" }) },
}));
vi.mock("@plane/blocks/toast", () => ({ setToast: state.toast }));
vi.mock("@/components/dropdowns/member/member-select", () => ({
  MemberSelect: ({
    value,
    onChange,
    disabled,
    emptyMessage,
    footer,
    triggerIcon,
    placeholder,
  }: {
    value: string[];
    onChange: (ids: string[]) => void;
    disabled: boolean;
    emptyMessage?: (query: string) => ReactNode;
    footer?: ReactNode;
    triggerIcon?: ReactNode;
    placeholder?: string;
  }) => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <select
          aria-label="Assigned to"
          disabled={disabled}
          value={value[0] ?? ""}
          onChange={(event) => onChange([event.target.value])}
        >
          <option value="">Choose teammate</option>
          <option value="teammate">Alex</option>
        </select>
        <button
          type="button"
          aria-label={triggerIcon ? placeholder : undefined}
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          Open assignee dropdown
        </button>
        {open && emptyMessage?.("new@example.com")}
        {open && footer}
      </>
    );
  },
}));
vi.mock("@/services/project", () => ({
  ProjectService: class {
    projectIssuesSearch = state.search;
  },
}));
vi.mock("@/components/common/task-form-content", async () => {
  const { Dialog } = await import("@base-ui/react/dialog");
  return {
    TaskFormContent: ({ children, onBackdropClick }: { children: ReactNode; onBackdropClick?: () => void }) => (
      <Dialog.Portal container={host}>
        {onBackdropClick && (
          <button type="button" aria-label="Dismiss task panel from backdrop" onClick={onBackdropClick} />
        )}
        <Dialog.Popup>{children}</Dialog.Popup>
      </Dialog.Portal>
    ),
  };
});

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
beforeEach(() => {
  vi.resetAllMocks();
  state.role = 20;
  state.memberIds = ["teammate"];
  state.memberDetailsAvailable = true;
  state.fileSizeLimit = 5 * 1024 * 1024;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  Reflect.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  state.create.mockResolvedValue({ id: "private", name: "My task" });
  state.issue.mockResolvedValue({ id: "issue", name: "My task" });
  state.setField.mockResolvedValue({});
  state.relation.mockResolvedValue({});
  state.upload.mockResolvedValue({});
  state.update.mockResolvedValue(undefined);
  state.refresh.mockResolvedValue(undefined);
  state.removeRelation.mockResolvedValue(undefined);
  state.search.mockResolvedValue([
    { id: "dependency", name: "Write copy", project_id: "project", project__name: "Marketing" },
  ]);
  state.retrieve.mockResolvedValue({
    id: "issue",
    name: "Existing task",
    description_html: "<p><strong>Existing description</strong></p>",
    priority: "low",
    start_date: "2026-11-20",
    target_date: "2026-11-25",
    assignee_ids: ["teammate"],
    state_id: "todo",
  });
  state.fetchIssue.mockImplementation((...args: unknown[]) => state.retrieve(...args));
  state.subIssues.mockResolvedValue({
    sub_issues: [
      { id: "child", name: "Existing subtask" },
      { id: "completed-child", name: "Completed subtask" },
    ],
    state_distribution: { completed: ["completed-child"] },
  });
  state.states.mockResolvedValue([
    { id: "todo", name: "To do", group: "unstarted", default: true },
    { id: "doing", name: "In progress", group: "started", default: false },
    { id: "done", name: "Done", group: "completed", default: false },
  ]);
  state.fields.mockResolvedValue([
    { id: "status", name: "Status", field_type: "single_select", options: [{ id: "approved", name: "Approved" }] },
  ]);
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
const button = (text: string) => Array.from(host.querySelectorAll("button")).find((item) => item.textContent === text)!;
async function render(defaults?: Partial<TNewTaskDraft>, schedule = false) {
  await act(() =>
    root.render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <NewTaskPanel
          workspaceSlug="team"
          onClose={state.close}
          onSaved={state.saved}
          defaults={defaults}
          schedule={schedule}
        />
      </SWRConfig>
    )
  );
}
async function change(label: string, value: string) {
  if (label === "Assigned to") {
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees"]')!.click());
    await change("Search names or emails", "Alex");
    const picker = document.body.querySelector<HTMLElement>('[aria-label="Choose assignees"]')!;
    const checkbox = picker.querySelector<HTMLInputElement>('input[type="checkbox"]:not(:disabled)')!;
    if (checkbox.checked !== (value === "teammate")) await act(async () => checkbox.click());
    await act(async () => [...picker.querySelectorAll("button")].find((item) => item.textContent === "Apply")!.click());
    return;
  }
  if (label === "Status") {
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Status"]')!.click());
    const name =
      PERSONAL_STATUSES.find((status) => status.id === value)?.name ?? (value === "approved" ? "Approved" : value);
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.querySelector(".truncate")?.textContent === name
    )!;
    await act(async () => option.click());
    return;
  }
  if (label === "Priority") {
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Priority"]')!.click());
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) =>
        item.querySelector(".truncate")?.textContent?.toLowerCase() === (value === "none" ? "no priority" : value)
    )!;
    await act(async () => option.click());
    return;
  }
  if (
    (label === "Organisation" || label === "Link to Project") &&
    document.body.querySelector(`[aria-label="${label}"]`)?.tagName === "BUTTON"
  ) {
    const trigger = document.body.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
    await act(async () => trigger.click());
    const popup = document.body.querySelector<HTMLElement>(
      `[aria-label="${label === "Organisation" ? "Choose organisation" : "Choose project"}"]`
    )!;
    const text =
      label === "Organisation"
        ? value === "personal"
          ? "Personal"
          : "Team Space"
        : value === "project"
          ? "Marketing"
          : value === "other"
            ? "Other"
            : "No project (Private to you)";
    const option = Array.from(popup.querySelectorAll("button")).find((item) => item.textContent?.trim() === text)!;
    await act(async () => option.click());
    return;
  }
  const input = document.body.querySelector<HTMLInputElement | HTMLSelectElement>(`[aria-label="${label}"]`)!;
  await act(() => {
    const prototype = input.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event(input.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
}
async function save() {
  await act(() => host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
}

async function chooseDependency(direction = "Blocked by") {
  await act(async () => button("Add dependency").click());
  const popup = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Add Dependency"]')!;
  const radio = (label: string) =>
    [...popup.querySelectorAll("label")].find((item) => item.textContent === label)!.querySelector("input")!;
  await change("Search tasks", "Write copy");
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(popup.textContent).toContain("Write copy");
  });
  await act(async () => radio(direction).click());
  await act(async () => radio("Write copy").click());
  expect(state.relation).not.toHaveBeenCalled();
  await act(async () =>
    [...popup.querySelectorAll("button")].find((item) => item.textContent === "Add dependency")!.click()
  );
}

async function renderEdit(slug = "team", dismissOnOutsideClick = false) {
  await act(() =>
    root.render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <EditTaskPanel
          slug={slug}
          projectId="project"
          issueId="issue"
          onClose={state.close}
          dismissOnOutsideClick={dismissOnOutsideClick}
        />
      </SWRConfig>
    )
  );
}

it("prefills the shared task form and discards edits on cancel", async () => {
  await renderEdit();
  const taskName = host.querySelector<HTMLInputElement>('[aria-label="Task name"]')!;
  expect(taskName.classList.contains("text-[28px]")).toBe(true);
  expect(taskName.classList.contains("text-[#6B7E99]")).toBe(true);
  expect(host.textContent).toContain("Edit Task");
  expect(host.textContent).not.toContain("Start date");
  expect(host.textContent).toContain("Due date");
  expect(host.querySelector<HTMLInputElement>('[aria-label="Task name"]')?.value).toBe("Existing task");
  expect(host.querySelector('[aria-label="Status"]')?.textContent).toBe("Approved");
  expect(host.textContent).toContain("Previous dependency");
  expect(host.textContent).toContain("Waiting task");
  expect(host.textContent).toContain("brief.pdf");
  expect(host.textContent).toContain("Existing subtask");
  expect(host.querySelector('[aria-label="Comments and activity"]')).not.toBeNull();
  expect(host.querySelector("form")?.querySelector('[aria-label="Comments and activity"]')).toBeNull();
  expect(
    Array.from(host.querySelectorAll("[data-task-detail-field-value]"), (value) =>
      value.parentElement?.firstElementChild?.textContent?.trim()
    )
  ).toEqual([
    "Organisation",
    "Project",
    "Assigned to",
    "Due date",
    "Priority",
    "Section",
    "Stage",
    "Status",
    "Dependencies",
  ]);
  expect(host.querySelector("[data-description]")?.getAttribute("data-description")).toContain("<strong>");
  expect(host.querySelector("[data-description]")?.classList.contains("pl-0")).toBe(true);
  await change("Task name", "Unsaved change");
  await act(() => button("Cancel").click());
  expect(state.close).toHaveBeenCalledOnce();
  expect(state.update).not.toHaveBeenCalled();
  expect(state.issue).not.toHaveBeenCalled();
});

it("closes an editable task panel when the outside area is pressed if dismissal is enabled", async () => {
  await renderEdit("team", true);
  expect(host.querySelector('[aria-label="Dismiss task panel from backdrop"]')).not.toBeNull();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Dismiss task panel from backdrop"]')?.click());
  expect(state.close).toHaveBeenCalledOnce();
});

it("reports and retries a failure to load comments and activity", async () => {
  state.refresh.mockRejectedValueOnce(new Error("Unavailable"));
  await renderEdit();
  await vi.waitFor(() => expect(host.textContent).toContain("Could not load comments and activity."));
  await act(async () => button("Retry").click());
  await vi.waitFor(() => expect(host.querySelector('[aria-label="Comments and activity"]')).not.toBeNull());
});

it("updates the existing task and only saves changed fields and dependencies", async () => {
  await renderEdit();
  await change("Task name", "Updated task");
  await act(() =>
    host.querySelector<HTMLButtonElement>('[aria-label="Remove dependency Previous dependency"]')!.click()
  );
  await chooseDependency();
  await save();
  expect(state.update).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", { name: "Updated task" });
  expect(state.removeRelation).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", {
    relation_type: "blocked_by",
    related_issue: "previous",
  });
  expect(state.relation).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", {
    relation_type: "blocked_by",
    issues: ["dependency"],
  });
  expect(state.setField).not.toHaveBeenCalled();
  expect(state.issue).not.toHaveBeenCalled();
  expect(state.close).toHaveBeenCalledOnce();
});

it("updates a task in its source organisation rather than the current route", async () => {
  await renderEdit("other");
  await change("Task name", "Updated elsewhere");
  await save();
  expect(state.fetchIssue).toHaveBeenCalledWith("other", "project", "issue");
  expect(state.update).toHaveBeenCalledExactlyOnceWith("other", "project", "issue", { name: "Updated elsewhere" });
});

it("reports and retries a failure to load the task into the issue store", async () => {
  state.fetchIssue.mockRejectedValueOnce(new Error("Unavailable"));
  await renderEdit();
  expect(host.textContent).toContain("Could not load the task.");
  await act(async () => button("Retry").click());
  await vi.waitFor(() => expect(host.querySelector<HTMLInputElement>('[aria-label="Task name"]')).not.toBeNull());
});

it("keeps both dependency directions in the edit draft and saves a new Blocking link only on submit", async () => {
  await renderEdit();
  await chooseDependency("Blocking");
  expect(state.update).not.toHaveBeenCalled();
  expect(state.relation).not.toHaveBeenCalled();
  expect(host.textContent).toContain("Waiting task");
  await save();
  expect(state.relation).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", {
    relation_type: "blocking",
    issues: ["dependency"],
  });
  expect(state.removeRelation).not.toHaveBeenCalled();
});

it("saves Section changes when editing an existing task", async () => {
  state.retrieve.mockResolvedValueOnce({
    id: "issue",
    name: "Existing task",
    description_html: "<p></p>",
    priority: "low",
    start_date: null,
    target_date: null,
    section_id: "section",
    assignee_ids: [],
    state_id: "todo",
  });
  await renderEdit();
  await change("Section", "");
  await save();
  expect(state.update).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", { section_id: null });
});

it("updates the existing task with its store context before creating a subtask", async () => {
  state.update.mockImplementationOnce(function (this: { updateIssue?: unknown }) {
    if (this?.updateIssue !== state.update) throw new Error("Missing issue store context");
    return Promise.resolve();
  });
  await renderEdit();
  await change("Task name", "Updated task");
  await act(() => button("+ Add subtask").click());
  await change("Subtask 1", "New subtask");
  await save();

  expect(state.update).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", { name: "Updated task" });
  expect(state.issue).toHaveBeenCalledWith(
    "team",
    "project",
    expect.objectContaining({ name: "New subtask", parent_id: "issue" })
  );
  expect(state.close).toHaveBeenCalledOnce();
});

it("immediately completes and reopens an existing project task without losing unsaved edits", async () => {
  await renderEdit();
  await change("Task name", "Unsaved title");
  expect(host.querySelector('[aria-label="1 of 2 subtasks complete"]')?.textContent).toBe("1/2");
  await act(async () => button("Mark as Complete").click());
  expect(state.update).toHaveBeenLastCalledWith("team", "project", "issue", { state_id: "done" });
  expect(host.querySelector<HTMLInputElement>('[aria-label="Task name"]')?.value).toBe("Unsaved title");
  expect(state.close).not.toHaveBeenCalled();
  expect(button("Completed").className).toContain("text-[#009E79]");
  expect(button("Completed").getAttribute("aria-label")).toBe("Completed, mark as incomplete");
  expect(host.querySelector('[aria-label="1 of 2 subtasks complete"]')?.textContent).toBe("1/2");
  await act(async () => button("Completed").click());
  expect(state.update).toHaveBeenLastCalledWith("team", "project", "issue", { state_id: "todo" });
  await save();
  expect(state.update).toHaveBeenLastCalledWith("team", "project", "issue", { name: "Unsaved title" });
});

it("does not undo an immediately saved completion when saving other project changes", async () => {
  await renderEdit();
  await change("Task name", "Unsaved title");
  await act(async () => button("Mark as Complete").click());
  await save();
  expect(state.update).toHaveBeenCalledTimes(2);
  expect(state.update).toHaveBeenLastCalledWith("team", "project", "issue", { name: "Unsaved title" });
});

it("saves a later stage change after immediately completing a project task", async () => {
  await renderEdit();
  await act(async () => button("Mark as Complete").click());
  await change("Stage", "doing");
  await save();
  expect(state.update).toHaveBeenLastCalledWith("team", "project", "issue", { state_id: "doing" });
});

it("disables project completion when no completed state is configured", async () => {
  state.states.mockResolvedValue([{ id: "todo", name: "To do", group: "unstarted", default: true }]);
  await renderEdit();
  expect(button("Mark as Complete").disabled).toBe(true);
  expect(state.update).not.toHaveBeenCalled();
});

it("retains the project draft if an immediate completion update fails", async () => {
  state.update.mockRejectedValueOnce(new Error("offline"));
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  await renderEdit();
  await change("Task name", "Unsaved title");
  await act(async () => button("Mark as Complete").click());
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not finish saving");
  expect(button("Mark as Complete")).toBeDefined();
  expect(host.querySelector<HTMLInputElement>('[aria-label="Task name"]')?.value).toBe("Unsaved title");
  await act(async () => button("Mark as Complete").click());
  expect(button("Completed")).toBeDefined();
  log.mockRestore();
});

it("shows the number of completed subtasks independently of the parent task", async () => {
  state.subIssues.mockResolvedValueOnce({
    sub_issues: [
      { id: "a", name: "First" },
      { id: "b", name: "Second" },
      { id: "c", name: "Third" },
    ],
    state_distribution: { completed: ["a", "b", "c"] },
  });
  await renderEdit();
  expect(button("Mark as Complete")).toBeDefined();
  expect(host.querySelector('[aria-label="3 of 3 subtasks complete"]')?.textContent).toBe("3/3");
  await act(async () => button("Mark as Complete").click());
  expect(host.querySelector('[aria-label="3 of 3 subtasks complete"]')?.textContent).toBe("3/3");
});

it("creates a new completed project task and counts its new subtasks", async () => {
  await render();
  await change("Task name", "Completed task");
  await change("Link to Project", "project");
  await act(async () => button("Mark as Complete").click());
  expect(state.issue).not.toHaveBeenCalled();
  await act(() => button("+ Add subtask").click());
  await change("Subtask 1", "Child");
  expect(host.querySelector('[aria-label="1 of 1 subtasks complete"]')?.textContent).toBe("1/1");
  await save();
  expect(state.issue).toHaveBeenCalledWith(
    "team",
    "project",
    expect.objectContaining({ name: "Completed task", state_id: "done" })
  );
  expect(state.issue).toHaveBeenCalledWith(
    "team",
    "project",
    expect.objectContaining({ name: "Child", state_id: "done" })
  );
});

it("saves a new personal task as complete only on submit", async () => {
  await render();
  await change("Task name", "Finished personal task");
  await act(async () => button("Mark as Complete").click());
  expect(state.create).not.toHaveBeenCalled();
  await save();
  expect(state.create).toHaveBeenCalledWith("team", expect.objectContaining({ stage: "done" }));
});

it("uses the shared priority menu when editing and saves the priority only on submit", async () => {
  await renderEdit();
  expect(host.querySelector('[aria-label="Priority"]')?.textContent).toBe("Low");
  await change("Priority", "high");
  expect(host.querySelector('[aria-label="Priority"]')?.textContent).toBe("High");
  expect(state.update).not.toHaveBeenCalled();
  await save();
  expect(state.update).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", { priority: "high" });
});

it("shows and saves No Priority when clearing an existing priority", async () => {
  await renderEdit();
  await change("Priority", "none");
  expect(host.querySelector('[aria-label="Priority"]')?.textContent).toBe("No Priority");
  await save();
  expect(state.update).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", { priority: "none" });
});

it("uses the status menu in the edit form and saves a cleared project status", async () => {
  await renderEdit();
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Status"]')!.click());
  expect(document.body.textContent).toContain("Set Status");
  const options = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
  const selected = options.find((option) => option.querySelector(".truncate")?.textContent === "Approved");
  expect(selected?.getAttribute("aria-checked")).toBe("true");
  await act(async () =>
    options.find((option) => option.querySelector(".truncate")?.textContent === "No Status")!.click()
  );
  expect(host.querySelector('[aria-label="Status"]')?.textContent).toBe("No Status");
  await save();
  expect(state.setField).toHaveBeenCalledWith("team", "project", "issue", "status", null);
});

it("uses the status menu for personal tasks and saves the chosen status", async () => {
  await render();
  const status = host.querySelector<HTMLButtonElement>('[aria-label="Status"]')!;
  expect(status.textContent).toBe("No Status");
  expect(status.firstElementChild?.classList.contains("bg-[#E4E8EF]")).toBe(true);
  expect(status.firstElementChild?.classList.contains("rounded-full")).toBe(true);
  await change("Status", "at_risk");
  expect(host.querySelector('[aria-label="Status"]')?.textContent).toBe("At Risk");
  expect(status.firstElementChild?.classList.contains("bg-amber-100")).toBe(true);
  await change("Task name", "Personal task");
  await save();
  expect(state.create).toHaveBeenCalledWith("team", expect.objectContaining({ status: "at_risk" }));
});

it("defaults project tasks to No Priority and allows clearing a selection", async () => {
  await render();
  await change("Link to Project", "project");
  await change("Task name", "Project task");
  const priority = host.querySelector<HTMLButtonElement>('[aria-label="Priority"]')!;
  expect(priority.textContent).toBe("No Priority");
  expect(priority.firstElementChild?.classList.contains("bg-[#E4E8EF]")).toBe(true);
  expect(priority.firstElementChild?.classList.contains("rounded-md")).toBe(true);
  expect(priority.classList.contains("w-fit")).toBe(true);
  expect(priority.classList.contains("focus-visible:ring-1")).toBe(true);
  await change("Priority", "low");
  await change("Priority", "none");
  expect(host.querySelector('[aria-label="Priority"]')?.textContent).toBe("No Priority");
  await save();
  expect(state.issue).toHaveBeenCalledWith("team", "project", expect.objectContaining({ priority: "none" }));
});

it("matches the field list and keeps project-only actions disabled for private tasks", async () => {
  await render();
  const dialog = host.querySelector('[role="dialog"]')!;
  const title = document.getElementById(dialog.getAttribute("aria-labelledby")!)!;
  expect(title.textContent).toBe("New Task");
  expect(title.closest(".sr-only")).not.toBeNull();
  expect(host.querySelector('[aria-label="Close task panel"]')).not.toBeNull();
  const taskName = host.querySelector<HTMLInputElement>('[aria-label="Task name"]')!;
  expect(taskName.classList.contains("text-[28px]")).toBe(true);
  expect(taskName.classList.contains("text-[#6B7E99]")).toBe(true);
  for (const value of host.querySelectorAll("[data-task-detail-field-value]")) {
    expect(value.parentElement?.firstElementChild?.classList.contains("text-[#6B7E99]")).toBe(true);
    expect(value.classList.contains("min-h-7.5")).toBe(true);
    expect(value.classList.contains("items-center")).toBe(true);
  }
  const due = host.querySelector<HTMLElement>('[aria-label="Due date"]')!;
  expect(due.textContent).toContain("Set Due Date");
  expect(due.querySelector("button")?.className).toContain("[&_.contents]:text-[#6B7E99]!");
  expect(host.querySelector('[aria-label="Priority"]')?.textContent).toBe("No Priority");
  for (const field of [
    "New Task",
    "Assigned to",
    "Due date",
    "Organisation",
    "Project",
    "Dependencies",
    "Priority",
    "Stage",
    "Status",
    "Attached Files",
    "Description",
    "Subtasks",
  ])
    expect(host.textContent).toContain(field);
  expect(host.textContent).not.toContain("Start date");
  expect(host.querySelector('[aria-label="Comments and activity"]')).toBeNull();
  expect(button("Add dependency").disabled).toBe(true);
  expect(button("+ Add subtask").disabled).toBe(true);
  expect(host.querySelector<HTMLInputElement>('[type="file"]')?.disabled).toBe(true);
  expect(button("Save").disabled).toBe(true);
  expect(state.fields).not.toHaveBeenCalled();
  expect(state.states).not.toHaveBeenCalled();
  await change("Task name", "My task");
  await save();
  expect(state.create).toHaveBeenCalledWith("team", {
    name: "My task",
    description: "",
    priority: "none",
    stage: "todo",
    start_date: null,
    target_date: null,
  });
  expect(state.issue).not.toHaveBeenCalled();
  expect(state.saved).toHaveBeenCalledWith(expect.objectContaining({ id: "private" }));
  expect(state.toast).toHaveBeenCalledWith(
    expect.objectContaining({ type: "success", message: expect.stringContaining("Personal tasks") })
  );
});

it("opens the organisation and searchable project pickers without losing the task draft", async () => {
  await render();
  const projectTrigger = host.querySelector<HTMLButtonElement>('[aria-label="Link to Project"]')!;
  expect(projectTrigger.textContent).toBe("Select project");
  expect(projectTrigger.hasAttribute("data-task-project-trigger")).toBe(true);
  expect(projectTrigger.classList.contains("px-2")).toBe(true);
  expect(projectTrigger.classList.contains("py-1")).toBe(true);
  await change("Task name", "Keep this title");
  const organisation = host.querySelector<HTMLButtonElement>('[aria-label="Organisation"]')!;
  expect(organisation.classList.contains("bg-transparent")).toBe(true);
  await act(async () => organisation.click());
  const organisations = document.body.querySelector<HTMLElement>('[aria-label="Choose organisation"]')!;
  expect(organisations.textContent).toContain("Personal");
  expect(organisations.textContent).toContain("Team Space");
  await act(async () =>
    Array.from(organisations.querySelectorAll("button"))
      .find((item) => item.textContent?.includes("Team Space"))!
      .click()
  );
  expect(host.querySelector('[aria-label="Link to Project"]')?.textContent).toBe("Select project");
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Link to Project"]')!.click());
  const picker = document.body.querySelector<HTMLElement>('[aria-label="Choose project"]')!;
  await change("Search projects", "other");
  expect(picker.textContent).toContain("Other");
  expect(picker.textContent).not.toContain("Marketing");
  await act(async () =>
    Array.from(picker.querySelectorAll("button"))
      .find((item) => item.textContent?.includes("Other"))!
      .click()
  );
  expect(host.querySelector('[aria-label="Link to Project"]')?.textContent).toContain("Other");
  expect(host.querySelector<HTMLInputElement>('[aria-label="Task name"]')?.value).toBe("Keep this title");
  await change("Link to Project", "");
  expect(host.querySelector('[aria-label="Link to Project"]')?.textContent).toBe("Select project");
});

it("shows assignee avatars and offers invitations only from the plus picker", async () => {
  await render();
  await act(async () =>
    host.querySelector<HTMLButtonElement>('[aria-label="Choose a project to assign teammates"]')!.click()
  );
  expect(document.body.querySelector('[aria-label="Choose project"]')).not.toBeNull();
  const picker = document.body.querySelector<HTMLElement>('[aria-label="Choose project"]')!;
  await act(async () =>
    Array.from(picker.querySelectorAll("button"))
      .find((item) => item.textContent?.includes("Marketing"))!
      .click()
  );
  expect(host.textContent).not.toContain("Invite by email");
  await change("Assigned to", "teammate");
  expect(host.querySelector('[aria-label="Alex Teammate"]')?.textContent).toBe("AT");
  expect(host.querySelector('[aria-label="Edit assignees"]')).not.toBeNull();
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees"]')!.click());
  const assignees = document.body.querySelector<HTMLElement>('[aria-label="Choose assignees"]')!;
  expect(assignees.textContent).toContain("Invite by email");
  expect(assignees.textContent).toContain("Example teams (coming soon)");
  expect(assignees.textContent).toContain("Design & Development (4)");
  expect(assignees.textContent).toContain("Marketing (3)");
  expect(assignees.querySelectorAll('fieldset[disabled] input[type="checkbox"]')).toHaveLength(2);
});

it("applies assignee selections only when Apply is clicked", async () => {
  await render();
  await change("Link to Project", "project");
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees"]')!.click());
  await change("Search names or emails", "alex@example.com");
  let picker = document.body.querySelector<HTMLElement>('[aria-label="Choose assignees"]')!;
  await act(async () => picker.querySelector<HTMLInputElement>('input[type="checkbox"]:not(:disabled)')!.click());
  expect(host.querySelector('[aria-label="Alex Teammate"]')).toBeNull();
  await act(async () => picker.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees"]')!.click());
  await change("Search names or emails", "Alex");
  picker = document.body.querySelector<HTMLElement>('[aria-label="Choose assignees"]')!;
  const member = picker.querySelector<HTMLInputElement>('input[type="checkbox"]:not(:disabled)')!;
  expect(member.checked).toBe(false);
  await act(async () => member.click());
  await act(async () => [...picker.querySelectorAll("button")].find((item) => item.textContent === "Apply")!.click());
  expect(host.querySelector('[aria-label="Alex Teammate"]')).not.toBeNull();
});

it("reports a member-loading failure and allows retry", async () => {
  state.memberIds = null;
  state.fetchMembers.mockRejectedValueOnce(new Error("offline")).mockImplementationOnce(async () => {
    state.memberIds = ["teammate"];
  });
  await render();
  await change("Link to Project", "project");
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees"]')!.click());
  const picker = document.body.querySelector<HTMLElement>('[aria-label="Choose assignees"]')!;
  await vi.waitFor(() => expect(picker.textContent).toContain("Could not load teammates."));
  await act(async () => [...picker.querySelectorAll("button")].find((item) => item.textContent === "Retry")!.click());
  await change("Search names or emails", "Alex");
  await vi.waitFor(() => expect(picker.textContent).toContain("Alex Teammate"));
});

it("allows removing an existing assignee whose details are unavailable", async () => {
  state.memberDetailsAvailable = false;
  await renderEdit();
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees"]')!.click());
  const picker = document.body.querySelector<HTMLElement>('[aria-label="Choose assignees"]')!;
  expect(picker.textContent).toContain("Unknown teammate");
  await act(async () => picker.querySelector<HTMLInputElement>('input[type="checkbox"]:not(:disabled)')!.click());
  await act(async () => [...picker.querySelectorAll("button")].find((item) => item.textContent === "Apply")!.click());
  await save();
  expect(state.update).toHaveBeenCalledWith("team", "project", "issue", { assignee_ids: [] });
});

it("shows the calendar schedule form with unavailable activity types and saves a personal task", async () => {
  await render({ target_date: "2026-10-30", priority: "none" }, true);
  const dialog = host.querySelector('[role="dialog"]')!;
  const title = document.getElementById(dialog.getAttribute("aria-labelledby")!)!;
  expect(title.textContent).toBe("Add Task");
  expect(title.closest(".sr-only")).toBeNull();
  const tabs = host.querySelectorAll<HTMLButtonElement>('[role="tab"]');
  expect(Array.from(tabs, (tab) => tab.textContent?.trim())).toEqual(["PMS", "Appointment", "Other"]);
  expect(tabs[0].getAttribute("aria-selected")).toBe("true");
  expect(tabs[1].disabled).toBe(true);
  expect(tabs[2].disabled).toBe(true);
  expect(host.querySelector<HTMLSelectElement>('[aria-label="Organisation"]')?.value).toBe("personal");
  expect(
    Array.from(host.querySelectorAll("[data-task-detail-field-value]"), (value) =>
      value.parentElement?.firstElementChild?.textContent?.trim()
    )
  ).toEqual(["Organisation", "Assigned to", "Due Date", "Project"]);
  expect(host.querySelector('[aria-label="Priority"]')).toBeNull();
  expect(host.querySelector('[aria-label="Description"]')).toBeNull();
  expect(host.querySelector('[aria-label="Comments"]')).toBeNull();
  await change("Task Title", "Calendar task");
  await save();
  expect(state.create).toHaveBeenCalledWith(
    "team",
    expect.objectContaining({ name: "Calendar task", target_date: "2026-10-30", priority: "none" })
  );
  expect(state.close).toHaveBeenCalledOnce();
});

it("requires a project for workspace schedules and shows supported advanced fields", async () => {
  await render({ target_date: "2026-10-30", priority: "none" }, true);
  await change("Task Title", "Workspace schedule");
  await change("Organisation", "workspace");
  expect(button("Add Task").disabled).toBe(true);
  expect(host.textContent).toContain("Select a project to create a workspace task.");
  expect(host.textContent).not.toContain("You (private task)");
  await change("Link to Project", "project");
  expect(host.querySelector<HTMLSelectElement>('[aria-label="Organisation"]')?.value).toBe("workspace");
  const checkbox = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  await act(() => checkbox.click());
  expect(
    Array.from(host.querySelectorAll("[data-task-detail-field-value]"), (value) =>
      value.parentElement?.firstElementChild?.textContent?.trim()
    )
  ).toEqual(["Organisation", "Assigned to", "Due Date", "Priority", "Stage", "Status", "Project", "Dependencies"]);
  expect(host.querySelector('[aria-label="Priority"]')).not.toBeNull();
  expect(host.querySelector('[aria-label="Description"]')).not.toBeNull();
  expect(host.querySelector('[aria-label="Subtasks"]')).not.toBeNull();
  expect(host.querySelector<HTMLInputElement>('[aria-label="Attach File"]')?.disabled).toBe(false);
  expect(host.querySelector<HTMLTextAreaElement>('[aria-label="Comments"]')?.disabled).toBe(true);
  await change("Organisation", "personal");
  expect(host.querySelector<HTMLSelectElement>('[aria-label="Link to Project"]')?.value).toBe("");
  expect(host.querySelector<HTMLInputElement>('[aria-label="Attach File"]')?.disabled).toBe(true);
  await save();
  expect(state.create).toHaveBeenCalledWith("team", expect.objectContaining({ name: "Workspace schedule" }));
  expect(state.issue).not.toHaveBeenCalled();
});

it("retains advanced schedule details when collapsed and saves project selections", async () => {
  await render({ target_date: "2026-10-30", priority: "none" }, true);
  await change("Task Title", "Project schedule");
  await change("Link to Project", "project");
  const checkbox = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  await act(() => checkbox.click());
  await change("Assigned to", "teammate");
  await change("Priority", "high");
  await change("Stage", "doing");
  await change("Status", "approved");
  await act(() => checkbox.click());
  expect(host.querySelector('[aria-label="Priority"]')).toBeNull();
  await save();
  expect(state.issue).toHaveBeenCalledWith(
    "team",
    "project",
    expect.objectContaining({
      name: "Project schedule",
      target_date: "2026-10-30",
      priority: "high",
      state_id: "doing",
      assignee_ids: ["teammate"],
    })
  );
  expect(state.setField).toHaveBeenCalledWith("team", "project", "issue", "status", "approved");
});

it("explains why an incomplete hidden subtask prevents saving", async () => {
  await render({ target_date: "2026-10-30", priority: "none" }, true);
  await change("Task Title", "Project schedule");
  await change("Link to Project", "project");
  const checkbox = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  await act(() => checkbox.click());
  await act(() => button("+ Add subtask").click());
  await act(() => checkbox.click());
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Open Advanced Details");
  expect(button("Add Task").disabled).toBe(true);
});

it("enables real project fields without losing task content when choosing a project", async () => {
  await render();
  await change("Task name", "Keep title");
  await change("Link to Project", "project");
  expect(host.querySelector<HTMLInputElement>('[aria-label="Task name"]')?.value).toBe("Keep title");
  expect(button("Add dependency").disabled).toBe(false);
  expect(button("+ Add subtask").disabled).toBe(false);
  expect(host.querySelector<HTMLInputElement>('[type="file"]')?.disabled).toBe(false);
  await change("Assigned to", "teammate");
  await change("Stage", "doing");
  await change("Status", "approved");
  await act(() => button("+ Add subtask").click());
  expect(host.querySelector('[aria-label="Subtask 1"]')).not.toBeNull();
  await chooseDependency("Blocking");
  expect(host.textContent).toContain("Write copy");
  await change("Subtask 1", "Check copy");
  await save();
  expect(state.relation).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", {
    relation_type: "blocking",
    issues: ["dependency"],
  });
});

it("resets project-specific selections when returning to a private task", async () => {
  await render();
  await change("Link to Project", "project");
  await act(() => button("+ Add subtask").click());
  await change("Task name", "Private again");
  await change("Link to Project", "");
  expect(host.querySelector('[aria-label="Subtask 1"]')).toBeNull();
  await save();
  expect(state.create).toHaveBeenCalledWith("team", expect.objectContaining({ name: "Private again" }));
  expect(state.issue).not.toHaveBeenCalled();
});

it("uses the task-detail property order and saves the selected project section", async () => {
  await render();
  await change("Link to Project", "project");
  await change("Section", "section");
  const labels = Array.from(host.querySelectorAll("[data-task-detail-field-value]"), (value) =>
    value.parentElement?.firstElementChild?.textContent?.trim()
  );
  expect(labels).toEqual([
    "Organisation",
    "Project",
    "Assigned to",
    "Due date",
    "Priority",
    "Section",
    "Stage",
    "Status",
    "Dependencies",
  ]);
  await change("Task name", "Sectioned task");
  await save();
  expect(state.issue).toHaveBeenCalledWith(
    "team",
    "project",
    expect.objectContaining({ name: "Sectioned task", section_id: "section" })
  );
});

it("saves selected project assignees, dates, priority, workflow and status", async () => {
  await render({ target_date: "2026-11-02" });
  await change("Task name", "Project task");
  await change("Link to Project", "project");
  await change("Assigned to", "teammate");
  await change("Stage", "doing");
  await change("Status", "approved");
  await change("Priority", "high");
  await save();
  expect(state.create).not.toHaveBeenCalled();
  expect(state.issue).toHaveBeenCalledWith(
    "team",
    "project",
    expect.objectContaining({
      name: "Project task",
      target_date: "2026-11-02",
      priority: "high",
      state_id: "doing",
      assignee_ids: ["teammate"],
    })
  );
  expect(state.setField).toHaveBeenCalledWith("team", "project", "issue", "status", "approved");
  expect(state.toast).toHaveBeenCalledWith(
    expect.objectContaining({ type: "success", message: expect.stringContaining("Marketing") })
  );
});

it("persists a selected personal stage without exposing private tasks to other teammates", async () => {
  await render();
  await change("Task name", "Doing privately");
  await change("Stage", "in_progress");
  await save();
  expect(state.create).toHaveBeenCalledWith("team", expect.objectContaining({ stage: "in_progress" }));
  expect(state.invite).not.toHaveBeenCalled();
});

it("confirms editor access before queuing an email assignment and clears it when switching projects", async () => {
  await render();
  await change("Task name", "Invite and assign");
  await change("Link to Project", "project");
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees"]')!.click());
  await change("Search names or emails", "new@example.com");
  await act(async () =>
    [...document.body.querySelectorAll("button")]
      .find((item) => item.textContent === "Invite: new@example.com")!
      .click()
  );
  const inviteDialog = document.body.querySelector<HTMLElement>(
    '[role="dialog"][aria-label="Invite and assign by email"]'
  )!;
  const assigneeField = host.querySelector('[aria-label="Edit assignees"]')!.closest("[data-task-detail-field-value]");
  expect(assigneeField?.contains(inviteDialog)).toBe(false);
  expect(inviteDialog.parentElement?.style.position).toBe("fixed");
  expect(inviteDialog.querySelector(".w-72")).not.toBeNull();
  expect(inviteDialog.textContent).toContain("Editor access");
  await change("Invite email", "New@Example.com");
  await act(() =>
    Array.from(inviteDialog.querySelectorAll("button"))
      .find((item) => item.textContent === "Invite on save")!
      .click()
  );
  expect(state.issue).not.toHaveBeenCalled();
  expect(host.textContent).toContain("new@example.com");
  state.invite.mockResolvedValue({ added: [], invited: ["new@example.com"] });
  await save();
  expect(state.invite).toHaveBeenCalledWith("team", "project", [{ email: "new@example.com", role: 15 }], "issue");
  await change("Link to Project", "other");
  expect(host.querySelector('[aria-label="Remove invitation new@example.com"]')).toBeNull();
});

async function renderInlineAssignee(disabled = false) {
  await act(() =>
    root.render(
      <IssueAssignmentAndDueDate
        workspaceSlug="team"
        projectId="project"
        issueId="issue"
        disabled={disabled}
        compactAssignee
        allowAssigneeInvites
        issueOperations={{ fetch: vi.fn(), update: state.update, remove: vi.fn() }}
      />
    )
  );
}

it.each([true, false])("invites by email on an existing task (already a teammate: %s)", async (existing) => {
  const email = "new@example.com";
  state.invite.mockResolvedValue({ added: existing ? [email] : [], invited: existing ? [] : [email] });
  await renderInlineAssignee();
  await act(() => button("Open assignee dropdown").click());
  await act(() => button("Invite: new@example.com").click());
  expect(document.body.querySelector<HTMLInputElement>('[aria-label="Invite email"]')?.value).toBe(email);
  expect(state.invite).not.toHaveBeenCalled();
  await change("Invite email", "New@Example.com");
  const send = Array.from(document.body.querySelectorAll("button")).find(
    (item) => item.textContent === "Send invitation"
  )!;
  await act(async () => send.click());
  expect(state.invite).toHaveBeenCalledExactlyOnceWith("team", "project", [{ email, role: 15 }], "issue");
  expect(state.fetchIssue).toHaveBeenCalledTimes(existing ? 1 : 0);
  expect(state.fetchMembers).toHaveBeenCalledTimes(existing ? 1 : 0);
  expect(state.update).not.toHaveBeenCalled();
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(document.body.querySelector('[aria-label="Invite email"]')).toBeNull();
  });
});

it("offers the inline invite action only after opening the dropdown", async () => {
  await renderInlineAssignee();
  expect(host.textContent).not.toContain("Invite by email");
  await act(() => button("Open assignee dropdown").click());
  await act(() => button("Invite by email").click());
  expect(state.pickerClose).toHaveBeenCalledOnce();
  const dialog = document.body.querySelector('[role="dialog"][aria-label="Invite and assign by email"]');
  expect(dialog).not.toBeNull();
  expect(host.contains(dialog)).toBe(false);
  const input = dialog!.querySelector<HTMLInputElement>('[aria-label="Invite email"]')!;
  expect(input.value).toBe("");
  await act(async () => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(document.body.querySelector('[aria-label="Invite email"]')).toBeNull();
  });
  expect(state.invite).not.toHaveBeenCalled();
});

it("does not offer inline invitations to read-only users or non-admins", async () => {
  await renderInlineAssignee(true);
  expect(host.textContent).not.toContain("Invite by email");
  state.role = 15;
  await renderInlineAssignee();
  await act(() => button("Open assignee dropdown").click());
  expect(host.textContent).not.toContain("Invite by email");
  expect(host.textContent).not.toContain("Invite: new@example.com");
});

it("queues invitations from the Edit Task form until the existing task is saved", async () => {
  state.invite.mockResolvedValue({ added: [], invited: ["new@example.com"] });
  await renderEdit();
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit assignees"]')!.click());
  await act(async () =>
    [...document.body.querySelectorAll("button")].find((item) => item.textContent === "Invite by email")!.click()
  );
  await change("Invite email", "new@example.com");
  const inviteDialog = document.body.querySelector<HTMLElement>(
    '[role="dialog"][aria-label="Invite and assign by email"]'
  )!;
  await act(() =>
    Array.from(inviteDialog.querySelectorAll("button"))
      .find((item) => item.textContent === "Invite on save")!
      .click()
  );
  expect(state.invite).not.toHaveBeenCalled();
  await save();
  expect(state.invite).toHaveBeenCalledExactlyOnceWith(
    "team",
    "project",
    [{ email: "new@example.com", role: 15 }],
    "issue"
  );
  expect(state.issue).not.toHaveBeenCalled();
});

it("uses existing Stage custom options rather than hardcoding workflow labels", async () => {
  state.fields.mockResolvedValue([
    { id: "stage", name: "Stage", field_type: "single_select", options: [{ id: "copy", name: "Copy" }] },
  ]);
  await render();
  await change("Link to Project", "project");
  await change("Task name", "Copy task");
  await change("Stage", "copy");
  await save();
  expect(state.setField).toHaveBeenCalledWith("team", "project", "issue", "stage", "copy");
});

it("reports partial saves and retries only unfinished details", async () => {
  state.setField.mockRejectedValueOnce(new Error("offline"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await render();
  await change("Task name", "Project task");
  await change("Link to Project", "project");
  await change("Status", "approved");
  await save();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("The task was created");
  expect(host.querySelector<HTMLInputElement>('[aria-label="Task name"]')?.disabled).toBe(true);
  expect(state.close).not.toHaveBeenCalled();
  await save();
  expect(state.issue).toHaveBeenCalledTimes(1);
  expect(state.setField).toHaveBeenCalledTimes(2);
  expect(state.close).toHaveBeenCalledOnce();
  log.mockRestore();
});

it("retains draft values and does not report success when saving fails", async () => {
  state.create.mockRejectedValue({ name: ["Invalid task"] });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await render();
  await change("Task name", "Keep me");
  await save();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Invalid task");
  expect(state.close).not.toHaveBeenCalled();
  expect(state.toast).not.toHaveBeenCalledWith(expect.objectContaining({ type: "success" }));
  log.mockRestore();
});

it("surfaces metadata failures and disables Save until retry succeeds", async () => {
  state.fields.mockRejectedValue(new Error("offline"));
  await render();
  await change("Task name", "Not yet");
  await change("Link to Project", "project");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("could not be loaded");
  expect(button("Save").disabled).toBe(true);
  state.fields.mockResolvedValue([]);
  await act(() => button("Retry").click());
  expect(button("Save").disabled).toBe(false);
  expect(host.textContent).toContain("No Status field is configured");
});

it("blocks duplicate submissions and panel dismissal while a task save is pending", async () => {
  let resolve!: (value: { id: string; name: string }) => void;
  state.create.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      })
  );
  await render();
  await change("Task name", "One task");
  await save();
  await save();
  expect(state.create).toHaveBeenCalledTimes(1);
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Close task panel"]')?.disabled).toBe(true);
  expect(button("Cancel").disabled).toBe(true);
  expect(state.toast).not.toHaveBeenCalled();
  await act(() => resolve({ id: "saved", name: "One task" }));
  expect(state.close).toHaveBeenCalledOnce();
});

it("queues files before saving and allows removing them without uploading", async () => {
  await render();
  await change("Link to Project", "project");
  const file = new File(["brief"], "brief.txt", { type: "text/plain" });
  const input = host.querySelector<HTMLInputElement>('[type="file"]')!;
  await act(() => {
    Object.defineProperty(input, "files", { configurable: true, value: [file] });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(host.textContent).toContain("brief.txt");
  expect(state.upload).not.toHaveBeenCalled();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Remove file brief.txt"]')?.click());
  expect(host.textContent).not.toContain("brief.txt");
});

it("rejects oversized attachments while allowing files at the configured limit", async () => {
  state.fileSizeLimit = 1024 * 1024;
  await render();
  await change("Link to Project", "project");
  await change("Task name", "Project task");
  const allowed = new File([new Uint8Array(state.fileSizeLimit)], "allowed.png", { type: "image/png" });
  const oversized = new File([new Uint8Array(state.fileSizeLimit + 1)], "large.png", { type: "image/png" });
  const input = host.querySelector<HTMLInputElement>('[aria-label="Attach File"]')!;
  await act(() => {
    Object.defineProperty(input, "files", { configurable: true, value: [allowed, oversized] });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "File not added. large.png exceeds the 1 MB file size limit."
  );
  expect(host.querySelector('[aria-label="Remove file allowed.png"]')).not.toBeNull();
  expect(host.querySelector('[aria-label="Remove file large.png"]')).toBeNull();
  expect(state.issue).not.toHaveBeenCalled();
  await save();
  expect(state.upload).toHaveBeenCalledExactlyOnceWith("team", "project", "issue", allowed);
});

it("rejects invalid implicit submissions before creating any task", async () => {
  await render();
  await change("Task name", "   ");
  await save();
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("Enter a task name.");
  expect(state.create).not.toHaveBeenCalled();
  await change("Task name", "Parent");
  await change("Link to Project", "project");
  await act(() => button("+ Add subtask").click());
  await save();
  expect(state.issue).not.toHaveBeenCalled();
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("Enter a name for every subtask.");
});
