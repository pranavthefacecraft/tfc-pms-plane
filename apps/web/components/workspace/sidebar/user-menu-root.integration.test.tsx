import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { UserMenuRoot } from "./user-menu-root";

const state = vi.hoisted(() => ({ push: vi.fn(), update: vi.fn(), create: vi.fn() }));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: state.push }) }));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => ({ push: state.push }) }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@plane/blocks/toast", () => ({ setToast: vi.fn() }));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({
    data: { id: "user", first_name: "Pat", last_name: "Lee", email: "pat@example.com" },
    signOut: vi.fn(),
  }),
  useUserProfile: () => ({ updateUserProfile: state.update }),
}));
vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => ({
    currentWorkspace: { id: "team", slug: "team", name: "Team" },
    createWorkspace: state.create,
    workspaces: {
      team: { id: "team", slug: "team", name: "Team" },
      other: { id: "other", slug: "other", name: "Other" },
    },
  }),
}));
vi.mock("@/hooks/store/use-instance", () => ({ useInstance: () => ({ config: {} }) }));
vi.mock("@/hooks/store/use-app-theme", () => ({ useAppTheme: () => ({ toggleAnySidebarDropdown: vi.fn() }) }));
vi.mock("./out-of-office", () => ({ OutOfOfficeStatus: () => null, OutOfOfficeDialog: () => null }));

const animationsDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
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
  // oxlint-disable-next-line no-extend-native -- JSDOM lacks the Web Animations API used by the menu.
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
  state.update.mockResolvedValue({});
});
afterEach(() => {
  // oxlint-disable-next-line no-extend-native -- Restore the original browser API descriptor after the test.
  if (animationsDescriptor) Object.defineProperty(Element.prototype, "getAnimations", animationsDescriptor);
  else Reflect.deleteProperty(Element.prototype, "getAnimations");
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("opens the redesigned menu and organization dialog using the real menu components", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <MemoryRouter>
          <UserMenuRoot showInitial />
        </MemoryRouter>
      )
    );
    await act(() => host.querySelector<HTMLButtonElement>("button")!.click());
    expect(document.body.textContent).toContain("View Profile");
    expect(document.querySelector('a[href="/team/profile/user/?view=profile"]')).not.toBeNull();
    expect(document.body.textContent).toContain("Add Organisation");
    expect(document.body.textContent).toContain("Manage Account");
    expect(document.body.textContent).not.toContain("PMS Settings");
    expect(document.body.textContent).not.toContain("More");
    const add = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) =>
      item.textContent?.includes("Add Organisation")
    );
    expect(add).toBeDefined();
    await act(() => add!.click());
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Add Organisation");
    expect(document.querySelector('input[id="organization-name"]')).not.toBeNull();
  } finally {
    await act(() => root.unmount());
    host.remove();
  }
});
