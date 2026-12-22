import { useState } from "react";
import { observer } from "mobx-react";
import { useSWRConfig } from "swr";
import { AddOutline } from "@makeplane/propel/icons";
import { Button } from "@makeplane/propel/components/button";
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";
import { personalTasksKey } from "@/services/personal-task.service";
import type { TPersonalTask } from "@/services/personal-task.service";
import { NewTaskPanel } from "./new-task-panel";

export function useRefreshProfileTasks(workspaceSlug: string) {
  const { mutate } = useSWRConfig();
  return () =>
    void mutate(
      (key) =>
        (Array.isArray(key) && ["global-activity", "my-profile-tasks"].includes(String(key[0]))) ||
        (Array.isArray(key) &&
          ["activity-schedule", "my-tasks-list", "personal-tasks"].includes(String(key[0])) &&
          key[1] === workspaceSlug) ||
        (typeof key === "string" &&
          (key.startsWith(`HOME_MY_TASKS_${workspaceSlug}_`) ||
            key.startsWith(`CURRENT_WORKSPACE_PROFILE_ISSUES_${workspaceSlug}_`)))
    );
}

export const ProfileCreateTaskButton = observer(function ProfileCreateTaskButton({
  workspaceSlug,
  userId,
  label,
  className,
  appearance = "button",
  ariaLabel,
  scheduleDate,
  defaultDueDate,
}: {
  workspaceSlug: string;
  userId: string;
  label?: string;
  className?: string;
  appearance?: "button" | "inline" | "link";
  ariaLabel?: string;
  scheduleDate?: string;
  defaultDueDate?: string | null;
}) {
  const [personalTaskOpen, setPersonalTaskOpen] = useState(false);
  const { mutate } = useSWRConfig();
  const { t } = useTranslation();
  const refreshTasks = useRefreshProfileTasks(workspaceSlug);
  return (
    <>
      {appearance !== "button" ? (
        <button
          type="button"
          aria-label={ariaLabel}
          onClick={() => setPersonalTaskOpen(true)}
          className={cn(
            appearance === "link"
              ? "inline-flex items-center gap-1 text-12 font-medium text-[#135DDD] hover:underline focus-visible:ring-2 focus-visible:ring-[#135DDD]/40 focus-visible:outline-none"
              : "flex w-full items-center justify-center gap-1.5 rounded bg-white py-1.5 text-12 text-[#135DDD] hover:bg-[#EEF4FF] focus-visible:ring-2 focus-visible:ring-[#135DDD]/40 focus-visible:outline-none",
            className
          )}
        >
          <AddOutline className="size-3.5" />
          {label ?? t("add_work_item")}
        </button>
      ) : (
        <Button
          variant="primary"
          size="md"
          stretch="auto"
          label={label ?? t("add_work_item")}
          aria-label={ariaLabel}
          render={className ? <button className={className} /> : undefined}
          icon={<AddOutline className="size-4" />}
          onClick={() => setPersonalTaskOpen(true)}
        />
      )}
      {personalTaskOpen && (
        <NewTaskPanel
          workspaceSlug={workspaceSlug}
          schedule={scheduleDate !== undefined}
          defaults={
            scheduleDate !== undefined
              ? { target_date: scheduleDate, priority: "none" }
              : defaultDueDate !== undefined
                ? { target_date: defaultDueDate }
                : undefined
          }
          onClose={() => setPersonalTaskOpen(false)}
          onSaved={(task) => {
            if (task)
              void mutate(
                personalTasksKey(workspaceSlug, userId),
                (existing: TPersonalTask[] | undefined) => [task, ...(existing ?? [])],
                { revalidate: false }
              );
            refreshTasks();
          }}
        />
      )}
    </>
  );
});
