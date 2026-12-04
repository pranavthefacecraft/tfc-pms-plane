import { API_BASE_URL } from "@plane/constants";
import type { TSharedPersonalTask } from "@/services/personal-task.service";
import { APIService } from "@/services/api.service";

export type TIssueShareStatus = { token: string | null };
export type TSharedProjectTask = TSharedPersonalTask;

class IssueSharingService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  private path(slug: string, projectId: string, issueId: string) {
    return `/api/workspaces/${slug}/projects/${projectId}/issues/${issueId}/share/`;
  }

  async status(slug: string, projectId: string, issueId: string): Promise<TIssueShareStatus> {
    return (await this.get(this.path(slug, projectId, issueId))).data;
  }

  async enable(slug: string, projectId: string, issueId: string): Promise<TIssueShareStatus> {
    return (await this.post(this.path(slug, projectId, issueId), {})).data;
  }

  async revoke(slug: string, projectId: string, issueId: string): Promise<void> {
    await this.delete(this.path(slug, projectId, issueId));
  }

  async shared(token: string): Promise<TSharedProjectTask> {
    return (await this.get(`/api/shared/project-tasks/${token}/`)).data;
  }
}

export const issueSharingService = new IssueSharingService();
