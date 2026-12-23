/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, useContext } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { SWRConfig } from "swr";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { ManageAccountPage } from "./manage-account";
import { WorkspaceNavigationContext } from "@/lib/workspace-navigation";

const mocks = vi.hoisted(() => ({
  user: {
    id: "user-1",
    first_name: "Alice Maria",
    last_name: "Doe",
    email: "alice@example.test",
    avatar_url: "",
    user_timezone: "UTC",
  },
  profile: { role: "Manager", language: "en", start_of_the_week: 0, theme: { theme: "light" } },
  settings: { workspace: { last_workspace_slug: "team", fallback_workspace_slug: "personal" } },
  workspaces: {
    team: { id: "team", slug: "team", name: "Team", is_personal: false, role: 20, created_at: "2026-01-01" },
    personal: {
      id: "personal",
      slug: "personal",
      name: "Personal",
      is_personal: true,
      role: 20,
      created_at: "2026-01-01",
    },
  },
  updateUser: vi.fn(),
  updateProfile: vi.fn(),
  updateTheme: vi.fn(),
  changePassword: vi.fn(),
  requestCSRFToken: vi.fn(),
  fetchPreferences: vi.fn(),
  updatePreferences: vi.fn(),
  toast: vi.fn(),
  permissions: vi.fn(),
}));

