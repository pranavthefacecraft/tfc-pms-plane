import useSWR from "swr";
import { sortBy } from "lodash-es";
import { WORKSPACE_PARTIAL_PROJECTS } from "@plane/constants";
import type { IWorkspace, TPartialProject, TProject } from "@plane/types";
import { useProject } from "@/hooks/store/use-project";

export function orderedOrganizations(workspaces: Record<string, IWorkspace>) {
  return sortBy(Object.values(workspaces), [
    (workspace) => (workspace.is_personal ? 0 : 1),
    (workspace) => -Date.parse(String(workspace.created_at)),
    "name",
  ]);
}

export function useOrganizationProjects(workspace: IWorkspace, enabled = true, includeDetails = false) {
  const { projectMap, fetchPartialProjects, fetchProjects } = useProject();
  const { data, error, isLoading, mutate } = useSWR<TPartialProject[] | TProject[], unknown>(
    enabled ? `${WORKSPACE_PARTIAL_PROJECTS(workspace.slug)}${includeDetails ? "_DETAILS" : ""}` : null,
    () => (includeDetails ? fetchProjects(workspace.slug) : fetchPartialProjects(workspace.slug)),
    { revalidateIfStale: false, revalidateOnFocus: false }
  );
  const projects = data
    ? sortBy(
        Object.values(projectMap).filter(
          (project) =>
            (typeof project.workspace === "string" ? project.workspace : project.workspace.id) === workspace.id &&
            !project.archived_at
        ),
        [(project) => project.sort_order ?? 65535, "name"]
      )
    : [];
  return { projects, error, isLoading, retry: () => void mutate() };
}
