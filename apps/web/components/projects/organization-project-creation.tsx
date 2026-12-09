import { observer } from "mobx-react";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import { CreateProjectModal } from "@/components/project/create-project-modal";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useAppRouter } from "@/hooks/use-app-router";

export const OrganizationProjectCreation = observer(function OrganizationProjectCreation() {
  const { workspaceSlug } = useParams();
  const searchParams = useSearchParams();
  const { currentWorkspace } = useWorkspace();
  const pathname = usePathname();
  const router = useAppRouter();
  const requested = searchParams.get("createProject") === "true";
  if (!requested || !currentWorkspace || currentWorkspace.slug !== workspaceSlug || currentWorkspace.role < 15)
    return null;
  return (
    <CreateProjectModal
      key={currentWorkspace.id}
      isOpen
      workspaceSlug={currentWorkspace.slug}
      onClose={() => {
        const next = new URLSearchParams(searchParams.toString());
        next.delete("createProject");
        router.replace(`${pathname}${next.size ? `?${next}` : ""}`);
      }}
    />
  );
});
