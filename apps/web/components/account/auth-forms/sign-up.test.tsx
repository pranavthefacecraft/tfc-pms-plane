import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { SignUpForm } from "./sign-up";

const mocks = vi.hoisted(() => ({ send: vi.fn(), verify: vi.fn(), oauth: vi.fn() }));
vi.mock("@/services/auth.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/auth.service")>()),
  AuthService: class {
    sendSignupCode = mocks.send;
    verifySignup = mocks.verify;
  },
}));
vi.mock("@plane/blocks/auth", () => ({ PasswordStrengthIndicator: () => <p>Use a stronger password</p> }));
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  mocks.send.mockResolvedValue({ resend_after: 60, expires_in: 600 });
  mocks.verify.mockRejectedValue({ error_code: 5092 });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() =>
    root.render(
      <MemoryRouter>
        <SignUpForm
          defaultEmail=""
          nextPath="/invitation"
          oAuthOptions={[
            { id: "google", text: "Sign up with Google", icon: <span>G</span>, enabled: true, onClick: mocks.oauth },
          ]}
        />
      </MemoryRouter>
    )
  );
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function fill(name: string, value: string) {
  const input = host.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function ready(password = "A-long-Password9!") {
  await fill("full_name", "Jane Doe");
  await fill("email", "jane@example.com");
  await fill("password", password);
  await act(() => host.querySelector<HTMLInputElement>('[name="accepted_terms"]')!.click());
}
async function submit() {
  await act(async () =>
    host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
}
it("matches the signup text, fields and provider behavior", async () => {
  expect(host.textContent).toContain("Create Your Account");
  expect(host.textContent).toContain("Start helping your customers with Clevdex.");
  expect(host.querySelector<HTMLInputElement>('[name="full_name"]')?.placeholder).toBe("Your name");
  expect(host.querySelector<HTMLInputElement>('[name="email"]')?.placeholder).toBe("you@company.com");
  expect(host.querySelector('[name="confirm_password"]')).toBeNull();
  expect(host.querySelector('a[href="/sign-in/"]')?.textContent).toBe("Sign In");
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Microsoft sign-up is not available"]')?.disabled).toBe(
    true
  );
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Sign up with Google"]')!.click());
  expect(mocks.oauth).toHaveBeenCalledOnce();
  await fill("password", "secret");
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Show password"]')!.click());
  expect(host.querySelector<HTMLInputElement>('[name="password"]')?.type).toBe("text");
});
it("requires terms and a strong password before submitting", async () => {
  expect(host.querySelector<HTMLButtonElement>('[type="submit"]')?.disabled).toBe(true);
  await ready("weak");
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("stronger password");
  expect(mocks.send).not.toHaveBeenCalled();
});
it("sends a code before creating the account and retains the draft when changing email", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await ready();
  await submit();
  expect(mocks.send).toHaveBeenCalledWith("jane@example.com");
  expect(mocks.verify).not.toHaveBeenCalled();
  expect(host.textContent).toContain("Verify Your Email");
  const first = host.querySelector<HTMLInputElement>('[aria-label="Code digit 1"]')!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(first, "123456");
    first.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await submit();
  expect(mocks.verify).toHaveBeenCalledWith({
    full_name: "Jane Doe",
    email: "jane@example.com",
    password: "A-long-Password9!",
    code: "123456",
    accepted_terms: true,
    next_path: "/invitation",
  });
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Incorrect code");
  await act(() =>
    [...host.querySelectorAll("button")].find((button) => button.textContent === "Change Email")!.click()
  );
  expect(host.querySelector<HTMLInputElement>('[name="full_name"]')?.value).toBe("Jane Doe");
  expect(host.querySelector<HTMLInputElement>('[name="password"]')?.value).toBe("A-long-Password9!");
});
it("retains the draft and allows retry when sending fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.send.mockRejectedValueOnce(new Error("Offline"));
  await ready();
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Please try again");
  expect(host.querySelector<HTMLInputElement>('[name="full_name"]')?.value).toBe("Jane Doe");
  expect(mocks.verify).not.toHaveBeenCalled();
  await submit();
  expect(host.textContent).toContain("Verify Your Email");
});
