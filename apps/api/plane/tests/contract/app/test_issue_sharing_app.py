from uuid import uuid4

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from plane.db.models import Issue, Project, ProjectMember, User, WorkspaceMember

pytestmark = [pytest.mark.contract, pytest.mark.django_db]


@pytest.fixture
def shared_issue(workspace, create_user):
    project = Project.objects.create(workspace=workspace, name="Private project", identifier="SHR", network=0)
    ProjectMember.objects.create(project=project, member=create_user, role=20)
    return Issue.objects.create(
        project=project, workspace=workspace, name="Share this task", description_html="<p>Public notes</p>"
    )


def share_url(workspace, issue):
    return f"/api/workspaces/{workspace.slug}/projects/{issue.project_id}/issues/{issue.id}/share/"


def public_url(token):
    return f"/api/shared/project-tasks/{token}/"


def test_public_access_is_opt_in_read_only_and_limited(session_client, workspace, shared_issue):
    url = share_url(workspace, shared_issue)
    assert session_client.get(url).json() == {"token": None}
    response = session_client.post(url)
    assert response.status_code == 200
    token = response.json()["token"]
    assert token != str(shared_issue.id)
    assert session_client.post(url).json()["token"] == token
    assert session_client.get(url).json() == {"token": token}
    anonymous = APIClient()
    response = anonymous.get(public_url(token))
    assert response.status_code == 200
    assert response.json() == {
        "name": "Share this task",
        "description": "Public notes",
        "priority": "none",
        "start_date": None,
        "target_date": None,
        "completed_at": None,
    }
    assert response["Cache-Control"] == "no-store"
    assert response["X-Robots-Tag"] == "noindex, nofollow"
    assert response["Referrer-Policy"] == "no-referrer"
    for unknown in (shared_issue.id, uuid4()):
        assert anonymous.get(public_url(unknown)).status_code == 404
    for method in (anonymous.post, anonymous.patch, anonymous.delete):
        assert method(public_url(token)).status_code == 405


@pytest.mark.parametrize("role", [5, 15])
def test_non_admin_members_can_read_but_not_change_sharing(session_client, workspace, shared_issue, role):
    member = User.objects.create(email=f"share-member-{role}@example.com", username=f"share-member-{role}")
    WorkspaceMember.objects.create(workspace=workspace, member=member, role=role)
    ProjectMember.objects.create(project=shared_issue.project, member=member, role=role)
    client = APIClient()
    client.force_authenticate(member)
    token = session_client.post(share_url(workspace, shared_issue)).json()["token"]
    assert client.get(share_url(workspace, shared_issue)).json() == {"token": token}
    assert client.post(share_url(workspace, shared_issue)).status_code == 403
    assert client.delete(share_url(workspace, shared_issue)).status_code == 403
    assert APIClient().get(public_url(token)).status_code == 200


def test_outsiders_and_inactive_members_cannot_manage_sharing(session_client, workspace, shared_issue, create_user):
    outsider = User.objects.create(email="share-outsider@example.com", username="share-outsider")
    WorkspaceMember.objects.create(workspace=workspace, member=outsider, role=20)
    client = APIClient()
    client.force_authenticate(outsider)
    url = share_url(workspace, shared_issue)
    for method in (client.get, client.post, client.delete):
        assert method(url).status_code == 403
    WorkspaceMember.objects.filter(workspace=workspace, member=create_user).update(is_active=False)
    for method in (session_client.get, session_client.post, session_client.delete):
        assert method(url).status_code == 403
    for method in (APIClient().get, APIClient().post, APIClient().delete):
        assert method(url).status_code in (401, 403)


def test_cross_project_paths_cannot_change_task_sharing(session_client, workspace, shared_issue, create_user):
    other = Project.objects.create(workspace=workspace, name="Other project", identifier="OTH")
    ProjectMember.objects.create(project=other, member=create_user, role=20)
    url = share_url(workspace, shared_issue).replace(str(shared_issue.project_id), str(other.id))
    for method in (session_client.get, session_client.post, session_client.delete):
        assert method(url).status_code == 404


def test_revoking_and_resharing_rotates_token(session_client, workspace, shared_issue):
    url = share_url(workspace, shared_issue)
    token = session_client.post(url).json()["token"]
    assert session_client.delete(url).status_code == 204
    assert session_client.get(url).json() == {"token": None}
    assert APIClient().get(public_url(token)).status_code == 404
    replacement = session_client.post(url).json()["token"]
    assert replacement != token
    assert APIClient().get(public_url(replacement)).status_code == 200


@pytest.mark.parametrize("operation", ["archive", "delete", "draft", "archive_project", "delete_project"])
def test_unavailable_tasks_disable_public_link(session_client, workspace, shared_issue, operation):
    token = session_client.post(share_url(workspace, shared_issue)).json()["token"]
    if operation == "archive":
        Issue.objects.filter(pk=shared_issue.id).update(archived_at=timezone.now().date())
    elif operation == "delete":
        Issue.objects.filter(pk=shared_issue.id).update(deleted_at=timezone.now())
    elif operation == "draft":
        Issue.objects.filter(pk=shared_issue.id).update(is_draft=True)
    elif operation == "archive_project":
        Project.objects.filter(pk=shared_issue.project_id).update(archived_at=timezone.now())
    else:
        Project.objects.filter(pk=shared_issue.project_id).update(deleted_at=timezone.now())
    assert APIClient().get(public_url(token)).status_code == 404
