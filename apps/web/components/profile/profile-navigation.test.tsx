import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ProfileOverviewPage from "@/app/(all)/[workspaceSlug]/(projects)/profile/[userId]/page";

const state = vi.hoisted(() => ({ view: "", userId: "me" }));
vi.mock("mobx-react", () => ({ observer: (component: unknown) => component }));
vi.mock("@/hooks/store/user", () => ({ useUser: () => ({ data: { id: state.userId } }) }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state.view ? `view=${state.view}` : ""),
}));
vi.mock("swr", () => ({ default: () => ({}) }));
vi.mock("@plane/i18n", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/components/core/page-title", () => ({ PageHead: () => null }));
vi.mock("@/components/profile/my-profile-page", () => ({ MyProfilePage: () => <div>Profile dashboard</div> }));
vi.mock("@/components/profile/my-tasks-page", () => ({ MyTasksPage: () => <div>My Tasks view</div> }));
vi.mock("@/components/profile/overview/stats", () => ({ ProfileStats: () => <div>Legacy profile stats</div> }));
vi.mock("@/components/profile/overview/workload", () => ({ ProfileWorkload: () => null }));
vi.mock("@/components/profile/overview/priority-distribution", () => ({ ProfilePriorityDistribution: () => null }));
vi.mock("@/components/profile/overview/state-distribution", () => ({ ProfileStateDistribution: () => null }));
vi.mock("@/components/profile/overview/activity", () => ({ ProfileActivity: () => null }));

it.each(["profile", "summary"])("opens the profile dashboard for the current user with view=%s", (view) => {
  state.view = view;
  expect(renderToStaticMarkup(<ProfileOverviewPage params={{ workspaceSlug: "team", userId: "me" }} />)).toContain(
    "Profile dashboard"
  );
});

it("preserves My Tasks at the existing profile route without a profile query", () => {
  state.view = "";
  expect(renderToStaticMarkup(<ProfileOverviewPage params={{ workspaceSlug: "team", userId: "me" }} />)).toContain(
    "My Tasks view"
  );
});

it("never shows the current user's personal dashboard on someone else's profile route", () => {
  state.view = "profile";
  const html = renderToStaticMarkup(<ProfileOverviewPage params={{ workspaceSlug: "team", userId: "other" }} />);
  expect(html).toContain("Legacy profile stats");
  expect(html).not.toContain("Profile dashboard");
});
