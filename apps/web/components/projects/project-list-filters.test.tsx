import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ProjectListFilters } from "./project-list-filters";
import { EMPTY_LIST_FILTERS } from "./project-list.helpers";
import type { TProjectListFilters } from "./project-list.helpers";

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const apply = vi.fn();
const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
beforeEach(() => {
  apply.mockReset();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  Reflect.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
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
function FiltersHarness({ initial }: { initial: TProjectListFilters }) {
  const [filters, setFilters] = useState(initial);
  return (
    <ProjectListFilters
      filters={filters}
      onApply={(next) => {
        apply(next);
        setFilters(next);
      }}
      spacious
    />
  );
}
async function render(initial = EMPTY_LIST_FILTERS) {
  await act(async () => root.render(<FiltersHarness initial={initial} />));
  await clickTrigger();
}
async function clickTrigger() {
  await act(async () => host.querySelector<HTMLButtonElement>("button")!.click());
}
const popup = () => document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Filter project tasks"]')!;
const category = (title: string) =>
  [...popup().querySelectorAll("label[for]")]
    .find((label) => label.textContent?.trim() === title)!
    .querySelector<HTMLElement>('[role="checkbox"]')!;
const option = (title: string) =>
  [...popup().querySelectorAll("label")]
    .find((label) => label.textContent?.trim() === title)!
    .querySelector<HTMLInputElement>('input[type="checkbox"]')!;
async function clickOption(title: string) {
  await act(async () => option(title).click());
}
async function clickAction(title: string) {
  await act(async () =>
    [...popup().querySelectorAll("button")].find((button) => button.textContent === title)!.click()
  );
}

it("shows compact category rows and expands existing choices inline without applying draft edits", async () => {
  await render();
  expect(popup().textContent).toContain("Filter Tasks");
  expect([...popup().querySelectorAll("label[for]")].map((item) => item.textContent?.trim())).toEqual([
    "Completion Status",
    "Assigned To",
    "Priority",
    "Due date",
  ]);
  expect(popup().textContent).not.toContain("Not completed");
  expect(popup().textContent).not.toContain("Urgent");
  await act(async () => category("Completion Status").closest("label")!.click());
  expect(category("Completion Status").getAttribute("aria-expanded")).toBe("true");
  await clickOption("Completed");
  await act(async () => category("Priority").click());
  await clickOption("Urgent");
  expect(apply).not.toHaveBeenCalled();
  await clickAction("Apply");
  expect(apply).toHaveBeenCalledExactlyOnceWith({
    ...EMPTY_LIST_FILTERS,
    statuses: ["completed"],
    priorities: ["urgent"],
  });
  expect(host.querySelector("button")?.getAttribute("aria-label")).toBe("Filter (2 active)");
});

it("reopens active categories and clears only an unchecked category when Apply is clicked", async () => {
  await render({ ...EMPTY_LIST_FILTERS, due: ["today"], assignees: ["me"] });
  expect(category("Assigned To").getAttribute("aria-checked")).toBe("true");
  expect(option("Assigned to me").checked).toBe(true);
  expect(option("Today").checked).toBe(true);
  await act(async () => category("Assigned To").click());
  expect(popup().textContent).not.toContain("Assigned to me");
  expect(apply).not.toHaveBeenCalled();
  await clickAction("Apply");
  expect(apply).toHaveBeenCalledExactlyOnceWith({ ...EMPTY_LIST_FILTERS, due: ["today"] });
});

it("discards unapplied changes on close and keeps Reset pending until Apply", async () => {
  await render({ ...EMPTY_LIST_FILTERS, priorities: ["low"] });
  await clickOption("Urgent");
  await act(async () => category("Due date").click());
  await clickOption("Today");
  await clickTrigger();
  await clickTrigger();
  expect(option("Low").checked).toBe(true);
  expect(option("Urgent").checked).toBe(false);
  expect(category("Due date").getAttribute("aria-checked")).toBe("false");
  await clickAction("Reset");
  expect(apply).not.toHaveBeenCalled();
  expect(
    [...popup().querySelectorAll('[role="checkbox"]')].every((item) => item.getAttribute("aria-checked") === "false")
  ).toBe(true);
  expect(popup().textContent).not.toContain("Urgent");
  await clickAction("Apply");
  expect(apply).toHaveBeenCalledExactlyOnceWith(EMPTY_LIST_FILTERS);
  expect(host.querySelector("button")?.getAttribute("aria-label")).toBe("Filter");
});
