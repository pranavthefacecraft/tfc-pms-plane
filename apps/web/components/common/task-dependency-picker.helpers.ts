export type TaskDependencyType = "blocked_by" | "blocking";
export type TaskDependency = { id: string; name: string; relationType: TaskDependencyType };
export const dependencyLabels = { blocked_by: "Blocked by", blocking: "Blocking" } as const;
