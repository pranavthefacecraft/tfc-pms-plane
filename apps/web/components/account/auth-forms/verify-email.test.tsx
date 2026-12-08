import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { VerifyEmail } from "./verify-email";

const verify = vi.fn();
const resend = vi.fn();
const change = vi.fn();
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  resend.mockResolvedValue({ resend_after: 60 });
  verify.mockResolvedValue(undefined);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() =>
    root.render(<VerifyEmail email="guest@example.com" onVerify={verify} onResend={resend} onChangeEmail={change} />)
  );
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function paste(text: string) {
  await act(() => {
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { getData: () => text } });
    host.querySelector("input")!.dispatchEvent(event);
  });
}
async function submit() {
  await act(async () =>
    host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
}
it("accepts six numeric digits, supports paste, and reports incorrect code without clearing it", async () => {
  expect(host.querySelectorAll("input")).toHaveLength(6);
  expect(host.querySelector<HTMLButtonElement>('[type="submit"]')?.disabled).toBe(true);
  await paste("12-34 56");
  expect([...host.querySelectorAll("input")].map((input) => input.value).join("")).toBe("123456");
  verify.mockRejectedValueOnce({ error_code: 5092 });
  await submit();
  expect(verify).toHaveBeenCalledWith("123456");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Incorrect code");
  expect([...host.querySelectorAll("input")].map((input) => input.value).join("")).toBe("123456");
});
it("enforces the resend cooldown, clears old digits, and resets the cooldown after sending", async () => {
  const button = [...host.querySelectorAll("button")].find((item) => item.textContent?.startsWith("Resend Code"))!;
  expect(button.disabled).toBe(true);
  await paste("123456");
  await act(() => vi.advanceTimersByTime(60000));
  expect(button.disabled).toBe(false);
  await act(() => button.click());
  expect(resend).toHaveBeenCalledOnce();
  expect(button.disabled).toBe(true);
  expect(host.querySelector('[role="status"]')?.textContent).toContain("new code");
  expect([...host.querySelectorAll("input")].map((input) => input.value).join("")).toBe("");
});
it("reports send failures and keeps Change Email available", async () => {
  await act(() => vi.advanceTimersByTime(60000));
  resend.mockRejectedValueOnce({ error: "Email service unavailable" });
  await act(() =>
    [...host.querySelectorAll("button")].find((item) => item.textContent?.startsWith("Resend Code"))!.click()
  );
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("Email service unavailable");
  await act(() => [...host.querySelectorAll("button")].find((item) => item.textContent === "Change Email")!.click());
  expect(change).toHaveBeenCalledOnce();
});
