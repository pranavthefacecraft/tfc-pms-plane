import { useEffect, useRef, useState } from "react";
import { addDays, addMonths, parseISO } from "date-fns";
import { Plus } from "lucide-react";
import { observer } from "mobx-react";
import useSWR, { useSWRConfig } from "swr";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import type { IUser } from "@plane/types";
import { ProfileCreateTaskButton } from "@/components/profile/create-task-button";
import { PersonalTaskDialog } from "@/components/profile/personal-task-dialog";
import { CreateProjectModal } from "@/components/project/create-project-modal";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useMember } from "@/hooks/store/use-member";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useCurrentTime } from "@/hooks/use-current-time";
import type { TPersonalTask } from "@/services/personal-task.service";
import { personalTaskService, personalTasksKey } from "@/services/personal-task.service";
import { MyTasksService } from "@/services/workspace-my-tasks.service";
import type { TCalendarView, TOverviewTask } from "./activity-overview.helpers";
import {
  calendarDays,
  dateKey,
  overviewTasks,
  taskActiveToday,
  taskCalendarDate,
  zonedDateKey,
} from "./activity-overview.helpers";
import { ActivityCalendar, TodayActivity } from "./activity-sections";
import { ActivityAssigneePicker } from "./activity-assignee-picker";
import { ActivityTaskActionDialog } from "./activity-task-action-dialog";
import { useGlobalActivity } from "./use-global-activity";

const taskService = new MyTasksService();
function useActivityTasks(
  workspaceSlug: string | undefined,
  user: IUser,
  canCreate: boolean,
  days: Date[],
  today: string
) {
  const start = dateKey(days[0]);
  const end = dateKey(days[days.length - 1]);
  const personal = useSWR(
    workspaceSlug && canCreate ? personalTasksKey(workspaceSlug, user.id) : null,
    workspaceSlug ? () => personalTaskService.list(workspaceSlug) : null
  );
  const schedule = useSWR(
    workspaceSlug ? ["activity-schedule", workspaceSlug, user.id, start, end] : null,
    workspaceSlug ? () => taskService.schedule(workspaceSlug, start, end) : null
  );
  const activity = useSWR(
    workspaceSlug ? ["activity-schedule", workspaceSlug, user.id, "today", today] : null,
    workspaceSlug ? () => taskService.activity(workspaceSlug, today) : null
  );
  const personalTasks = canCreate ? (personal.data ?? []) : [];
  const personalPending = canCreate && !personal.data && !personal.error;
  const personalError = canCreate && Boolean(personal.error);
  return {
    refresh: () => Promise.all([personal.mutate(), schedule.mutate(), activity.mutate()]),
    updateAssignees: async (task: TOverviewTask, assigneeIds: string[]) => {
      const update = (response: typeof activity.data) =>
        response && {
          ...response,
          results: response.results.map((item) =>
            item.id === task.project?.id ? { ...item, assignee_ids: assigneeIds } : item
          ),
        };
      await Promise.all([
        activity.mutate(update, { revalidate: false }),
        schedule.mutate(update, { revalidate: false }),
      ]);
    },
    calendarTasks: overviewTasks(personalTasks, schedule.data?.results ?? [], user.user_timezone),
    todayTasks: overviewTasks(personalTasks, activity.data?.results ?? [], user.user_timezone).filter((task) =>
      taskActiveToday(task, today, user.user_timezone)
    ),
    activityLoading: personalPending || !activity.data,
    scheduleLoading: personalPending || !schedule.data,
    activityError: personalError || Boolean(activity.error),
    scheduleError: personalError || Boolean(schedule.error),
  };
}

