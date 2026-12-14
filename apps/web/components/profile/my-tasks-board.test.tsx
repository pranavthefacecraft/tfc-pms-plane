import { expect, it } from "vitest";
import { dateForTaskGroup, sectionColumn, taskDateGroup } from "./my-tasks-board.helpers";

it("maps section names to board columns", () => {
  expect(sectionColumn("To Do")).toBe("todo");
  expect(sectionColumn("todo")).toBe("todo");
  expect(sectionColumn("In Progress")).toBe("progress");
  expect(sectionColumn("Waiting for review")).toBe("review");
  expect(sectionColumn("In Review")).toBe("review");
  expect(sectionColumn("Done")).toBe("done");
  expect(sectionColumn("Untitled section")).toBeNull();
  expect(sectionColumn(null)).toBeNull();
});

it("classifies due dates at the three-day boundary and across a year change", () => {
  const today = "2026-12-30";
  expect(taskDateGroup("2026-12-29", today)).toBe("overdue");
  expect(taskDateGroup(today, today)).toBe("today");
  expect(taskDateGroup("2026-12-31", today)).toBe("soon");
  expect(taskDateGroup("2027-01-02", today)).toBe("soon");
  expect(taskDateGroup("2027-01-03", today)).toBe("later");
  expect(taskDateGroup(null, today)).toBe("undated");
  expect(taskDateGroup("2027-01-02", "2027-01-03")).toBe("overdue");
});

it("uses the agreed dates for board drops across a year change", () => {
  const today = "2026-12-31";
  expect(dateForTaskGroup("overdue", today)).toBe("2026-12-30");
  expect(dateForTaskGroup("today", today)).toBe(today);
  expect(dateForTaskGroup("soon", today)).toBe("2027-01-01");
  expect(dateForTaskGroup("later", today)).toBe("2027-01-04");
  expect(dateForTaskGroup("undated", today)).toBeNull();
});
