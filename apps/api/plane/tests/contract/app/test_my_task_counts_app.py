# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

import pytest
from django.utils import timezone
from uuid import uuid4

from plane.db.models import FileAsset, Issue, IssueAssignee, IssueComment, Profile, Project, ProjectMember, State
from plane.app.serializers.issue import IssueCreateSerializer


@pytest.mark.contract
@pytest.mark.django_db
def test_counts_and_subtasks_respect_visibility(session_client, workspace, create_user):
    project = Project.objects.create(name="Tasks", identifier="CNT", workspace=workspace, guest_view_all_features=False)
    membership = ProjectMember.objects.create(workspace=workspace, project=project, member=create_user, role=20)
    state = State.objects.create(name="Todo", project=project, workspace=workspace, group="unstarted")
    parent = Issue.objects.create(name="Parent", project=project, workspace=workspace, state=state)
    IssueAssignee.objects.create(issue=parent, assignee=create_user, project=project, workspace=workspace)
    own = Issue.objects.create(
        name="Own child",
        parent=parent,
        project=project,
        workspace=workspace,
        state=state,
        created_by=create_user,
        priority="high",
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
            issue=parent,
            project=project,
            workspace=workspace,
            entity_type=FileAsset.EntityTypeContext.ISSUE_ATTACHMENT,
            is_uploaded=uploaded,
            is_deleted=deleted_asset,
        )
    url = f"/api/workspaces/{workspace.slug}/my-tasks/"
    task = session_client.get(url, {"view": "list"}).json()["results"][0]
    assert (task["attachment_count"], task["comment_count"], task["subtask_count"]) == (1, 1, 2)
    children = session_client.get(url, {"view": "subtasks", "parent": str(parent.id)}).json()["results"]
    assert {child["id"] for child in children} == {str(own.id), str(other.id)}
    assert next(child for child in children if child["id"] == str(own.id)) == {
        "id": str(own.id),
        "name": "Own child",
        "priority": "high",
        "state_group": "unstarted",
    }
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


@pytest.mark.contract
@pytest.mark.django_db
def test_board_subtask_creation_and_completion(session_client, workspace, create_user, mocker):
    project = Project.objects.create(name="Tasks", identifier="BRD", workspace=workspace)
    ProjectMember.objects.create(workspace=workspace, project=project, member=create_user, role=20)
    todo = State.objects.create(name="Todo", project=project, workspace=workspace, group="unstarted", default=True)
    done = State.objects.create(name="Done", project=project, workspace=workspace, group="completed")
    parent = Issue.objects.create(name="Parent", project=project, workspace=workspace, state=todo)
    IssueAssignee.objects.create(issue=parent, assignee=create_user, project=project, workspace=workspace)
    for task in ("issue_activity", "model_activity", "issue_description_version_task"):
        mocker.patch(f"plane.app.views.issue.base.{task}.delay")

    url = f"/api/workspaces/{workspace.slug}/projects/{project.id}/issues/"
    created = session_client.post(url, {"name": "Child", "parent_id": str(parent.id)}, format="json")
    assert created.status_code == 201
    child_id = created.data["id"]
    assert session_client.patch(f"{url}{child_id}/", {"state_id": str(done.id)}, format="json").status_code == 204
    children = session_client.get(
        f"/api/workspaces/{workspace.slug}/my-tasks/", {"view": "subtasks", "parent": str(parent.id)}
    ).json()["results"]
    assert children[0]["id"] == str(child_id)
    assert children[0]["state_group"] == "completed"


@pytest.mark.contract
@pytest.mark.django_db
def test_personal_order_is_saved_and_rejects_stale_or_invalid_updates(session_client, workspace, create_user):
    Profile.objects.get_or_create(user=create_user)
    url = "/api/users/me/my-task-order/"
    task = f"{workspace.id}:project:{uuid4()}"
    assert session_client.get(url).json() == {"order": []}
    assert session_client.put(url, {"order": [task], "previous": []}, format="json").status_code == 200
    assert session_client.get(url).json() == {"order": [task]}
    assert session_client.put(url, {"order": [], "previous": []}, format="json").status_code == 409
    assert session_client.put(url, {"order": [task, task], "previous": [task]}, format="json").status_code == 400
    assert session_client.put(url, {"order": ["invalid"], "previous": [task]}, format="json").status_code == 400


@pytest.mark.contract
@pytest.mark.django_db
def test_subtask_parent_cannot_create_a_cycle(workspace):
    project = Project.objects.create(name="Tasks", identifier="CYC", workspace=workspace)
    state = State.objects.create(name="Todo", project=project, workspace=workspace, group="unstarted")
    root = Issue.objects.create(name="Root", project=project, workspace=workspace, state=state)
    child = Issue.objects.create(name="Child", parent=root, project=project, workspace=workspace, state=state)
    for parent in (root, child):
        serializer = IssueCreateSerializer(
            root, data={"parent_id": str(parent.id)}, partial=True, context={"project_id": project.id}
        )
        assert not serializer.is_valid()
        assert "parent_id" in serializer.errors


@pytest.mark.contract
@pytest.mark.django_db
def test_subtask_reparenting_uses_project_permissions_and_rejects_cycles(
    session_client, workspace, create_user, mocker
):
    project = Project.objects.create(name="Tasks", identifier="MOV", workspace=workspace)
    membership = ProjectMember.objects.create(workspace=workspace, project=project, member=create_user, role=20)
    state = State.objects.create(name="Todo", project=project, workspace=workspace, group="unstarted")
    parent = Issue.objects.create(name="Parent", project=project, workspace=workspace, state=state)
    target = Issue.objects.create(name="Target", project=project, workspace=workspace, state=state)
    child = Issue.objects.create(name="Child", parent=parent, project=project, workspace=workspace, state=state)
    for task in ("issue_activity", "model_activity", "issue_description_version_task"):
        mocker.patch(f"plane.app.views.issue.base.{task}.delay")
    url = f"/api/workspaces/{workspace.slug}/projects/{project.id}/issues/{child.id}/"
    assert session_client.patch(url, {"parent_id": str(target.id)}, format="json").status_code == 204
    child.refresh_from_db()
    assert child.parent_id == target.id
    target_url = f"/api/workspaces/{workspace.slug}/projects/{project.id}/issues/{target.id}/"
    assert session_client.patch(target_url, {"parent_id": str(child.id)}, format="json").status_code == 400
    Issue.objects.filter(id=child.id).update(created_by=None)
    membership.is_active = False
    membership.save(update_fields=["is_active"])
    assert session_client.patch(url, {"parent_id": str(parent.id)}, format="json").status_code == 403
