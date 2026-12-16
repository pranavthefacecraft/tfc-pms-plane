import type { TPersonalTaskStatus } from "@/services/personal-task.service";

export const PERSONAL_STATUSES = [
  { id: "", name: "No Status" },
  { id: "on_track", name: "On Track" },
  { id: "needs_attention", name: "Needs Attention" },
  { id: "at_risk", name: "At Risk" },
  { id: "blocked", name: "Blocked" },
  { id: "on_hold", name: "On Hold" },
  { id: "completed", name: "Completed" },
] as const satisfies readonly { id: TPersonalTaskStatus; name: string }[];
