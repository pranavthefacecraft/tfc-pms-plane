import useSWR from "swr";
import type { IWorkspace, IUser } from "@plane/types";
import { personalTaskService } from "@/services/personal-task.service";
import { MyTasksService } from "@/services/workspace-my-tasks.service";
import type { TOverviewTask } from "./activity-overview.helpers";
import { dateKey, overviewTasks, taskActiveToday } from "./activity-overview.helpers";

const taskService = new MyTasksService();

export function useGlobalActivity(workspaces: IWorkspace[] | undefined, user: IUser, days: Date[], today: string) {
  const start = dateKey(days[0]);
  const end = dateKey(days[days.length - 1]);
  const result = useSWR(
    workspaces
      ? ["global-activity", user.id, workspaces.map(({ id, slug, role }) => [id, slug, role]), start, end, today]
      : null,
    async () => {
      const groups = await Promise.all(
        (workspaces ?? []).map(async (workspace) => {
          const [personal, schedule, activity] = await Promise.all([
            workspace.role >= 15 ? personalTaskService.list(workspace.slug) : Promise.resolve([]),
            taskService.schedule(workspace.slug, start, end),
            taskService.activity(workspace.slug, today),
          ]);
          const scoped = (task: TOverviewTask): TOverviewTask => ({
            ...task,
            key: `${workspace.id}:${task.key}`,
            workspaceSlug: workspace.slug,
            workspaceName: workspace.name,
            personalWorkspace: workspace.is_personal,
          });
          return {
            calendarTasks: overviewTasks(personal, schedule.results, user.user_timezone).map(scoped),
            todayTasks: overviewTasks(personal, activity.results, user.user_timezone)
              .filter((task) => taskActiveToday(task, today, user.user_timezone))
              .map(scoped),
          };
        })
      );
      return {
        calendarTasks: groups.flatMap((group) => group.calendarTasks),
        todayTasks: groups.flatMap((group) => group.todayTasks),
      };
    }
  );
  const updateAssignees = async (task: TOverviewTask, assigneeIds: string[]) => {
    const update = (item: TOverviewTask): TOverviewTask =>
      item.key === task.key && item.project
        ? { ...item, project: { ...item.project, assignee_ids: assigneeIds } }
        : item;
    await result.mutate(
      (data) =>
        data && {
          calendarTasks: data.calendarTasks.map(update),
          todayTasks: data.todayTasks.map(update),
        },
      { revalidate: false }
    );
  };
  return {
    calendarTasks: result.data?.calendarTasks ?? [],
    todayTasks: result.data?.todayTasks ?? [],
    activityLoading: !result.data && !result.error,
    scheduleLoading: !result.data && !result.error,
    activityError: Boolean(result.error),
    scheduleError: Boolean(result.error),
    refresh: result.mutate,
    updateAssignees,
  };
}
