import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import type { TAuthOptions } from "./auth-options";
import { SignInForm } from "./sign-in";

const mocks = vi.hoisted(() => ({ csrf: vi.fn(), check: vi.fn(), code: vi.fn(), oauth: vi.fn() }));
vi.mock("@/services/auth.service", () => ({
  AuthService: class {
    requestCSRFToken = mocks.csrf;
    emailCheck = mocks.check;
    generateUniqueCode = mocks.code;
  },
}));
vi.mock("@plane/i18n", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("./unique-code", () => ({
  AuthUniqueCodeForm: ({ email, nextPath, options }: { email: string; nextPath?: string; options: TAuthOptions }) => (
    <form aria-label="Email code sign-in" data-email={email} data-next={nextPath}>
      <input type="hidden" name="remember_me_choice" value={String(options.rememberMe)} />
    </form>
  ),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let nativeSubmit: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  mocks.csrf.mockResolvedValue({ csrf_token: "test-csrf" });
  mocks.check.mockResolvedValue({ existing: true, status: "CREDENTIAL" });
  mocks.code.mockResolvedValue({});
  nativeSubmit = vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(() => {});
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await render();
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function render(allowSignup = true, googleEnabled = true) {
  await act(() =>
    root.render(
      <MemoryRouter>
        <SignInForm
          defaultEmail=""
          nextPath="/invitation"
          allowSignup={allowSignup}
          allowMagicCode
          isSMTPConfigured
          oAuthOptions={[
            {
              id: "google",
              text: "Sign in with Google",
              icon: <span>G</span>,
              enabled: googleEnabled,
              onClick: mocks.oauth,
            },
          ]}
        />
      </MemoryRouter>
    )
  );
}
async function fill(name: string, value: string) {
  const input = host.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function ready() {
  await fill("email", "guest@example.com");
  await fill("password", "Existing-password9!");
}
async function submit() {
  await act(async () =>
    host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
}

it("shows both fields, the supplied text, password visibility, and available providers", async () => {
  expect(host.querySelector("h1")?.textContent).toBe("Welcome Back");
  expect(host.textContent).toContain("Sign in to your Clevdex account.");
  expect(host.querySelector<HTMLInputElement>('[name="email"]')?.placeholder).toBe("you@company.com");
  expect(host.querySelector<HTMLInputElement>('[name="password"]')?.autocomplete).toBe("current-password");
  expect(host.querySelector<HTMLButtonElement>('[type="submit"]')?.textContent).toBe("Sign In");
  expect(host.querySelector<HTMLButtonElement>('[type="submit"]')?.disabled).toBe(true);
  expect(host.querySelector('a[href="/sign-up/"]')?.textContent).toBe("Create Account");
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Microsoft sign-in is not available"]')?.disabled).toBe(
    true
  );
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Sign in with Google"]')!.click());
  expect(mocks.oauth).toHaveBeenCalledOnce();
  await fill("password", "secret");
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Show password"]')!.click());
  expect(host.querySelector<HTMLInputElement>('[name="password"]')?.type).toBe("text");
  await render(false, false);
  expect(host.querySelector('a[href="/sign-up/"]')).toBeNull();
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Sign in with Google"]')?.disabled).toBe(true);
});

it.each([false, true])(
  "posts credentials, CSRF, destination and remember choice (%s) through native sign-in",
  async (remember) => {
    await ready();
    if (remember) await act(() => host.querySelector<HTMLInputElement>('[name="remember_me"]')!.click());
    const form = host.querySelector("form")!;
    expect(form.getAttribute("action")).toMatch(/\/auth\/sign-in\/$/);
    expect(form.method).toBe("post");
    await submit();
    expect(mocks.check).toHaveBeenCalledWith({ email: "guest@example.com" });
    expect(nativeSubmit).toHaveBeenCalledOnce();
    const data = new FormData(form);
    expect(data.get("email")).toBe("guest@example.com");
    expect(data.get("password")).toBe("Existing-password9!");
    expect(data.get("csrfmiddlewaretoken")).toBe("test-csrf");
    expect(data.get("next_path")).toBe("/invitation");
    expect(data.get("remember_me_choice")).toBe(String(remember));
    await submit();
    expect(nativeSubmit).toHaveBeenCalledOnce();
  }
);

it.each(["missing token", "network failure"])("blocks native submission on %s and allows retry", async (failure) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await ready();
  if (failure === "missing token") mocks.csrf.mockResolvedValueOnce({});
  else mocks.check.mockRejectedValueOnce(new Error("Offline"));
  await submit();
  expect(nativeSubmit).not.toHaveBeenCalled();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Please try again");
  expect(host.querySelector<HTMLInputElement>('[name="password"]')?.value).toBe("Existing-password9!");
  expect(host.querySelector<HTMLButtonElement>('[type="submit"]')?.disabled).toBe(false);
  await submit();
  expect(nativeSubmit).toHaveBeenCalledOnce();
});

it("retains email-code accounts and their remember preference instead of posting a password", async () => {
  mocks.check.mockResolvedValueOnce({ existing: true, status: "MAGIC_CODE" });
  await ready();
  await act(() => host.querySelector<HTMLInputElement>('[name="remember_me"]')!.click());
  await submit();
  expect(mocks.code).toHaveBeenCalledWith({ email: "guest@example.com" });
  expect(nativeSubmit).not.toHaveBeenCalled();
  const form = host.querySelector("form")!;
  expect(form.getAttribute("aria-label")).toBe("Email code sign-in");
  expect(form.getAttribute("data-email")).toBe("guest@example.com");
  expect(form.getAttribute("data-next")).toBe("/invitation");
  expect(host.querySelector<HTMLInputElement>('[name="remember_me_choice"]')?.value).toBe("true");
});

it("allows code sign-in without a password and keeps recovery linked to the entered email", async () => {
  await fill("email", "guest+board@example.com");
  expect(host.querySelector('a[href^="/accounts/forgot-password/"]')?.getAttribute("href")).toBe(
    "/accounts/forgot-password/?email=guest%2Bboard%40example.com"
  );
  await act(() =>
    [...host.querySelectorAll("button")].find((button) => button.textContent === "Sign in with a code")!.click()
  );
  expect(mocks.code).toHaveBeenCalledWith({ email: "guest+board@example.com" });
  expect(host.querySelector("form")?.getAttribute("aria-label")).toBe("Email code sign-in");
  expect(nativeSubmit).not.toHaveBeenCalled();
});
