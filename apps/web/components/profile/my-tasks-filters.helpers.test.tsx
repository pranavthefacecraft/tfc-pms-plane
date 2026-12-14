import { expect, it } from "vitest";
import type { TProfileTask } from "@/hooks/use-my-profile";
import { EMPTY_FILTERS, filterCount, matchesTaskFilters } from "./my-tasks-filters.helpers";
import type { TTaskFilters } from "./my-tasks-filters.helpers";

const TODAY = "2026-10-31";
const project = {
  key: "project",
  name: "Project task",
  due: "2026-11-01",
  completed: false,
  organization: { id: "team" },
  project: { assignee_ids: ["me"], status_name: "On Track" },
} as Extract<TProfileTask, { project: unknown }>;
const personal = {
  key: "personal",
  name: "Private task",
  due: "2026-11-03",
  completed: false,
  organization: { id: "team" },
  personal: { status: "on_track" },
} as Extract<TProfileTask, { personal: unknown }>;
const matches = (row: TProfileTask, filters: Partial<TTaskFilters>) =>
  matchesTaskFilters(row, { ...EMPTY_FILTERS, ...filters }, TODAY, "me");

it("filters private tasks independently of their owning organisation", () => {
  expect(matches(project, { excludedOrganizations: ["team"] })).toBe(false);
  expect(matches(personal, { excludedOrganizations: ["team"] })).toBe(true);
  expect(matches(project, { excludePersonal: true })).toBe(true);
  expect(matches(personal, { excludePersonal: true })).toBe(false);
  expect(matches(personal, { excludePersonal: true, excludedOrganizations: ["team"] })).toBe(false);
  expect(matches(project, { excludePersonal: true, excludedOrganizations: ["team"] })).toBe(false);
  expect(matches(project, { excludedOrganizations: ["other"] })).toBe(true);
  expect(filterCount({ excludePersonal: true, excludedOrganizations: ["team"], taskFilters: ["due"] })).toBe(3);
});

it("applies predefined task filters together", () => {
  const taskFilters: TTaskFilters["taskFilters"] = ["completion", "assigned", "status", "due", "project"];
  expect(matches(project, { taskFilters })).toBe(true);
  expect(matches(personal, { taskFilters })).toBe(false);
  expect(matches({ ...project, completed: true }, { taskFilters })).toBe(false);
  expect(matches({ ...project, project: { ...project.project, assignee_ids: ["other"] } }, { taskFilters })).toBe(
    false
  );
  expect(matches({ ...project, project: { ...project.project, status_name: null } }, { taskFilters })).toBe(false);
  expect(matches(personal, { taskFilters: ["assigned", "status"] })).toBe(true);
  expect(matches({ ...personal, personal: { ...personal.personal, status: "" } }, { taskFilters: ["status"] })).toBe(
    false
  );
  expect(matchesTaskFilters(personal, { ...EMPTY_FILTERS, taskFilters: ["assigned"] }, TODAY)).toBe(false);
});

it("includes only days one through three in the due-date filter", () => {
  const filters = { taskFilters: ["due"] as TTaskFilters["taskFilters"] };
  for (const due of ["2026-10-30", TODAY, "2026-11-04", null]) {
    expect(matches({ ...project, due }, filters)).toBe(false);
  }
  for (const due of ["2026-11-01", "2026-11-02", "2026-11-03"]) {
    expect(matches({ ...project, due }, filters)).toBe(true);
  }
});
