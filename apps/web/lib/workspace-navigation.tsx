import { createContext, useContext } from "react";
import { useParams } from "next/navigation";

// Global pages use Personal for workspace-only links without selecting an organisation.
export const WorkspaceNavigationContext = createContext<string | undefined>(undefined);

export function useNavigationWorkspaceSlug() {
  const { workspaceSlug } = useParams();
  const fallback = useContext(WorkspaceNavigationContext);
  return workspaceSlug?.toString() || fallback;
}
