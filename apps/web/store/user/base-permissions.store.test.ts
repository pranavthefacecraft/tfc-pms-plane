import { beforeEach, expect, it, vi } from "vitest";
import type { IWorkspaceMemberMe } from "@plane/types";
import type { RootStore } from "@/store/root.store";
import { BaseUserPermissionStore } from "./base-permissions.store";

const state = vi.hoisted(() => ({ workspaceMemberMe: vi.fn() }));

vi.mock("@/services/workspace.service", () => ({
  WorkspaceService: class {
    workspaceMemberMe = state.workspaceMemberMe;
  },
}));
vi.mock("@/services/project/project-member.service", () => ({ default: {} }));
vi.mock("@/services/user.service", () => ({ default: {} }));

beforeEach(() => {
  vi.resetAllMocks();
});

it("loads background workspace permissions without interrupting an active workspace load", async () => {
  const store = new BaseUserPermissionStore({} as RootStore);
  let resolveForeground!: (value: IWorkspaceMemberMe) => void;
  let resolveBackground!: (value: IWorkspaceMemberMe) => void;
  const foreground = new Promise<IWorkspaceMemberMe>((resolve) => {
    resolveForeground = resolve;
  });
  const background = new Promise<IWorkspaceMemberMe>((resolve) => {
    resolveBackground = resolve;
  });
  const member = { role: 20 } as IWorkspaceMemberMe;
  state.workspaceMemberMe.mockReturnValueOnce(foreground).mockReturnValueOnce(background);

  const first = store.fetchUserWorkspaceInfo("current");
  expect(store.loader).toBe(true);
  const second = store.fetchUserWorkspaceInfo("other", { background: true });
  resolveBackground(member);
  await second;
  expect(store.loader).toBe(true);
  expect(store.workspaceInfoBySlug("other")).toEqual(member);
  resolveForeground(member);
  await first;
  expect(store.loader).toBe(false);
  expect(store.workspaceInfoBySlug("current")).toEqual(member);
});

it("surfaces background permission failures without starting the workspace loader", async () => {
  const store = new BaseUserPermissionStore({} as RootStore);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  state.workspaceMemberMe.mockRejectedValue(new Error("offline"));

  try {
    await expect(store.fetchUserWorkspaceInfo("other", { background: true })).rejects.toThrow("offline");
    expect(store.loader).toBe(false);
    expect(store.workspaceInfoBySlug("other")).toBeUndefined();
  } finally {
    log.mockRestore();
  }
});
