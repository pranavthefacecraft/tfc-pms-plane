# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

import pytest
from django.utils import timezone

from plane.db.models import FileAsset, Issue, IssueAssignee, IssueComment, Project, ProjectMember, State


@pytest.mark.contract
@pytest.mark.django_db
def test_counts_and_subtasks_respect_visibility(session_client, workspace, create_user):
    project = Project.objects.create(name="Tasks", identifier="CNT", workspace=workspace, guest_view_all_features=False)
    membership = ProjectMember.objects.create(workspace=workspace, project=project, member=create_user, role=20)
    state = State.objects.create(name="Todo", project=project, workspace=workspace, group="unstarted")
    parent = Issue.objects.create(name="Parent", project=project, workspace=workspace, state=state)
    IssueAssignee.objects.create(issue=parent, assignee=create_user, project=project, workspace=workspace)
    own = Issue.objects.create(
        name="Own child", parent=parent, project=project, workspace=workspace, state=state, created_by=create_user
    )
    Issue.objects.filter(id=own.id).update(created_by=create_user)
    other = Issue.objects.create(name="Other child", parent=parent, project=project, workspace=workspace, state=state)
    deleted = Issue.objects.create(
        name="Deleted child", parent=parent, project=project, workspace=workspace, state=state
    )
    Issue.all_objects.filter(id=deleted.id).update(deleted_at=timezone.now())
    IssueComment.objects.create(issue=parent, project=project, workspace=workspace)
    deleted_comment = IssueComment.objects.create(issue=parent, project=project, workspace=workspace)
    IssueComment.objects.filter(id=deleted_comment.id).update(deleted_at=timezone.now())
    for uploaded, deleted_asset in ((True, False), (False, False), (True, True)):
        FileAsset.objects.create(
            issue=parent, project=project, workspace=workspace,
            entity_type=FileAsset.EntityTypeContext.ISSUE_ATTACHMENT,
            is_uploaded=uploaded, is_deleted=deleted_asset,
        )
    url = f"/api/workspaces/{workspace.slug}/my-tasks/"
    task = session_client.get(url, {"view": "list"}).json()["results"][0]
    assert (task["attachment_count"], task["comment_count"], task["subtask_count"]) == (1, 1, 2)
    children = session_client.get(url, {"view": "subtasks", "parent": str(parent.id)}).json()["results"]
    assert {child["id"] for child in children} == {str(own.id), str(other.id)}
    assert session_client.get(url, {"view": "subtasks", "parent": str(other.id)}).status_code == 404
    assert session_client.get(url, {"view": "subtasks", "parent": "invalid"}).status_code == 404

    membership.role = 5
    membership.save(update_fields=["role"])
    task = session_client.get(url, {"view": "list"}).json()["results"][0]
    assert task["subtask_count"] == 1
    children = session_client.get(url, {"view": "subtasks", "parent": str(parent.id)}).json()["results"]
    assert [child["id"] for child in children] == [str(own.id)]
    membership.is_active = False
    membership.save(update_fields=["is_active"])
    assert session_client.get(url, {"view": "subtasks", "parent": str(parent.id)}).status_code == 404
