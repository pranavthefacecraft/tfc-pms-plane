/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useMemo, useState } from "react";
import { observer } from "mobx-react";
import { sortTasks, TaskSortMenu } from "@/components/common/task-sort";
import type { TaskSortOrder } from "@/components/common/task-sort";
import { IssuePeekOverview } from "@/components/issues/peek-overview";
import { useMember } from "@/hooks/store/use-member";
import { useProject } from "@/hooks/store/use-project";
import { useWorkspace } from "@/hooks/store/use-workspace";
import type { TProjectListTask } from "@/services/project/project-task-list.service";
import { ProjectCalendarGrid } from "./project-calendar-grid";
import { isCompleted } from "./project-list.helpers";
import type { TProjectListGroup } from "./project-list.helpers";
import {
  NoMatchingTasks,
  ProjectTaskCreateModal,
  ProjectTasksLoadState,
  ProjectTasksToolbar,
} from "./project-tasks-toolbar";
import type { TCreateTarget } from "./project-tasks-toolbar";
import { useProjectTaskList } from "./use-project-task-list";

export type TProjectCalendarRow = {
  key: string;
  name: string;
  due: string | null;
  completed: boolean;
  project: { start_date: string | null };
  task: TProjectListTask;
};

/** Turns the List/Board section groups back into one calendar row per visible task. */
export function projectCalendarRows(groups: TProjectListGroup[]): TProjectCalendarRow[] {
  return groups.flatMap((group) =>
    group.tasks.map((task) => ({
      key: task.id,
      name: task.name,
      due: task.target_date?.slice(0, 10) ?? null,
      completed: isCompleted(task),
      project: { start_date: task.start_date?.slice(0, 10) ?? null },
      task,
    }))
  );
}

/** Figma project Calendar tab: the List/Board toolbar above the Day / Week / Month project calendar. */
export const ProjectCalendar = observer(function ProjectCalendar({
  workspaceSlug,
  projectId,
}: {
  workspaceSlug: string;
  projectId: string;
}) {
  const list = useProjectTaskList(workspaceSlug, projectId);
  const { getUserDetails } = useMember();
  const { getProjectById } = useProject();
  const { getWorkspaceBySlug } = useWorkspace();
  const [creating, setCreating] = useState<TCreateTarget | null>(null);
  const [sort, setSort] = useState<TaskSortOrder>("default");
  const sortMenu = useMemo(() => <TaskSortMenu value={sort} onChange={setSort} />, [sort]);
  const rows = sortTasks(projectCalendarRows(list.groups), sort, list.today, (row) => ({
    name: row.name,
    due: row.due,
    completed: row.completed,
    updatedAt: row.task.updated_at,
  })).map((row) => ({
    key: row.key,
    name: row.name,
    due: row.due,
    completed: row.completed,
    project: row.project,
    task: row.task,
    tooltip: {
      name: row.name,
      due: row.due,
      organisation: getWorkspaceBySlug(workspaceSlug)?.name,
      project: getProjectById(projectId)?.name,
      assignees: row.task.assignee_ids.map((id) => {
        const person = getUserDetails(id);
        return { id, name: person?.display_name || `${person?.first_name ?? ""} ${person?.last_name ?? ""}`.trim() };
      }),
    },
  }));
  return (
    <section aria-label="Project calendar">
      <ProjectTasksToolbar list={list} onAdd={() => setCreating({})} sort={sortMenu} />
      {list.failed || list.loading ? (
        <ProjectTasksLoadState failed={list.failed} onRetry={list.retry} />
      ) : (
        <>
          {list.empty && list.filtered && <NoMatchingTasks filtered onReset={list.reset} />}
          <ProjectCalendarGrid
            rows={rows}
            today={list.today}
            timeZone={list.timeZone}
            onOpen={(row) => list.open(row.task)}
            onAdd={list.canEdit ? (day) => setCreating({ targetDate: day }) : undefined}
          />
          {list.truncated && (
            <p className="py-3 text-12 text-secondary">
              Showing the first 1,000 tasks. Use Work items for the full calendar.
            </p>
          )}
        </>
      )}
      <IssuePeekOverview />
      <ProjectTaskCreateModal
        projectId={projectId}
        target={creating}
        onClose={() => setCreating(null)}
        onCreated={list.refresh}
      />
    </section>
  );
});
