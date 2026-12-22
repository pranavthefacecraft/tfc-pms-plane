/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act } from "react";
import type { ComponentProps, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { IUser, TUserProfile } from "@plane/types";
import { GeneralProfileSettingsForm } from "./form";

const mocks = vi.hoisted(() => ({ updateUser: vi.fn(), updateProfile: vi.fn() }));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@plane/blocks/toast", () => ({ setPromiseToast: vi.fn(), setToast: vi.fn() }));
vi.mock("@/hooks/store/user", () => ({
  useUser: () => ({ data: { avatar_url: "" }, updateCurrentUser: mocks.updateUser }),
  useUserProfile: () => ({ updateUserProfile: mocks.updateProfile }),
}));
vi.mock("@/hooks/store/use-instance", () => ({ useInstance: () => ({ config: {} }) }));
vi.mock("@/helpers/cover-image.helper", () => ({ handleCoverImageChange: async () => undefined }));
vi.mock("@/components/account/deactivate-account-modal", () => ({ DeactivateAccountModal: () => null }));
vi.mock("@/components/core/image-picker-popover", () => ({ ImagePickerPopover: () => null }));
vi.mock("@/components/core/modals/change-email-modal", () => ({ ChangeEmailModal: () => null }));
vi.mock("@/components/core/modals/user-image-upload-modal", () => ({ UserImageUploadModal: () => null }));
vi.mock("@/components/common/cover-image", () => ({ CoverImage: () => null }));
vi.mock("@/components/settings/boxed-control-item", () => ({ SettingsBoxedControlItem: () => null }));
vi.mock("@makeplane/propel/components/field", () => ({ Field: ({ children }: { children: ReactNode }) => children }));
vi.mock("@makeplane/propel/components/input", () => ({
  InputGroup: ({ children }: { children: ReactNode }) => children,
  Input: (props: ComponentProps<"input">) => <input {...props} />,
}));
vi.mock("@makeplane/propel/components/button", () => ({
  Button: ({ label, type }: { label: string; type: "button" | "submit" }) => <button type={type}>{label}</button>,
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("does not replace an empty job title when saving advanced profile settings", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const user = {
    first_name: "Alice",
    last_name: "Doe",
    display_name: "AliceDoe",
    email: "alice@example.test",
    avatar_url: "",
    cover_image_url: "",
    user_timezone: "UTC",
  } as IUser;
  const profile = { role: "", language: "en" } as TUserProfile;
  mocks.updateUser.mockResolvedValue(user);
  await act(async () => root.render(<GeneralProfileSettingsForm user={user} profile={profile} />));
  await act(async () => host.querySelector<HTMLFormElement>("form")!.requestSubmit());
  expect(mocks.updateUser).toHaveBeenCalledOnce();
  expect(mocks.updateProfile).not.toHaveBeenCalled();
});
