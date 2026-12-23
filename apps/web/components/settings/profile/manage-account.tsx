/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import useSWR from "swr";
import { Building2, Plus, SquarePen, UserRound, X } from "lucide-react";
import { Button } from "@makeplane/propel/components/button";
import { Dialog, DialogContent, DialogTitle } from "@makeplane/propel/components/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { setToast } from "@plane/blocks/toast";
import { EUserPermissions } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import type { IUser, IUserEmailNotificationSettings, TUserProfile } from "@plane/types";
import { getFileURL } from "@plane/utils";
import { DeactivateAccountModal } from "@/components/account/deactivate-account-modal";
import { LogoSpinner } from "@/components/common/logo-spinner";
import { GlobalModals } from "@/components/common/modal/global";
import { PageHead } from "@/components/core/page-title";
import { ChangeEmailModal } from "@/components/core/modals/change-email-modal";
import { UserImageUploadModal } from "@/components/core/modals/user-image-upload-modal";
import { TimezoneSelect } from "@/components/global/timezone-select";
import { RecorderProvider } from "@/components/recorder/recorder-provider";
import { SettingsBoxedControlItem } from "@/components/settings/boxed-control-item";
import { SettingsControlItem } from "@/components/settings/control-item";
import { validateAccountName } from "@/components/settings/profile/account-name";
import { ProfileSettingsDefaultPreferencesList } from "@/components/settings/profile/content/pages/preferences/default-list";
import { ProfileSettingsLanguageAndTimezonePreferencesList } from "@/components/settings/profile/content/pages/preferences/language-and-timezone-list";
import { SecurityProfileSettings } from "@/components/settings/profile/content/pages/security";
import { ProjectShell } from "@/components/workspace/project-shell";
import { AddOrganizationDialog } from "@/components/workspace/sidebar/add-organization-dialog";
import { useUser, useUserPermissions, useUserProfile, useUserSettings } from "@/hooks/store/user";
import { useInstance } from "@/hooks/store/use-instance";
import { useMember } from "@/hooks/store/use-member";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { orderedOrganizations } from "@/hooks/use-organization-projects";
import { AppRailVisibilityProvider } from "@/lib/app-rail";
import { WorkspaceNavigationContext } from "@/lib/workspace-navigation";
import { UserService } from "@/services/user.service";

const userService = new UserService();
const inputClass =
  "h-10 w-full rounded-md border border-subtle bg-surface-1 px-3 text-13 outline-none focus:border-[#135DDD]";
const rowClass = "grid gap-2 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-center";

function AccountCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="shadow-sm rounded-lg border border-[#E8E9ED] bg-surface-1 p-5 dark:border-subtle">
      <h2 className="text-16 font-semibold text-primary">{title}</h2>
      <p className="mt-2 text-12 text-secondary">{description}</p>
      {children}
    </section>
  );
}

async function saveProfileDetails({
  originalName,
  fullName,
  first,
  last,
  originalRole,
  role,
  updateCurrentUser,
  updateUserProfile,
}: {
  originalName: string;
  fullName: string;
  first: string;
  last: string;
  originalRole: string;
  role: string;
  updateCurrentUser: ReturnType<typeof useUser>["updateCurrentUser"];
  updateUserProfile: ReturnType<typeof useUserProfile>["updateUserProfile"];
}) {
  if (fullName !== originalName) {
    const saved = await updateCurrentUser({ first_name: first, last_name: last });
    if (!saved) throw new Error("Profile name was not saved");
  }
  if (role !== originalRole) {
    const saved = await updateUserProfile({ role: role.trim() });
    if (!saved) throw new Error("Job title was not saved");
  }
}

