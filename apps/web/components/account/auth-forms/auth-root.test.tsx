import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EAuthModes } from "@plane/constants";
import { AuthRoot } from "./auth-root";

const state = vi.hoisted(() => ({ password: true }));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/hooks/store/use-instance", () => ({
  useInstance: () => ({ config: { is_email_password_enabled: state.password, is_magic_login_enabled: true } }),
}));
vi.mock("@/hooks/oauth", () => ({ useOAuthConfig: () => ({ isOAuthEnabled: false, oAuthOptions: [] }) }));
vi.mock("@makeplane/propel/components/banner", () => ({
  Banner: ({ description }: { description: string }) => <p role="alert">{description}</p>,
}));
vi.mock("./sign-up", () => ({
  SignUpForm: ({ defaultEmail, nextPath }: { defaultEmail: string; nextPath?: string }) => (
    <form aria-label="Single-screen signup" data-email={defaultEmail} data-next={nextPath} />
  ),
}));
vi.mock("./sign-in", () => ({
  SignInForm: ({ defaultEmail, nextPath }: { defaultEmail: string; nextPath?: string }) => (
    <form aria-label="Single-screen signin" data-email={defaultEmail} data-next={nextPath} />
  ),
}));
vi.mock("./form-root", () => ({ AuthFormRoot: () => <form aria-label="Existing auth flow" /> }));
vi.mock("./auth-header", () => ({
  AuthHeader: () => <h1>Existing auth header</h1>,
  AuthHeaderBase: () => null,
}));
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.password = true;
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  vi.unstubAllGlobals();
});
async function render(mode: EAuthModes, path = "/sign-up?email=guest%40example.com&next_path=%2Finvitation") {
  await act(() =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <AuthRoot authMode={mode} />
      </MemoryRouter>
    )
  );
}
it("uses single-screen password signup with prefilled email and invitation destination", async () => {
  await render(EAuthModes.SIGN_UP);
  expect(host.querySelector("form")?.getAttribute("aria-label")).toBe("Single-screen signup");
  expect(host.querySelector("form")?.getAttribute("data-email")).toBe("guest@example.com");
  expect(host.querySelector("form")?.getAttribute("data-next")).toBe("/invitation");
  expect(host.textContent).not.toContain("By creating an account");
});
it("keeps magic-code signup and sign-in in the existing flow", async () => {
  state.password = false;
  await render(EAuthModes.SIGN_UP);
  expect(host.querySelector("form")?.getAttribute("aria-label")).toBe("Existing auth flow");
  await act(() => root.unmount());
  root = createRoot(host);
  await render(EAuthModes.SIGN_IN);
  expect(host.querySelector("form")?.getAttribute("aria-label")).toBe("Existing auth flow");
});
it("uses single-screen password sign-in with prefilled email and invitation destination", async () => {
  await render(EAuthModes.SIGN_IN, "/?email=guest%40example.com&next_path=%2Finvitation");
  expect(host.querySelector("form")?.getAttribute("aria-label")).toBe("Single-screen signin");
  expect(host.querySelector("form")?.getAttribute("data-email")).toBe("guest@example.com");
  expect(host.querySelector("form")?.getAttribute("data-next")).toBe("/invitation");
  expect(host.textContent).not.toContain("Existing auth header");
});
it("keeps password errors visible above the new sign-in form", async () => {
  await render(EAuthModes.SIGN_IN, "/?email=guest%40example.com&error_code=5065");
  expect(host.querySelector('[role="alert"]')).not.toBeNull();
  expect(host.querySelector("form")?.getAttribute("aria-label")).toBe("Single-screen signin");
});
it("shows server authentication errors above the signup form", async () => {
  await render(EAuthModes.SIGN_UP, "/sign-up?error_code=5045");
  expect(host.querySelector('[role="alert"]')).not.toBeNull();
  expect(host.querySelector("form")?.getAttribute("aria-label")).toBe("Single-screen signup");
});
