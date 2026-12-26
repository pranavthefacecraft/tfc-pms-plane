import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { TIssueOperations } from "../issue-detail";
import { PeekOverviewPriority, PeekOverviewProperties } from "./properties";

const state = vi.hoisted(() => ({
  issue: { id: "task", project_id: "project", state_id: "backlog", section_id: "section", priority: "none" },
}));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({ issue: { getIssueById: () => state.issue } }),
}));
vi.mock("@/hooks/store/use-member", () => ({ useMember: () => ({ getUserDetails: () => undefined }) }));
vi.mock("@/hooks/store/use-project", () => ({ useProject: () => ({ getProjectById: () => ({}) }) }));
vi.mock("@/components/dropdowns/estimate/estimate-select", () => ({ EstimateSelect: () => null }));
vi.mock("@/components/dropdowns/member/avatar", () => ({ ButtonAvatars: () => null }));
vi.mock("@/components/dropdowns/priority/priority-select", () => ({
  PrioritySelect: () => <span>Priority control</span>,
}));
vi.mock("@/components/project-sections/section-select", () => ({ SectionSelect: () => <span>Section control</span> }));
vi.mock("@/components/issues/parent-select-root", () => ({ IssueParentSelectRoot: () => null }));
vi.mock("../issue-detail/cycle-select", () => ({ IssueCycleSelect: () => null }));
vi.mock("../issue-detail/module-select", () => ({ IssueModuleSelect: () => null }));
vi.mock("../issue-detail/label", () => ({ IssueLabel: () => null }));

it.each([true, false])("hides preview State and Start date for disabled=%s without mutating the task", (disabled) => {
  const operations = {
    fetch: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
  } satisfies TIssueOperations;
  const html = renderToStaticMarkup(
    <PeekOverviewProperties
      workspaceSlug="workspace"
      projectId="project"
      issueId="task"
      disabled={disabled}
      issueOperations={operations}
    />
  );
  expect(html).not.toContain("common.state");
  expect(html).not.toContain("work-item-state-select");
  expect(html).not.toContain("common.order_by.start_date");
  expect(html).toContain("Section control");
  expect(html).toContain("Priority control");
  expect(state.issue.state_id).toBe("backlog");
  expect(operations.update).not.toHaveBeenCalled();
});

it.each([true, false])("uses the shared drawer priority menu with disabled=%s", async (disabled) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
  Reflect.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  const operations = {
    fetch: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
  } satisfies TIssueOperations;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <PeekOverviewPriority
          workspaceSlug="workspace"
          projectId="project"
          issueId="task"
          disabled={disabled}
          issueOperations={operations}
          compact
        />
      )
    );
    const trigger = host.querySelector<HTMLButtonElement>('[data-testid="work-item-priority-select"]');
    if (disabled) {
      expect(trigger).toBeNull();
      expect(operations.update).not.toHaveBeenCalled();
    } else {
      await act(async () => trigger!.click());
      const options = [...document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
      expect(options.map((option) => option.querySelector(".truncate")?.textContent)).toEqual([
        "No Priority",
        "Low",
        "Medium",
        "High",
        "Urgent",
      ]);
      expect(options[0].getAttribute("aria-checked")).toBe("true");
      const highBadge = options[3].querySelector('[aria-hidden="true"]')!;
      expect(highBadge.classList.contains("bg-[#DC2626]")).toBe(true);
      expect(highBadge.classList.contains("text-white")).toBe(true);
      await act(async () => options[3].click());
      expect(operations.update).toHaveBeenCalledExactlyOnceWith("workspace", "project", "task", { priority: "high" });
    }
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
    if (animationsDescriptor) Reflect.defineProperty(Element.prototype, "getAnimations", animationsDescriptor);
    else Reflect.deleteProperty(Element.prototype, "getAnimations");
  }
});

it.each([true, false])("renders selected High priority in red with disabled=%s", (disabled) => {
  const previous = state.issue.priority;
  state.issue.priority = "high";
  try {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      <PeekOverviewPriority
        workspaceSlug="workspace"
        projectId="project"
        issueId="task"
        disabled={disabled}
        issueOperations={{ fetch: vi.fn(), update: vi.fn(), remove: vi.fn() }}
        compact
      />
    );
    const badge = host.querySelector("span.bg-\\[\\#DC2626\\]")!;
    expect(badge).not.toBeNull();
    expect(badge.classList.contains("text-white")).toBe(true);
  } finally {
    state.issue.priority = previous;
  }
});