const ProfilePhoto = observer(function ProfilePhoto() {
  const { data: user, updateCurrentUser } = useUser();
  const [imageOpen, setImageOpen] = useState(false);
  if (!user) return null;
  const initials =
    [user.first_name, user.last_name]
      .map((part) => Array.from(part?.trim() || "")[0] || "")
      .join("")
      .toUpperCase() || Array.from(user.display_name || user.email || "")[0]?.toUpperCase();
  const saveAvatar = async (avatarUrl: string) => {
    try {
      const saved = await updateCurrentUser({ avatar_url: avatarUrl });
      if (!saved) throw new Error("Profile picture was not saved");
      setImageOpen(false);
      setToast({ type: "success", title: "Profile picture updated" });
    } catch (cause) {
      console.error("Could not update profile picture", cause);
      setToast({ type: "error", title: "Could not update profile picture", message: "Please try again." });
    }
  };
  return (
    <>
      <div className={`${rowClass} mt-4`}>
        <span className="text-13">Profile Picture</span>
        <div className="flex items-center gap-4">
          {user.avatar_url ? (
            <img src={getFileURL(user.avatar_url)} alt="" className="size-10 rounded-full object-cover" />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-10 place-items-center rounded-full bg-[#135DDD] text-14 font-semibold text-white"
            >
              {initials}
            </span>
          )}
          <button type="button" onClick={() => setImageOpen(true)} className="text-12 underline">
            Change Photo
          </button>
        </div>
      </div>
      {imageOpen && (
        <UserImageUploadModal
          isOpen
          onClose={() => setImageOpen(false)}
          value={user.avatar_url || null}
          handleRemove={() => saveAvatar("")}
          onSuccess={(url) => {
            void saveAvatar(url);
          }}
        />
      )}
    </>
  );
});

const ProfileCard = observer(function ProfileCard() {
  const { data: user, updateCurrentUser } = useUser();
  const { data: profile, isLoading, error: profileError, updateUserProfile } = useUserProfile();

  if (profileError?.status === "user-profile-fetch-error") {
    return <p role="alert">Could not load your profile. Reload the page to try again.</p>;
  }
  if (!user || !profile || isLoading) return <p role="status">Loading profile...</p>;

  return (
    <ProfileForm
      user={user}
      profile={profile}
      updateCurrentUser={updateCurrentUser}
      updateUserProfile={updateUserProfile}
    />
  );
});

const ProfileForm = observer(function ProfileForm({
  user,
  profile,
  updateCurrentUser,
  updateUserProfile,
}: {
  user: IUser;
  profile: TUserProfile;
  updateCurrentUser: ReturnType<typeof useUser>["updateCurrentUser"];
  updateUserProfile: ReturnType<typeof useUserProfile>["updateUserProfile"];
}) {
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [roleDraft, setRoleDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [emailOpen, setEmailOpen] = useState(false);

  const originalName = [user.first_name, user.last_name].filter(Boolean).join(" ");
  const name = nameDraft ?? originalName;
  const role = roleDraft ?? profile.role ?? "";
  const changed = name !== originalName || role !== (profile.role ?? "");
  const reset = () => {
    setNameDraft(null);
    setRoleDraft(null);
    setError("");
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const fullName = name.trim().replace(/\s+/g, " ");
    const { first, last, error: validationError } = validateAccountName(fullName, user.last_name);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await saveProfileDetails({
        originalName,
        fullName,
        first,
        last,
        originalRole: profile.role ?? "",
        role,
        updateCurrentUser,
        updateUserProfile,
      });
      reset();
      setToast({ type: "success", title: "Changes saved", message: "Your profile has been updated." });
    } catch (cause) {
      console.error("Could not save profile", cause);
      setError("Could not save all changes. Please try again.");
      setToast({ type: "error", title: "Could not save all changes", message: "Please try again." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <AccountCard title="My Profile" description="Manage your profile picture and personal details.">
      <ProfilePhoto />
      <form onSubmit={save} className="mt-3 space-y-3" aria-label="My Profile">
        <div className={rowClass}>
          <label htmlFor="account-full-name" className="text-13">
            Full Name
          </label>
          <input
            id="account-full-name"
            className={inputClass}
            value={name}
            onChange={(event) => setNameDraft(event.target.value)}
            disabled={busy}
            required
            maxLength={101}
            autoComplete="name"
            aria-invalid={Boolean(error)}
          />
        </div>
        <ProfileEmail email={user.email} onChangeEmail={() => setEmailOpen(true)} />
        <div className={rowClass}>
          <label htmlFor="account-job-title" className="text-13">
            Job Title (Optional)
          </label>
          <input
            id="account-job-title"
            className={inputClass}
            value={role}
            onChange={(event) => setRoleDraft(event.target.value)}
            disabled={busy}
            maxLength={300}
            autoComplete="organization-title"
          />
        </div>
        {error && (
          <p role="alert" className="text-12 text-danger-primary">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={reset}
            disabled={busy || !changed}
            className="rounded-full border border-subtle px-4 py-1.5 text-12 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !changed}
            className="rounded-full bg-[#135DDD] px-4 py-1.5 text-12 font-medium text-white hover:bg-[#0F4FC0] disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
      {emailOpen && <ChangeEmailModal isOpen onClose={() => setEmailOpen(false)} />}
    </AccountCard>
  );
});

function ProfileEmail({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const { config } = useInstance();
  return (
    <div className={rowClass}>
      <label htmlFor="account-email" className="text-13">
        Email
      </label>
      <div>
        <input id="account-email" type="email" className={inputClass} value={email} readOnly />
        {config?.is_smtp_configured && (
          <button type="button" onClick={onChangeEmail} className="mt-1 text-12 text-secondary underline">
            Change email
          </button>
        )}
      </div>
    </div>
  );
}

function SecurityCard() {
  const [passwordOpen, setPasswordOpen] = useState(false);
  return (
    <AccountCard title="Sign-In & Security" description="Keep your account secure and review your sign-in activity.">
      <div className="mt-3 divide-y divide-subtle">
        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <h3 className="text-13 font-medium">Password</h3>
            <p className="mt-1 text-12 text-secondary">Change your account password</p>
          </div>
          <button
            type="button"
            onClick={() => setPasswordOpen(true)}
            aria-haspopup="dialog"
            className="shrink-0 text-12 underline"
          >
            Change Password
          </button>
        </div>
        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <h3 className="text-13 font-medium">Two-Step Verification</h3>
            <p className="mt-1 text-12 text-secondary">Not available in this installation</p>
          </div>
          <span className="text-12 text-tertiary">Unavailable</span>
        </div>
        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <h3 className="text-13 font-medium">Current Session</h3>
            <p className="mt-1 text-12 text-secondary">Current device</p>
          </div>
          <span className="text-12 text-tertiary">Login history unavailable</span>
        </div>
      </div>
      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogContent size="sm">
          <div className="p-6">
            <div className="flex items-center justify-between">
              <DialogTitle>Change Password</DialogTitle>
              <button type="button" aria-label="Close" onClick={() => setPasswordOpen(false)}>
                <X className="size-4" />
              </button>
            </div>
            {passwordOpen && <SecurityProfileSettings showHeading={false} onSuccess={() => setPasswordOpen(false)} />}
          </div>
        </DialogContent>
      </Dialog>
    </AccountCard>
  );
}

const notificationOptions: { key: keyof IUserEmailNotificationSettings; label: string }[] = [
  { key: "property_change", label: "Work item property changes" },
  { key: "state_change", label: "Work item state changes" },
  { key: "issue_completed", label: "Completed work items" },
  { key: "comment", label: "Comments" },
  { key: "mention", label: "Mentions" },
];

function AccountNotifications() {
  const { data, error, mutate } = useSWR("CURRENT_USER_EMAIL_NOTIFICATION_SETTINGS", () =>
    userService.currentUserEmailNotificationSettings()
  );
  const [busy, setBusy] = useState(false);
  const update = async (key: keyof IUserEmailNotificationSettings, value: boolean) => {
    if (!data || busy) return;
    setBusy(true);
    try {
      await userService.updateCurrentUserEmailNotificationSettings({ [key]: value });
      await mutate({ ...data, [key]: value }, false);
    } catch (cause) {
      console.error("Could not update notification settings", cause);
      setToast({ type: "error", title: "Could not update notification settings", message: "Please try again." });
    } finally {
      setBusy(false);
    }
  };

  if (error)
    return (
      <p role="alert" className="mt-3 text-12 text-danger-primary">
        Could not load notification settings.{" "}
        <button type="button" className="underline" onClick={() => void mutate()}>
          Retry
        </button>
      </p>
    );
  if (!data)
    return (
      <p role="status" className="mt-3 text-12 text-secondary">
        Loading notification settings...
      </p>
    );
  return (
    <fieldset className="mt-4">
      <legend className="text-13 font-medium">Email notifications</legend>
      <div className="mt-3 space-y-3">
        {notificationOptions.map(({ key, label }) => (
          <label key={key} className="flex items-center gap-2 text-13">
            <input
              type="checkbox"
              checked={data[key]}
              disabled={busy}
              onChange={(event) => void update(key, event.target.checked)}
              className="size-4 accent-[#135DDD]"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const PreferencesCard = observer(function PreferencesCard() {
  const { data: user, updateCurrentUser } = useUser();
  const [busy, setBusy] = useState(false);
  const changeTimezone = async (value: string) => {
    setBusy(true);
    try {
      const saved = await updateCurrentUser({ user_timezone: value });
      if (!saved) throw new Error("Time zone was not saved");
      setToast({ type: "success", title: "Time zone updated" });
    } catch (cause) {
      console.error("Could not update time zone", cause);
      setToast({ type: "error", title: "Could not update time zone", message: "Please try again." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <AccountCard title="Personal Preferences" description="Choose your time zone and the updates you receive.">
      <div className="[&_.shrink-0]:max-w-full [&_button[aria-haspopup]]:h-10 [&_button[aria-haspopup]]:w-64 [&_button[aria-haspopup]]:max-w-full [&_button[aria-haspopup]]:min-w-0 [&_button[aria-haspopup]]:rounded-md [&_button[aria-haspopup]]:border [&_button[aria-haspopup]]:border-[#D9DFE8] [&_button[aria-haspopup]]:bg-surface-1 [&_button[aria-haspopup]]:px-3 [&_button[aria-haspopup]]:text-12 dark:[&_button[aria-haspopup]]:border-subtle">
        <ProfileSettingsDefaultPreferencesList />
        <SettingsControlItem
          title="Time Zone"
          description="Choose the time zone used to display dates and times."
          control={
            <TimezoneSelect
              value={user?.user_timezone}
              onChange={(value) => void changeTimezone(value)}
              disabled={busy}
              label="Time Zone"
              size="md"
              className="max-w-64 min-w-0"
            />
          }
        />
        <ProfileSettingsLanguageAndTimezonePreferencesList showTimezone={false} />
      </div>
      <AccountNotifications />
    </AccountCard>
  );
});

const OrganizationsCard = observer(function OrganizationsCard() {
  const { workspaces, currentWorkspace } = useWorkspace();
  const { data: userSettings } = useUserSettings();
  const { config } = useInstance();
  const [open, setOpen] = useState(false);
  const organizations = orderedOrganizations(workspaces);
  const current =
    organizations.find((workspace) => workspace.slug === currentWorkspace?.slug) ??
    organizations.find((workspace) => workspace.slug === userSettings?.workspace?.last_workspace_slug) ??
    organizations.find((workspace) => workspace.slug === userSettings?.workspace?.fallback_workspace_slug) ??
    organizations[0];
  const canManage = current && [EUserPermissions.ADMIN, EUserPermissions.MEMBER].includes(current.role);
  return (
    <AccountCard title="Organisations" description="Organisations you own or belong to.">
      <div className="mt-3 flex items-start justify-between gap-4">
        <ul className="min-w-0 space-y-1">
          {organizations.map((workspace) => (
            <li key={workspace.id}>
              <Link
                href={`/${workspace.slug}`}
                className="flex items-center gap-2 rounded-md py-2 text-13 hover:text-[#135DDD]"
              >
                {workspace.is_personal ? (
                  <UserRound className="size-4 text-[#B85A2A]" />
                ) : (
                  <Building2 className="size-4 text-[#8B5CF6]" />
                )}
                {workspace.name}
              </Link>
            </li>
          ))}
        </ul>
        {current && (
          <Menu>
            <MenuTrigger
              render={
                <button
                  type="button"
                  aria-label={`Manage ${current.name}`}
                  title={`Manage ${current.name}`}
                  className="flex shrink-0 items-center gap-1 py-2 text-12 font-medium text-[#135DDD] underline"
                >
                  <SquarePen className="size-4" aria-hidden="true" />
                  Manage
                </button>
              }
            />
            <MenuContent align="end" sizing="auto">
              <MenuItem label="View Projects" render={<Link href={`/${current.slug}/projects`} />} />
              <MenuItem
                label="Manage Organisation"
                disabled={!canManage}
                render={canManage ? <Link href={`/${current.slug}/settings`} /> : undefined}
              />
              <MenuItem
                label="Manage Teams"
                disabled={!canManage}
                render={canManage ? <Link href={`/${current.slug}/pms-settings/teammates`} /> : undefined}
              />
              <MenuItem
                label="Manage People"
                disabled={!canManage}
                render={canManage ? <Link href={`/${current.slug}/settings/members`} /> : undefined}
              />
            </MenuContent>
          </Menu>
        )}
      </div>
      {!config?.is_workspace_creation_disabled && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-2 flex items-center gap-1 text-12 font-medium text-[#135DDD] hover:underline"
        >
          <Plus className="size-4" /> Add Organisation
        </button>
      )}
      {open && <AddOrganizationDialog onClose={() => setOpen(false)} />}
    </AccountCard>
  );
});

function AccountContent() {
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const { t } = useTranslation();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-7">
      <PageHead title="Manage Account" />
      <h1 className="mb-5 text-20 font-semibold">Manage Account</h1>
      <div className="space-y-4">
        <ProfileCard />
        <SecurityCard />
        <PreferencesCard />
        <OrganizationsCard />
        <section className="rounded-lg border border-subtle bg-surface-1 p-5">
          <SettingsBoxedControlItem
            className="border-0 bg-transparent p-0"
            title={t("deactivate_account")}
            description={t("deactivate_account_description")}
            control={
              <Button
                type="button"
                variant="danger-outline"
                size="sm"
                stretch="auto"
                label={t("deactivate_account")}
                onClick={() => setDeactivateOpen(true)}
              />
            }
          />
          <nav aria-label="More account settings" className="mt-4 flex flex-wrap gap-4 text-12 text-[#135DDD]">
            <Link href="/settings/profile/notifications" className="hover:underline">
              Notification settings
            </Link>
            <Link href="/settings/profile/api-tokens" className="hover:underline">
              API tokens
            </Link>
          </nav>
        </section>
      </div>
      {deactivateOpen && <DeactivateAccountModal isOpen onClose={() => setDeactivateOpen(false)} />}
    </div>
  );
}

export const ManageAccountPage = observer(function ManageAccountPage() {
  const { workspaces, loader } = useWorkspace();
  const { data: user } = useUser();
  const { fetchUserWorkspaceInfo, fetchUserProjectPermissions } = useUserPermissions();
  const {
    workspace: { fetchWorkspaceMembers },
  } = useMember();
  const organizations = orderedOrganizations(workspaces);
  const workspace = organizations.find((item) => item.is_personal) || organizations[0];
  const permissions = useSWR(
    user && workspace ? ["MANAGE_ACCOUNT_PERMISSIONS", user.id, workspace.id, workspace.slug, workspace.role] : null,
    () =>
      workspace &&
      Promise.all([
        fetchUserWorkspaceInfo(workspace.slug),
        fetchUserProjectPermissions(workspace.slug),
        fetchWorkspaceMembers(workspace.slug),
      ]),
    { revalidateOnFocus: false }
  );
  if (!user || loader)
    return (
      <div className="grid size-full place-items-center">
        <LogoSpinner />
      </div>
    );
  if (!workspace) return <AccountContent />;
  return (
    <WorkspaceNavigationContext.Provider value={workspace.slug}>
      <AppRailVisibilityProvider>
        <RecorderProvider workspaceSlug={workspace.slug}>
          <GlobalModals workspaceSlug={workspace.slug} />
          <ProjectShell>
            {permissions.error && (
              <div role="alert" className="px-4 pt-3 text-12 text-danger-primary">
                Could not load organisation navigation.{" "}
                <button type="button" className="underline" onClick={() => void permissions.mutate()}>
                  Retry
                </button>
              </div>
            )}
            <AccountContent />
          </ProjectShell>
        </RecorderProvider>
      </AppRailVisibilityProvider>
    </WorkspaceNavigationContext.Provider>
  );
});
