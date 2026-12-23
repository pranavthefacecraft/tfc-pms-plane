import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { DialogContent } from "@makeplane/propel/components/dialog";

export type TTaskFormPresentation = "dialog" | "side-panel";

const subscribeToPortal = () => () => {};
const getProjectPortal = () => document.getElementById("project-task-details-portal");
const getServerPortal = () => null;

export function TaskFormContent({
  presentation = "dialog",
  size,
  children,
  onBackdropClick,
}: {
  presentation?: TTaskFormPresentation;
  size: "xs" | "sm" | "md" | "lg";
  children: ReactNode;
  onBackdropClick?: () => void;
}) {
  const projectPortal = useSyncExternalStore(subscribeToPortal, getProjectPortal, getServerPortal);
  if (presentation === "dialog") return <DialogContent size={size}>{children}</DialogContent>;

  const backdrop = (
    <button
      type="button"
      aria-hidden="true"
      tabIndex={-1}
      className={`pointer-events-auto inset-0 bg-[#0c1421]/40 ${projectPortal ? "absolute" : "fixed z-[29]"}`}
      onClick={onBackdropClick}
    />
  );

  return (
    <BaseDialog.Portal>
      {projectPortal ? createPortal(backdrop, projectPortal) : backdrop}
      <BaseDialog.Popup className="shadow-xl fixed inset-y-0 right-0 z-30 flex w-full flex-col overflow-y-auto border-l border-subtle bg-surface-1 outline-none md:w-[40vw]">
        {children}
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}