vi.mock("mobx-react", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  observer: (component: unknown) => component,
}));
vi.mock("@plane/blocks/toast", () => ({ setToast: mocks.toast }));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({
    data: mocks.user,
    userProfile: { data: mocks.profile },
    updateCurrentUser: mocks.updateUser,
    changePassword: mocks.changePassword,
  }),
  useUserProfile: () => ({
    data: mocks.profile,
    isLoading: false,
    updateUserProfile: mocks.updateProfile,
    updateUserTheme: mocks.updateTheme,
  }),
  useUserPermissions: () => ({
    fetchUserWorkspaceInfo: mocks.permissions,
    fetchUserProjectPermissions: mocks.permissions,
  }),
  useUserSettings: () => ({ data: mocks.settings }),
}));
vi.mock("@/hooks/store/use-member", () => ({
  useMember: () => ({ workspace: { fetchWorkspaceMembers: mocks.permissions } }),
}));
vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => ({ workspaces: mocks.workspaces, loader: false }),
}));
vi.mock("@/hooks/store/use-instance", () => ({ useInstance: () => ({ config: { is_smtp_configured: true } }) }));
vi.mock("@/services/user.service", () => ({
  UserService: class {
    currentUserEmailNotificationSettings = mocks.fetchPreferences;
    updateCurrentUserEmailNotificationSettings = mocks.updatePreferences;
  },
}));
vi.mock("@/services/auth.service", () => ({
  AuthService: class {
    requestCSRFToken = mocks.requestCSRFToken;
  },
}));
vi.mock("@/components/core/page-title", () => ({ PageHead: () => null }));
vi.mock("@/components/common/modal/global", () => ({ GlobalModals: () => null }));
vi.mock("@/components/recorder/recorder-provider", () => ({
  RecorderProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/workspace/project-shell", () => ({
  ProjectShell: ({ children }: { children: ReactNode }) => (
    <div data-shell data-workspace={useContext(WorkspaceNavigationContext)}>
      {children}
    </div>
  ),
}));
vi.mock("@/components/core/modals/change-email-modal", () => ({
  ChangeEmailModal: () => <div role="dialog">Change email dialog</div>,
}));
vi.mock("@/components/core/modals/user-image-upload-modal", () => ({
  UserImageUploadModal: ({ onSuccess }: { onSuccess: (url: string) => void }) => (
    <button type="button" onClick={() => onSuccess("new-avatar")}>
      Upload photo
    </button>
  ),
}));
vi.mock("@/components/global/timezone-select", () => ({
  TimezoneSelect: ({
    value,
    onChange,
    disabled,
  }: {
    value: string;
    onChange: (value: string) => void;
    disabled: boolean;
  }) => (
    <select aria-label="Time Zone" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
      <option value="UTC">UTC</option>
      <option value="Asia/Makassar">Asia/Makassar</option>
    </select>
  ),
}));
vi.mock("@/components/account/deactivate-account-modal", () => ({
  DeactivateAccountModal: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog">
      Confirm account deactivation
      <button type="button" onClick={onClose}>
        Cancel deactivation
      </button>
    </div>
  ),
}));
vi.mock("@/components/workspace/sidebar/add-organization-dialog", () => ({
  AddOrganizationDialog: () => <div role="dialog">Add organisation dialog</div>,
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");

beforeAll(() => {
  Reflect.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
});
afterAll(() => {
  if (animationsDescriptor) Reflect.defineProperty(Element.prototype, "getAnimations", animationsDescriptor);
  else Reflect.deleteProperty(Element.prototype, "getAnimations");
});
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  vi.clearAllMocks();
  mocks.user = {
    id: "user-1",
    first_name: "Alice Maria",
    last_name: "Doe",
    email: "alice@example.test",
    avatar_url: "",
    user_timezone: "UTC",
  };
  mocks.profile = { role: "Manager", language: "en", start_of_the_week: 0, theme: { theme: "light" } };
  mocks.settings = { workspace: { last_workspace_slug: "team", fallback_workspace_slug: "personal" } };
  mocks.updateUser.mockImplementation(async (values: Partial<typeof mocks.user>) => Object.assign(mocks.user, values));
  mocks.updateProfile.mockImplementation(async (values: Partial<typeof mocks.profile>) =>
    Object.assign(mocks.profile, values)
  );
  mocks.fetchPreferences.mockResolvedValue({
    property_change: true,
    state_change: true,
    issue_completed: false,
    comment: true,
    mention: false,
  });
  mocks.updatePreferences.mockResolvedValue({});
  mocks.permissions.mockResolvedValue(undefined);
  mocks.requestCSRFToken.mockResolvedValue({ csrf_token: "test-token" });
  mocks.changePassword.mockResolvedValue(undefined);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function render() {
  await act(async () =>
    root.render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <MemoryRouter>
          <ManageAccountPage />
        </MemoryRouter>
      </SWRConfig>
    )
  );
}
function setInput(id: string, value: string, container: ParentNode = host) {
  const input = container.querySelector<HTMLInputElement>(id)!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
function button(text: string) {
  return [...host.querySelectorAll("button")].find((item) => item.textContent?.trim() === text)!;
}

it("shows account cards and organisations without the advanced profile form", async () => {
  await render();
  expect(host.querySelector("[data-shell]")?.getAttribute("data-workspace")).toBe("personal");
  expect(mocks.permissions).toHaveBeenCalledWith("personal");
  expect([...host.querySelectorAll("h1, h2")].map((node) => node.textContent)).toEqual([
    "Manage Account",
    "My Profile",
    "Sign-In & Security",
    "Personal Preferences",
    "Organisations",
  ]);
  expect(host.querySelector('a[href="/personal/"]')?.textContent).toContain("Personal");
  expect(host.querySelector('a[href="/team/"]')?.textContent).toContain("Team");
  expect(host.textContent).toContain("Login history unavailable");
  expect(host.textContent).not.toContain("Advanced profile settings");
  expect(host.querySelector('a[href="/settings/profile/notifications/"]')).not.toBeNull();
  expect(host.querySelector('a[href="/settings/profile/api-tokens/"]')).not.toBeNull();
  expect(host.textContent).not.toContain("More preferences");
  expect(host.textContent).toContain("Theme");
  expect(host.textContent).toContain("Language");
  expect(host.textContent).toContain("First day of the week");
  expect(host.querySelectorAll('select[aria-label="Time Zone"]')).toHaveLength(1);
});

it("offers management links for the current organisation", async () => {
  await render();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Manage Team"]')!.click());
  const menu = document.body.querySelector<HTMLElement>('[role="menu"]')!;
  expect(menu.querySelector('a[href="/team/projects/"]')?.textContent).toContain("View Projects");
  expect(menu.querySelector('a[href="/team/settings/"]')?.textContent).toContain("Manage Organisation");
  expect(menu.querySelector('a[href="/team/pms-settings/teammates/"]')?.textContent).toContain("Manage Teams");
  expect(menu.querySelector('a[href="/team/settings/members/"]')?.textContent).toContain("Manage People");
});

it("uses the available fallback organisation when the last one is unavailable", async () => {
  mocks.settings.workspace.last_workspace_slug = "missing";
  await render();
  expect(host.querySelector('[aria-label="Manage Personal"]')).not.toBeNull();
});

it("keeps management actions unavailable to guests", async () => {
  mocks.workspaces.team.role = 5;
  try {
    await render();
    await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Manage Team"]')!.click());
    const menu = document.body.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu.querySelector('a[href="/team/projects/"]')).not.toBeNull();
    expect(menu.querySelectorAll('[role="menuitem"][aria-disabled="true"]')).toHaveLength(3);
    expect(menu.querySelector('a[href="/team/settings/"]')).toBeNull();
  } finally {
    mocks.workspaces.team.role = 20;
  }
});

it("keeps the password dialog open after failure and closes it after a successful update", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await render();
  await act(() => button("Change Password").click());
  const dialog = document.body.querySelector('[role="dialog"]')!;
  expect(dialog.querySelector("#old_password")).not.toBeNull();
  expect(host.querySelector("#old_password")).toBeNull();
  await act(() => {
    setInput("#old_password", "OldPassword1!", dialog);
    setInput("#new_password", "NewPassword1!", dialog);
    setInput("#confirm_password", "NewPassword1!", dialog);
  });
  mocks.changePassword.mockRejectedValueOnce(new Error("offline"));
  await act(async () => dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
  expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
  await act(async () => dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
  expect(mocks.changePassword).toHaveBeenCalledWith("test-token", {
    old_password: "OldPassword1!",
    new_password: "NewPassword1!",
  });
  await vi.waitFor(() => expect(document.body.querySelector('[role="dialog"]')).toBeNull());
});

it("shows account deactivation and opens the confirmation dialog", async () => {
  await render();
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  await act(() => button("Deactivate account").click());
  expect(host.querySelector('[role="dialog"]')?.textContent).toContain("Confirm account deactivation");
  await act(() => button("Cancel deactivation").click());
  expect(host.querySelector('[role="dialog"]')).toBeNull();
});

it("saves the full name and job title, preserving multi-word first names", async () => {
  await render();
  await act(() => {
    setInput("#account-full-name", "Alice Marie Doe");
    setInput("#account-job-title", "Director");
  });
  await act(async () => button("Save Changes").click());
  expect(mocks.updateUser).toHaveBeenCalledWith({ first_name: "Alice Marie", last_name: "Doe" });
  expect(mocks.updateProfile).toHaveBeenCalledWith({ role: "Director" });
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "success" }));
});

