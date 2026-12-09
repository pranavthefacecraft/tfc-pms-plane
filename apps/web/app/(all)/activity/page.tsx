import { observer } from "mobx-react";
import useSWR from "swr";
import { AuthenticationWrapper } from "@/lib/wrappers/authentication-wrapper";
import { WorkspaceNavigationContext } from "@/lib/workspace-navigation";
import { AppRailVisibilityProvider } from "@/lib/app-rail";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useMember } from "@/hooks/store/use-member";
import { orderedOrganizations } from "@/hooks/use-organization-projects";
import { LogoSpinner } from "@/components/common/logo-spinner";
import { ContentWrapper } from "@/components/core/content-wrapper";
import { PageHead } from "@/components/core/page-title";
import { ProjectShell } from "@/components/workspace/project-shell";
import { ActivityOverview } from "@/components/home/activity-overview";
import { HomePeekOverviewsRoot } from "@/components/issues/peek-overview/peek-overviews";
import { GlobalModals } from "@/components/common/modal/global";
import { RecorderProvider } from "@/components/recorder/recorder-provider";

const GlobalActivity = observer(function GlobalActivity() {
  const { workspaces, loader, ensurePersonalWorkspace } = useWorkspace();
  const { data: user } = useUser();
  const { fetchUserWorkspaceInfo, fetchUserProjectPermissions } = useUserPermissions();
  const {
    workspace: { fetchWorkspaceMembers },
  } = useMember();
  const personal = useSWR(user ? ["PERSONAL_ORGANIZATION", user.id] : null, ensurePersonalWorkspace, {
    revalidateIfStale: false,
    revalidateOnFocus: false,
  });
  const organizations = orderedOrganizations(workspaces);
  const navigationWorkspace = organizations.find((workspace) => workspace.is_personal) || organizations[0];
  const permissions = useSWR(
    user && organizations.length
      ? ["ACTIVITY_PERMISSIONS", user.id, organizations.map(({ id, slug, role }) => [id, slug, role])]
      : null,
    () =>
      Promise.all(
        organizations.map((workspace) =>
          Promise.all([
            fetchUserWorkspaceInfo(workspace.slug),
            fetchUserProjectPermissions(workspace.slug),
            fetchWorkspaceMembers(workspace.slug),
          ])
        )
      ),
    { revalidateOnFocus: false }
  );

  if (!navigationWorkspace || loader) {
    return personal.error ? (
      <div role="alert" className="p-6">
        Could not load your organisations.{" "}
        <button type="button" className="underline" onClick={() => void personal.mutate()}>
          Retry
        </button>
      </div>
    ) : (
      <div className="grid h-full place-items-center">
        <LogoSpinner />
      </div>
    );
  }

  return (
    <WorkspaceNavigationContext.Provider value={navigationWorkspace.slug}>
      <AppRailVisibilityProvider>
        <RecorderProvider workspaceSlug={navigationWorkspace.slug}>
          <GlobalModals workspaceSlug={navigationWorkspace.slug} />
          <ProjectShell>
            <ContentWrapper className="px-page-x pb-6">
              <PageHead title="Activity" />
              {(personal.error || permissions.error) && (
                <div role="alert" className="mt-4 text-13 text-danger-primary">
                  Could not load all organisation details.{" "}
                  <button
                    type="button"
                    className="underline"
                    onClick={() => {
                      void personal.mutate();
                      void permissions.mutate();
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}
              <HomePeekOverviewsRoot />
              <ActivityOverview />
            </ContentWrapper>
          </ProjectShell>
        </RecorderProvider>
      </AppRailVisibilityProvider>
    </WorkspaceNavigationContext.Provider>
  );
});

export default function ActivityPage() {
  return (
    <AuthenticationWrapper>
      <GlobalActivity />
    </AuthenticationWrapper>
  );
}
