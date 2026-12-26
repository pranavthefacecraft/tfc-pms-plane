import { useRef, useState } from "react";
import { sortBy } from "lodash-es";
import useSWR, { useSWRConfig } from "swr";
import type { IWorkspace } from "@plane/types";
import { setToast } from "@plane/blocks/toast";
import type { TaskRow } from "@/components/profile/my-tasks-board.helpers";
import { IssueService } from "@/services/issue/issue.service";
import { personalTaskError, personalTaskService } from "@/services/personal-task.service";
import { MyTasksService } from "@/services/workspace-my-tasks.service";
import { WorkspaceService } from "@/services/workspace.service";

const taskService = new MyTasksService();
const issueService = new IssueService();
const workspaceService = new WorkspaceService();

export type TProfileTask = TaskRow & { organization: IWorkspace };

async function organizationTasks(organization: IWorkspace): Promise<TProfileTask[]> {
  const [assigned, personal] = await Promise.all([
    taskService.all(organization.slug),
    organization.role >= 15 ? personalTaskService.list(organization.slug) : Promise.resolve([]),
  ]);
  return [
    ...assigned.map((task) => ({
      key: `${organization.id}:project:${task.id}`,
      name: task.name,
      due: task.target_date,
      completed: task.state_group === "completed",
      project: task,
      organization,
    })),
    ...personal.map((task) => ({
      key: `${organization.id}:personal:${task.id}`,
      name: task.name,
      due: task.target_date,
      completed: Boolean(task.completed_at),
      personal: task,
      organization,
    })),
  ];
}

export function useMyProfileTaskData(organizations: IWorkspace[], userId?: string) {
  return useSWR(
    userId ? ["my-profile-tasks", userId, organizations.map(({ id, slug, role }) => [id, slug, role])] : null,
    async () => {
      const groups = await Promise.all(organizations.map(organizationTasks));
      return sortBy(groups.flat(), [
        "completed",
        (task) => task.due ?? "9999-12-31",
        (task) => -Date.parse(task.personal?.updated_at ?? task.project?.updated_at ?? ""),
        "name",
      ]);
    }
  );
}

export function useMyProfileTasks(organizations: IWorkspace[], userId?: string) {
  const result = useMyProfileTaskData(organizations, userId);
  const { mutate: globalMutate } = useSWRConfig();
  const pending = useRef(new Set<string>());
  const [busy, setBusy] = useState(new Set<string>());
  const refresh = async (workspaceSlug: string) => {
    await Promise.all([
      result.mutate(),
      globalMutate((key) =>
        Array.isArray(key)
          ? key[0] === "global-activity" ||
            (key[0] === "my-tasks-files" && Array.isArray(key[1]) && key[1].includes(workspaceSlug)) ||
            (["my-tasks-list", "personal-tasks", "activity-schedule"].includes(String(key[0])) &&
              key[1] === workspaceSlug)
          : typeof key === "string" &&
            (key.startsWith(`HOME_MY_TASKS_${workspaceSlug}_`) ||
              key.startsWith(`CURRENT_WORKSPACE_PROFILE_ISSUES_${workspaceSlug}_`))
      ),
    ]);
  };
  const toggle = async (task: TProfileTask) => {
    if (pending.current.has(task.key)) return;
    pending.current.add(task.key);
    setBusy(new Set(pending.current));
    try {
      if (task.personal) {
        await personalTaskService.update(task.organization.slug, task.personal.id, { is_completed: !task.completed });
      } else {
        const stateId = task.completed ? task.project.default_state_id : task.project.completed_state_id;
        if (!stateId) throw new Error(`This project has no ${task.completed ? "default" : "completed"} state.`);
        await issueService.patchIssue(task.organization.slug, task.project.project_id, task.project.id, {
          state_id: stateId,
        });
      }
      await refresh(task.organization.slug);
    } catch (error) {
      console.error("Profile task update failed", error);
      setToast({
        type: "error",
        title: "Could not update task",
        message: error instanceof Error ? error.message : personalTaskError(error, "Please try again."),
      });
    } finally {
      pending.current.delete(task.key);
      setBusy(new Set(pending.current));
    }
  };
  return { ...result, busy, toggle, refresh };
}

export function useMyRecentProjects(organizations: IWorkspace[], userId?: string) {
  return useSWR(
    userId ? ["my-profile-recent-projects", userId, organizations.map(({ id, slug }) => [id, slug])] : null,
    async () => {
      const groups = await Promise.all(
        organizations.map(async (organization) => {
          const visits = await workspaceService.fetchWorkspaceRecents(organization.slug, "project");
          return visits.filter((visit) => visit.entity_name === "project").map((visit) => ({ organization, visit }));
        })
      );
      const recent = sortBy(groups.flat(), [(item) => -Date.parse(item.visit.visited_at)]);
      const projects = new Map<string, (typeof recent)[number]>();
      for (const item of recent) {
        const key = `${item.organization.id}:${item.visit.entity_data.id}`;
        if (!projects.has(key)) projects.set(key, item);
      }
      return Array.from(projects.values()).slice(0, 3);
    }
  );
}

export function useMyProfileTeams(organizations: IWorkspace[], userId: string) {
  const companies = organizations.filter((organization) => !organization.is_personal);
  return useSWR(["my-profile-teams", userId, companies.map(({ id, slug }) => [id, slug])], async () => {
    const groups = await Promise.all(
      companies.map(async (organization) => {
        const teams = await workspaceService.fetchMyTeams(organization.slug);
        return teams.map((team) => ({ team, organization }));
      })
    );
    return sortBy(groups.flat(), [(item) => item.team.name.toLocaleLowerCase(), (item) => item.organization.name]);
  });
}
