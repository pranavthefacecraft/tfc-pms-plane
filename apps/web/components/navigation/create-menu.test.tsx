/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EUserPermissions } from "@plane/constants";
import { TopNavCreateMenu } from "./create-menu";

const state = vi.hoisted(() => ({
  role: 20,
  project: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@plane/i18n", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("swr", () => ({ useSWRConfig: () => ({ mutate: state.refresh }) }));
vi.mock("@/hooks/store/use-command-palette", () => ({
  useCommandPalette: () => ({ toggleCreateProjectModal: state.project }),
}));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({ data: { id: "user" } }),
  useUserPermissions: () => ({ allowPermissions: (roles: number[]) => roles.includes(state.role) }),
}));
vi.mock("@/components/profile/new-task-panel", () => ({
  NewTaskPanel: ({
    workspaceSlug,
    onClose,
    onSaved,
  }: {
    workspaceSlug: string;
    onClose: () => void;
    onSaved: () => void;
  }) => (
    <section aria-label="New task" data-workspace={workspaceSlug}>
      <button type="button" onClick={onClose}>
        Close task
      </button>
      <button
        type="button"
        onClick={() => {
          onSaved();
          onClose();
        }}
      >
        Save task
      </button>
    </section>
  ),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // oxlint-disable-next-line no-extend-native -- jsdom lacks the Web Animations API used by the real menu.
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  state.role = EUserPermissions.ADMIN;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  Reflect.deleteProperty(Element.prototype, "getAnimations");
  vi.unstubAllGlobals();
});

async function openMenu(compact = false) {
  await act(() => root.render(<TopNavCreateMenu workspaceSlug="thefacecraft" compact={compact} />));
  await act(() => host.querySelector("button")?.click());
}

function item(label: string) {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (element) => element.textContent === label
  );
}

it.each([
  [EUserPermissions.ADMIN, false],
  [EUserPermissions.ADMIN, true],
  [EUserPermissions.MEMBER, false],
  [EUserPermissions.MEMBER, true],
])("offers only Task and Project for role %s in compact mode %s", async (role, compact) => {
  state.role = role;
  await openMenu(compact);
  expect(Array.from(document.querySelectorAll('[role="menuitem"]'), (element) => element.textContent)).toEqual([
    "Task",
    "Project",
  ]);
  expect(host.querySelector("button")?.getAttribute("aria-label")).toBe("common.create");
  expect(host.querySelector("button")?.getAttribute("aria-expanded")).toBe("true");
});

it.each([false, true])("opens the shared task panel and closes the menu (compact: %s)", async (compact) => {
  await openMenu(compact);
  await act(() => item("Task")!.click());
  expect(host.querySelector('[aria-label="New task"]')?.getAttribute("data-workspace")).toBe("thefacecraft");
  expect(host.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
  await act(() => host.querySelector<HTMLButtonElement>("section button")!.click());
  expect(host.querySelector('[aria-label="New task"]')).toBeNull();
  expect(state.refresh).not.toHaveBeenCalled();
});

it("refreshes task and Activity caches after saving", async () => {
  await openMenu();
  await act(() => item("Task")!.click());
  await act(() => host.querySelectorAll<HTMLButtonElement>("section button")[1].click());
  expect(host.querySelector('[aria-label="New task"]')).toBeNull();
  expect(state.refresh).toHaveBeenCalledOnce();
  const matches = state.refresh.mock.calls[0][0] as (key: unknown) => boolean;
  expect(matches(["global-activity", "user"])).toBe(true);
  expect(matches(["my-profile-tasks", "user"])).toBe(true);
  expect(matches(["personal-tasks", "thefacecraft", "user"])).toBe(false);
  expect(matches(["activity-schedule", "thefacecraft"])).toBe(true);
  expect(matches(["personal-tasks", "other", "user"])).toBe(false);
});

it("opens the existing project creation modal and closes the menu", async () => {
  await openMenu();
  await act(() => item("Project")!.click());
  expect(state.project).toHaveBeenCalledWith(true);
  expect(host.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
});

it.each([EUserPermissions.GUEST, -1])("does not expose creation for role %s", async (role) => {
  state.role = role;
  await openMenu();
  expect(host.querySelector("button")).toBeNull();
  expect(document.querySelector('[role="menu"]')).toBeNull();
});

it("dismisses the menu with Escape", async () => {
  await openMenu();
  await act(() =>
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(host.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
});