const ActivityOverviewContent = observer(function ActivityOverviewContent({
  workspaceSlug,
  user,
}: {
  workspaceSlug?: string;
  user: IUser;
}) {
  const { allowPermissions } = useUserPermissions();
  const { mutate } = useSWRConfig();
  const { getUserDetails } = useMember();
  const { getWorkspaceBySlug, workspaces } = useWorkspace();
  const organizations = Object.values(workspaces ?? {});
  const creationWorkspace =
    organizations.find((workspace) => workspace.is_personal && workspace.role >= 15) ||
    organizations.find((workspace) => workspace.role >= 15);
  const creationSlug = workspaceSlug || creationWorkspace?.slug;
  const workspaceName = workspaceSlug ? getWorkspaceBySlug(workspaceSlug)?.name || workspaceSlug : "All organisations";
  const { currentTime } = useCurrentTime();
  const { peekIssue, setPeekIssue } = useIssueDetail();
  const today = zonedDateKey(currentTime, user.user_timezone);
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [view, setView] = useState<TCalendarView>("week");
  const [editing, setEditing] = useState<{ task: TPersonalTask; workspaceSlug: string } | null>(null);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [taskAction, setTaskAction] = useState<{ task: TOverviewTask; action: "share" | "delete" } | null>(null);
  const canCreate = workspaceSlug
    ? allowPermissions(
        [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
        EUserPermissionsLevel.WORKSPACE,
        workspaceSlug
      )
    : Boolean(creationWorkspace);
  const calendarAnchor = anchor ?? parseISO(today);
  const days = calendarDays(calendarAnchor, view);
  const includesToday = days.some((day) => dateKey(day) === today);
  const scopedData = useActivityTasks(workspaceSlug, user, canCreate, days, today);
  const globalData = useGlobalActivity(workspaceSlug ? undefined : organizations, user, days, today);
  const data = workspaceSlug ? scopedData : globalData;
  const activityTasks = data.todayTasks.filter((task) => {
    const due = (task.personal ?? task.project).target_date;
    return due !== null && due <= today;
  });
  const calendarDisabled =
    data.todayTasks.length === 0 &&
    !days.some((day) => data.calendarTasks.some((task) => taskCalendarDate(task) === dateKey(day))) &&
    !data.activityLoading &&
    !data.activityError &&
    !data.scheduleLoading &&
    !data.scheduleError;
  const showEmptyActivityActions =
    canCreate && !data.activityLoading && !data.activityError && activityTasks.length === 0;
  const { refresh } = data;
  const wasPeekOpen = useRef(false);
  useEffect(() => {
    if (peekIssue) wasPeekOpen.current = true;
    else if (wasPeekOpen.current) {
      wasPeekOpen.current = false;
      void refresh();
    }
  }, [peekIssue, refresh]);

  const taskWorkspaceSlug = (task: TOverviewTask) => {
    const slug = task.workspaceSlug || workspaceSlug;
    if (!slug) throw new Error("Activity task is missing its organisation.");
    return slug;
  };
  const openTask = (task: TOverviewTask) => {
    const slug = taskWorkspaceSlug(task);
    if (task.personal) setEditing({ task: task.personal, workspaceSlug: slug });
    else setPeekIssue({ workspaceSlug: slug, projectId: task.project.project_id, issueId: task.project.id });
  };
  const taskAssignees = (task: TOverviewTask) =>
    (task.personal ? [user.id] : task.project.assignee_ids).map((id) => {
      const person = id === user.id ? user : getUserDetails(id);
      return {
        id,
        name: person?.display_name || `${person?.first_name ?? ""} ${person?.last_name ?? ""}`.trim(),
      };
    });

  return (
    <section aria-label="Activity" className="mt-6 flex w-full flex-col gap-5">
      <TodayActivity
        tasks={activityTasks}
        today={today}
        workspaceName={workspaceName}
        workspaces={workspaceSlug ? undefined : organizations.filter((workspace) => !workspace.is_personal)}
        renderAssigneePicker={(task) =>
          task.project && (
            <ActivityAssigneePicker
              workspaceSlug={taskWorkspaceSlug(task)}
              task={task.project}
              disabled={
                !allowPermissions(
                  [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
                  EUserPermissionsLevel.PROJECT,
                  taskWorkspaceSlug(task),
                  task.project.project_id
                )
              }
              onUpdated={async (assigneeIds) => {
                if (assigneeIds) {
                  await data.updateAssignees(task, assigneeIds);
                }
                await Promise.all([
                  data.refresh(),
                  mutate(
                    (key) =>
                      typeof key === "string" &&
                      (key.startsWith(`HOME_MY_TASKS_${taskWorkspaceSlug(task)}_`) ||
                        key.startsWith(`CURRENT_WORKSPACE_PROFILE_ISSUES_${taskWorkspaceSlug(task)}_`))
                  ),
                ]);
              }}
            />
          )
        }
        emptyActivityActions={
          showEmptyActivityActions && creationSlug ? (
            <>
              <ProfileCreateTaskButton
                workspaceSlug={creationSlug}
                userId={user.id}
                label="Add Task"
                className="rounded-full! bg-[#135DDD]!"
              />
              <button
                type="button"
                onClick={() => setCreateProjectOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2FF] px-4 py-2 text-13 font-medium text-[#135DDD] hover:bg-[#DCEAFF]"
              >
                <Plus className="size-4" aria-hidden="true" />
                Create Project
              </button>
            </>
          ) : undefined
        }
        onShareTask={(task) => setTaskAction({ task, action: "share" })}
        onDeleteTask={(task) => setTaskAction({ task, action: "delete" })}
        canDeleteTask={(task) =>
          Boolean(
            task.personal ||
            task.project.created_by === user.id ||
            allowPermissions(
              [EUserPermissions.ADMIN],
              EUserPermissionsLevel.PROJECT,
              taskWorkspaceSlug(task),
              task.project.project_id
            )
          )
        }
        assignees={Object.fromEntries(activityTasks.map((task) => [task.key, taskAssignees(task)]))}
        loading={data.activityLoading}
        error={data.activityError}
        onOpenTask={openTask}
        onRetry={() => {
          void data.refresh();
        }}
      />
      <ActivityCalendar
        days={days}
        anchor={calendarAnchor}
        view={view}
        today={today}
        tasks={data.calendarTasks}
        todayTasks={data.todayTasks}
        assignees={Object.fromEntries(
          [...data.calendarTasks, ...data.todayTasks].map((task) => [task.key, taskAssignees(task)])
        )}
        workspaceName={workspaceName}
        loading={data.scheduleLoading || (includesToday && data.activityLoading)}
        error={data.scheduleError || (includesToday && data.activityError)}
        disabled={calendarDisabled}
        onOpenTask={openTask}
        createAction={
          canCreate && creationSlug ? (
            <ProfileCreateTaskButton
              workspaceSlug={creationSlug}
              userId={user.id}
              label="Add Schedule"
              scheduleDate={today}
              className="h-7! rounded-full! bg-[#135DDD]! px-5! text-12! [&_svg]:hidden"
            />
          ) : undefined
        }
        onRetry={() => {
          void data.refresh();
        }}
        onNavigate={(direction) =>
          setAnchor(
            view === "month"
              ? addMonths(calendarAnchor, direction)
              : addDays(days[0], direction * (view === "week" ? 7 : 1))
          )
        }
        onToday={() => {
          setAnchor(null);
          setView("day");
        }}
        onViewChange={setView}
        onDateChange={setAnchor}
      />
      {createProjectOpen && creationSlug && (
        <CreateProjectModal isOpen workspaceSlug={creationSlug} onClose={() => setCreateProjectOpen(false)} />
      )}
      {editing && (
        <PersonalTaskDialog
          key={`${editing.workspaceSlug}:${editing.task.id}`}
          workspaceSlug={editing.workspaceSlug}
          task={editing.task}
          onClose={() => setEditing(null)}
          onSaved={() => {
            void data.refresh();
          }}
        />
      )}
      {taskAction && (
        <ActivityTaskActionDialog
          key={`${taskAction.action}-${taskAction.task.key}`}
          task={taskAction.task}
          action={taskAction.action}
          workspaceSlug={taskWorkspaceSlug(taskAction.task)}
          onClose={() => setTaskAction(null)}
          onDeleted={() => {
            void data.refresh();
            void mutate(
              (key) =>
                typeof key === "string" &&
                (key.startsWith(`HOME_MY_TASKS_${taskWorkspaceSlug(taskAction.task)}_`) ||
                  key.startsWith(`CURRENT_WORKSPACE_PROFILE_ISSUES_${taskWorkspaceSlug(taskAction.task)}_`))
            );
          }}
        />
      )}
    </section>
  );
});

export const ActivityOverview = observer(function ActivityOverview({ workspaceSlug }: { workspaceSlug?: string }) {
  const { data: user } = useUser();
  return user ? <ActivityOverviewContent key={user.id} workspaceSlug={workspaceSlug} user={user} /> : null;
});
