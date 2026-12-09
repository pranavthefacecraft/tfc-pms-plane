/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { Dialog, DialogContent, DialogTitle } from "@makeplane/propel/components/dialog";
import { Button } from "@makeplane/propel/components/button";
import { setToast } from "@plane/blocks/toast";
import type { IWorkspace } from "@plane/types";
import { validateWorkspaceName } from "@plane/utils";
import { useUserProfile } from "@/hooks/store/user";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useAppRouter } from "@/hooks/use-app-router";

export function AddOrganizationDialog({ onClose }: { onClose: () => void }) {
  const { createWorkspace } = useWorkspace();
  const { updateUserProfile } = useUserProfile();
  const router = useAppRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<IWorkspace | null>(null);
  const pending = useRef(false);
  const pendingSlug = useRef("");
  const normalizedName = name.trim();
  const validation = validateWorkspaceName(normalizedName, true);

  const submit = async () => {
    if (pending.current || (!created && validation !== true)) return;
    pending.current = true;
    setBusy(true);
    setError("");
    let organization = created;
    try {
      if (!organization) {
        const prefix = normalizedName
          .normalize("NFKD")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 15)
          .replace(/-+$/g, "");
        if (!pendingSlug.current) {
          pendingSlug.current = `${prefix || "organization"}-${uuidv4().replaceAll("-", "")}`;
        }
        organization = await createWorkspace({ name: normalizedName, slug: pendingSlug.current });
        setCreated(organization);
      }
      const profile = await updateUserProfile({ last_workspace_id: organization.id });
      if (!profile) throw new Error("Could not update the active organisation.");
      setToast({ type: "success", title: "Organisation created" });
      router.push(`/${organization.slug}`);
      onClose();
    } catch (cause) {
      console.error("Organisation creation or opening failed", cause);
      const serverError =
        cause && typeof cause === "object" && "error" in cause && typeof cause.error === "string"
          ? cause.error.replaceAll("Workspace", "Organisation")
          : undefined;
      const slugConflict = cause && typeof cause === "object" && "slug" in cause;
      setError(
        organization
          ? "The organisation was created, but could not be opened. Retry or open it directly."
          : serverError ||
              (slugConflict
                ? "This organisation URL is already in use. If an earlier attempt succeeded, contact your administrator."
                : "Could not confirm organisation creation. Please retry; your draft is retained.")
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="sm">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <DialogTitle>Add Organisation</DialogTitle>
            <button type="button" aria-label="Close" disabled={busy} onClick={onClose}>
              <X className="size-4" />
            </button>
          </div>
          <form
            className="mt-6"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <label htmlFor="organization-name" className="block text-13 font-medium">
              Organisation Name
            </label>
            <input
              id="organization-name"
              required
              maxLength={80}
              placeholder="Enter Organisation Name"
              className="mt-3 w-full rounded-lg border border-subtle bg-surface-1 px-4 py-3 text-14 focus:border-[#135DDD] focus:outline-none"
              value={name}
              disabled={busy || Boolean(created)}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
            />
            {name && validation !== true && (
              <p role="alert" className="mt-2 text-12 text-danger-primary">
                {typeof validation === "string" ? validation.replaceAll("Workspace", "Organisation") : "Invalid name."}
              </p>
            )}
            {error && (
              <p role="alert" className="mt-2 text-13 text-danger-primary">
                {error}{" "}
                {created && (
                  <a href={`/${created.slug}`} className="underline">
                    Open organisation
                  </a>
                )}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                size="md"
                stretch="auto"
                label="Cancel"
                disabled={busy}
                onClick={onClose}
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                stretch="auto"
                label={created ? "Retry opening" : "Create Organisation"}
                loading={busy}
                disabled={busy || (!created && validation !== true)}
              />
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
