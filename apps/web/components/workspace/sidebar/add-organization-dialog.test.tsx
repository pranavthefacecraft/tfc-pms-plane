import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AddOrganizationDialog } from "./add-organization-dialog";

const mocks = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), push: vi.fn(), close: vi.fn() }));
vi.mock("@/hooks/store/use-workspace", () => ({ useWorkspace: () => ({ createWorkspace: mocks.create }) }));
vi.mock("@/hooks/store/user", () => ({ useUserProfile: () => ({ updateUserProfile: mocks.update }) }));
vi.mock("@/hooks/use-app-router", () => ({ useAppRouter: () => ({ push: mocks.push }) }));
vi.mock("@plane/blocks/toast", () => ({ setToast: vi.fn() }));
vi.mock("@makeplane/propel/components/dialog", () => ({
  Dialog: ({ children }: { children: ReactNode }) => <>{children}</>,
  DialogContent: ({ children }: { children: ReactNode }) => <div role="dialog">{children}</div>,
  DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));
vi.mock("@makeplane/propel/components/button", () => ({
  Button: ({
    label,
    type,
    disabled,
    onClick,
  }: {
    label: string;
    type: "button" | "submit";
    disabled?: boolean;
    onClick?: () => void;
  }) => (
    <button type={type} disabled={disabled} onClick={onClick}>
      {label}
    </button>
  ),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.update.mockResolvedValue({});
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() => root.render(<AddOrganizationDialog onClose={mocks.close} />));
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function enterName(value: string) {
  const input = host.querySelector("input")!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function submit() {
  await act(async () =>
    host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
}
it("validates the name and creates an organization with a valid unique slug", async () => {
  expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  await enterName("Bad <name>");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Organization name cannot");
  expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  await enterName("  Société Generale  ");
  mocks.create.mockImplementation(async ({ slug }: { slug: string }) => ({ id: "new-id", slug }));
  await submit();
  const request = mocks.create.mock.calls[0][0];
  expect(request.name).toBe("Société Generale");
  expect(request.slug).toMatch(/^[a-z0-9-]{1,48}$/);
  expect(mocks.update).toHaveBeenCalledWith({ last_workspace_id: "new-id" });
  expect(mocks.push).toHaveBeenCalledWith(`/${request.slug}`);
  expect(mocks.close).toHaveBeenCalledOnce();
});
it("keeps the slug on a failed request and retains the draft for retry", async () => {
  await enterName("Team");
  mocks.create.mockRejectedValueOnce({ error: "Name cannot contain a URL" });
  mocks.create.mockImplementationOnce(async ({ slug }: { slug: string }) => ({ id: "new-id", slug }));
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Name cannot contain a URL");
  expect(host.querySelector("input")?.value).toBe("Team");
  await submit();
  expect(mocks.create.mock.calls[1][0].slug).toBe(mocks.create.mock.calls[0][0].slug);
  expect(mocks.push).toHaveBeenCalledOnce();
});
it("retries opening a created organization without creating another one", async () => {
  await enterName("Team");
  mocks.create.mockResolvedValue({ id: "new-id", slug: "new-team" });
  mocks.update.mockResolvedValueOnce(undefined);
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("organization was created");
  expect(host.querySelector('a[href="/new-team"]')).not.toBeNull();
  expect(host.querySelector("input")?.disabled).toBe(true);
  await submit();
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.update).toHaveBeenCalledTimes(2);
  expect(mocks.push).toHaveBeenCalledWith("/new-team");
});
it("reports slug collisions without generating a different organization on retry", async () => {
  await enterName("株式会社");
  mocks.create.mockRejectedValue({ slug: ["Already exists"] });
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("already in use");
  await submit();
  expect(mocks.create.mock.calls[0][0].slug).toMatch(/^organization-[a-f0-9]{32}$/);
  expect(mocks.create.mock.calls[1][0].slug).toBe(mocks.create.mock.calls[0][0].slug);
  expect(mocks.push).not.toHaveBeenCalled();
});
it("prevents concurrent submissions while creation is pending", async () => {
  await enterName("Team");
  let resolve!: (value: { id: string; slug: string }) => void;
  mocks.create.mockReturnValue(
    new Promise((complete) => {
      resolve = complete;
    })
  );
  await submit();
  expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  await submit();
  expect(mocks.create).toHaveBeenCalledOnce();
  await act(async () => resolve({ id: "new-id", slug: "team" }));
});
