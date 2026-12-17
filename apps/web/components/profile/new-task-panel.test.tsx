import { act, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NewTaskPanel } from "./new-task-panel";
import { EditTaskPanel } from "@/components/issues/issue-modal/edit-task-panel";
import { IssueAssignmentAndDueDate } from "@/components/issues/issue-detail/summary-properties";
import type { TNewTaskDraft } from "./new-task.helpers";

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
  fetchMembers: vi.fn(),
  search: vi.fn(),
  role: 20,
}));
vi.mock("@/hooks/use-issues-actions", () => ({ useIssuesActions: () => ({ updateIssue: state.update }) }));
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
  useMember: () => ({ project: { fetchProjectMembers: state.fetchMembers } }),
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
  RichTextEditor: ({ initialValue }: { initialValue: string }) => <div data-description={initialValue} />,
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
vi.mock("@/hooks/store/use-instance", () => ({ useInstance: () => ({ config: { is_smtp_configured: true } }) }));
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
    subIssues = async () => ({ sub_issues: [{ id: "child", name: "Existing subtask" }] });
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
  }: {
    value: string[];
    onChange: (ids: string[]) => void;
    disabled: boolean;
    emptyMessage?: (query: string) => ReactNode;
    footer?: ReactNode;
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
        {emptyMessage?.("new@example.com")}
        <button type="button" disabled={disabled} onClick={() => setOpen(true)}>
          Open assignee dropdown
        </button>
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
    TaskFormContent: ({ children }: { children: ReactNode }) => (
      <Dialog.Portal container={host}>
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
  state.states.mockResolvedValue([
    { id: "todo", name: "To do" },
    { id: "doing", name: "In progress" },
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
  if (label === "Priority") {
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Priority"]')!.click());
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) =>
        item.querySelector(".truncate")?.textContent?.toLowerCase() === (value === "none" ? "no priority" : value)
    )!;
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

async function renderEdit() {
  await act(() =>
    root.render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <EditTaskPanel slug="team" projectId="project" issueId="issue" onClose={state.close} />
      </SWRConfig>
    )
  );
}

it("prefills the shared task form and discards edits on cancel", async () => {
  await renderEdit();
  expect(host.textContent).toContain("Edit Task");
  expect(host.textContent).not.toContain("Start date");
  expect(host.textContent).toContain("Due date");
  expect(host.querySelector<HTMLInputElement>('[aria-label="Task name"]')?.value).toBe("Existing task");
  expect(host.querySelector<HTMLSelectElement>('[aria-label="Status"]')?.value).toBe("approved");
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
  await change("Task name", "Unsaved change");
  await act(() => button("Cancel").click());
  expect(state.close).toHaveBeenCalledOnce();
  expect(state.update).not.toHaveBeenCalled();
  expect(state.issue).not.toHaveBeenCalled();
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
  expect(state.update).toHaveBeenCalledExactlyOnceWith("project", "issue", { name: "Updated task" });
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
  expect(state.update).toHaveBeenCalledExactlyOnceWith("project", "issue", { section_id: null });
});

it("uses the shared priority menu when editing and saves the priority only on submit", async () => {
  await renderEdit();
  await change("Priority", "high");
  expect(host.querySelector('[aria-label="Priority"]')?.textContent).toBe("High");
  expect(state.update).not.toHaveBeenCalled();
  await save();
  expect(state.update).toHaveBeenCalledExactlyOnceWith("project", "issue", { priority: "high" });
});

it("matches the field list and keeps project-only actions disabled for private tasks", async () => {
  await render();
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
    priority: "medium",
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

it("shows the calendar schedule form with unavailable activity types and saves a personal task", async () => {
  await render({ target_date: "2026-10-30", priority: "none" }, true);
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
  await act(() => button("Invite: new@example.com").click());
  expect(state.pickerClose).toHaveBeenCalledOnce();
  expect(host.textContent).toContain("Editor access");
  await change("Invite email", "New@Example.com");
  await act(() => button("Invite on save").click());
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
  await act(() => button("Invite by email").click());
  await change("Invite email", "new@example.com");
  await act(() => button("Invite on save").click());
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
