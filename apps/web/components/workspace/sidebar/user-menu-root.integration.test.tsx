import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { UserMenuRoot } from "./user-menu-root";

const state = vi.hoisted(() => ({ push: vi.fn(), update: vi.fn() }));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: state.push }) }));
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

it("opens the redesigned menu and preserves workspace switching in More", async () => {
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
    expect(document.body.textContent).toContain("Add Organization");
    expect(document.body.textContent).toContain("PMS Settings");
    const more = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) =>
      item.textContent?.includes("More")
    );
    expect(more).toBeDefined();
    await act(() => more!.click());
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    const other = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) =>
      item.textContent?.includes("Other")
    );
    expect(other).toBeDefined();
    await act(() => other!.click());
    expect(state.update).toHaveBeenCalledWith({ last_workspace_id: "other" });
    expect(state.push).toHaveBeenCalledWith("/other");
  } finally {
    await act(() => root.unmount());
    host.remove();
  }
});
