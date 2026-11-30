/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
import { SidebarPropertyListItem } from "@/components/common/layout/sidebar/property-list-item";
import { TaskDependencyPicker } from "@/components/common/task-dependency-picker";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { IssueRelationSelect } from "../issue-detail/relation-select";

const dependencyTypes = ["blocked_by", "blocking"] as const;

export const PeekOverviewDependencies = observer(function PeekOverviewDependencies(props: {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const {
    createRelation,
    relation: { getRelationByIssueIdRelationType },
  } = useIssueDetail();
  const count = getRelationByIssueIdRelationType(props.issueId, "blocked_by")?.length ?? 0;
  const hasBlocking = !!getRelationByIssueIdRelationType(props.issueId, "blocking")?.length;

  return (
    <SidebarPropertyListItem
      appearance="task-detail"
      label={t("common.dependencies")}
      childrenClassName="min-w-0 flex-col items-stretch gap-1.5 py-1"
    >
      {!props.disabled ? (
        <TaskDependencyPicker
          workspaceSlug={props.workspaceSlug}
          projectId={props.projectId}
          issueId={props.issueId}
          excludedIds={dependencyTypes.flatMap((type) => getRelationByIssueIdRelationType(props.issueId, type) ?? [])}
          onAdd={async (task, type) => {
            await createRelation(props.workspaceSlug, props.projectId, props.issueId, type, [task.id]);
          }}
        />
      ) : !count && !hasBlocking ? (
        <span className="text-13 text-tertiary">{t("common.none")}</span>
      ) : null}
      {count > 0 && (
        <p className="text-13 text-tertiary">
          Waiting for {count} linked {count === 1 ? "task" : "tasks"}
        </p>
      )}
      {dependencyTypes.map((relationKey) => (
        <IssueRelationSelect
          key={relationKey}
          {...props}
          relationKey={relationKey}
          renderModal={false}
          presentation="dependency"
        />
      ))}
    </SidebarPropertyListItem>
  );
});