it("retains drafts and reports an error when saving fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.updateProfile.mockRejectedValueOnce(new Error("offline"));
  await render();
  await act(() => setInput("#account-job-title", "Director"));
  await act(async () => button("Save Changes").click());
  expect(host.querySelector<HTMLInputElement>("#account-job-title")?.value).toBe("Director");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not save");
  await act(() => button("Cancel").click());
  expect(host.querySelector<HTMLInputElement>("#account-job-title")?.value).toBe("Manager");
});

it("persists notification changes and retains the old value on failure", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await render();
  const mention = [...host.querySelectorAll("label")]
    .find((label) => label.textContent?.trim() === "Mentions")!
    .querySelector("input")!;
  expect(mention.checked).toBe(false);
  mocks.updatePreferences.mockRejectedValueOnce(new Error("offline"));
  await act(async () => mention.click());
  expect(mention.checked).toBe(false);
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
  await act(async () => mention.click());
  expect(mocks.updatePreferences).toHaveBeenLastCalledWith({ mention: true });
  expect(mention.checked).toBe(true);
});

it("updates the time zone and profile picture through existing account APIs", async () => {
  await render();
  const timezone = host.querySelector<HTMLSelectElement>('select[aria-label="Time Zone"]')!;
  await act(async () => {
    timezone.value = "Asia/Makassar";
    timezone.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(mocks.updateUser).toHaveBeenCalledWith({ user_timezone: "Asia/Makassar" });
  await act(() => button("Change Photo").click());
  await act(async () => button("Upload photo").click());
  expect(mocks.updateUser).toHaveBeenCalledWith({ avatar_url: "new-avatar" });
});
