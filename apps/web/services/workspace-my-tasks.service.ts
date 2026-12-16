/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { API_BASE_URL } from "@plane/constants";
import type { TIssuePriorities, TStateGroups } from "@plane/types";
import { APIService } from "@/services/api.service";

export type TMyTasksTab = "upcoming" | "overdue" | "completed";

export type TMyTask = {
  id: string;
  name: string;
  sequence_id: number;
  project_id: string;
  project_identifier: string;
  priority: TIssuePriorities;
  target_date: string | null;
  completed_at: string | null;
  state_id: string;
  state_group: TStateGroups;
  state_name: string;
  state_color: string;
  completed_state_id: string | null;
  default_state_id: string | null;
};

export type TMyTasksResponse = {
  tab: TMyTasksTab;
  counts: Record<TMyTasksTab, number>;
  results: TMyTask[];
};
export type TMyTaskListItem = TMyTask & {
  project_name: string;
  project_role?: number;
  status_name?: string | null;
  created_at?: string;
  updated_at?: string;
  assignee_ids: string[];
  section_id: string | null;
  section_name: string | null;
  start_date: string | null;
  comment_count?: number;
  attachment_count?: number;
  subtask_count?: number;
};

export type TMySubtask = {
  id: string;
  name: string;
  priority: TIssuePriorities;
  state_group: TStateGroups;
};

export type TMyTasksParams = {
  tab: TMyTasksTab;
  limit: number;
  today: string;
};

export type TScheduledProjectTask = Pick<
  TMyTask,
  "id" | "name" | "project_id" | "project_identifier" | "sequence_id" | "target_date" | "completed_at" | "state_group"
> & {
  start_date: string | null;
  project_name: string;
  assignee_ids: string[];
  created_by: string | null;
  created_at: string;
};

export type TMyTaskFile = {
  id: string;
  kind: "attachment" | "link";
  name: string;
  url: string;
  mime_type: string;
  size: number;
  created_at: string;
  created_by_name: string | null;
  issue_id: string;
  issue_name: string;
  sequence_id: number;
  project_id: string;
  project_identifier: string;
  state_group: TStateGroups;
};

export class MyTasksService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  async order(): Promise<string[]> {
    const response = await this.get("/api/users/me/my-task-order/");
    return response.data.order;
  }

  async saveOrder(order: string[], previous: string[]): Promise<string[]> {
    const response = await this.put("/api/users/me/my-task-order/", { order, previous });
    return response.data.order;
  }

  async files(workspaceSlug: string): Promise<TMyTaskFile[]> {
    const response = await this.get(`/api/workspaces/${workspaceSlug}/my-tasks/`, { params: { view: "files" } });
    return response.data.results;
  }

  async subtasks(workspaceSlug: string, parentId: string): Promise<TMySubtask[]> {
    const response = await this.get(`/api/workspaces/${workspaceSlug}/my-tasks/`, {
      params: { view: "subtasks", parent: parentId },
    });
    return response.data.results;
  }

  async all(workspaceSlug: string): Promise<TMyTaskListItem[]> {
    const tasks: TMyTaskListItem[] = [];
    let count: number;
    do {
      // oxlint-disable-next-line no-await-in-loop -- Each offset depends on the preceding page.
      const response = await this.get(`/api/workspaces/${workspaceSlug}/my-tasks/`, {
        params: { view: "list", limit: 100, offset: tasks.length },
      });
      const page: { count: number; results: TMyTaskListItem[] } = response.data;
      tasks.push(...page.results);
      count = page.count;
      if (!page.results.length && tasks.length < count)
        throw new Error("Task list changed while loading. Please retry.");
    } while (tasks.length < count);
    return Array.from(new Map(tasks.map((task) => [task.id, task])).values());
  }

  async schedule(workspaceSlug: string, start: string, end: string): Promise<{ results: TScheduledProjectTask[] }> {
    const response = await this.get(`/api/workspaces/${workspaceSlug}/my-tasks/`, {
      params: { view: "schedule", start, end },
    });
    return response.data;
  }

  async activity(workspaceSlug: string, today: string): Promise<{ results: TScheduledProjectTask[] }> {
    const response = await this.get(`/api/workspaces/${workspaceSlug}/my-tasks/`, {
      params: { view: "activity", today },
    });
    return response.data;
  }

  async list(workspaceSlug: string, params: TMyTasksParams): Promise<TMyTasksResponse> {
    return this.get(`/api/workspaces/${workspaceSlug}/my-tasks/`, { params })
      .then((response) => response?.data)
      .catch((error) => {
        throw error?.response?.data;
      });
  }
}
