import pytest

from plane.db.models import (
    Project,
    ProjectMember,
    ProjectMemberInvite,
    User,
    Workspace,
    WorkspaceMember,
    WorkspaceMemberInvite,
)


@pytest.mark.contract
@pytest.mark.django_db
class TestPersonalWorkspace:
    def test_provisions_one_empty_personal_organization_per_user(self, session_client, create_user, workspace):
        first = session_client.post("/api/users/me/personal-workspace/")
        second = session_client.post("/api/users/me/personal-workspace/")
        assert first.status_code == 201
        assert second.status_code == 200
        assert first.data["id"] == second.data["id"]
        personal = Workspace.objects.get(pk=first.data["id"])
        assert personal.owner_id == create_user.id
        assert personal.name == "Personal"
        assert personal.is_personal
        assert Workspace.objects.filter(owner=create_user, is_personal=True).count() == 1
        assert WorkspaceMember.objects.get(workspace=personal, member=create_user).role == 20
        assert not personal.workspace_project.exists()
        workspace.refresh_from_db()
        assert not workspace.is_personal
        listed = session_client.get("/api/users/me/workspaces/")
        assert any(str(item["id"]) == str(personal.id) and item["is_personal"] for item in listed.data), listed.data

    def test_personal_organization_is_not_accessible_to_other_users(self, session_client, create_user):
        other = User.objects.create(email="other-personal@example.com", username="other-personal")
        personal = Workspace.objects.create(name="Personal", slug="other-personal", owner=other, is_personal=True)
        WorkspaceMember.objects.create(workspace=personal, member=other, role=20)
        response = session_client.get("/api/users/me/workspaces/")
        assert all(str(item["id"]) != str(personal.id) for item in response.data)
        assert session_client.get(f"/api/workspaces/{personal.slug}/projects/").status_code == 403
        mine = session_client.post("/api/users/me/personal-workspace/")
        assert mine.status_code == 201
        assert mine.data["id"] != str(personal.id)

    def test_personal_cannot_be_deleted_or_invite_members(self, session_client):
        response = session_client.post("/api/users/me/personal-workspace/")
        slug = response.data["slug"]
        assert session_client.delete(f"/api/workspaces/{slug}/").status_code == 400
        response = session_client.post(
            f"/api/workspaces/{slug}/invitations/",
            {"emails": [{"email": "invited@example.com", "role": 15}]},
            format="json",
        )
        assert response.status_code == 403
        assert not WorkspaceMemberInvite.objects.filter(workspace__slug=slug).exists()
        response = session_client.patch(f"/api/workspaces/{slug}/", {"is_personal": False}, format="json")
        assert response.status_code == 200
        assert Workspace.objects.get(slug=slug).is_personal

    def test_regular_organization_cannot_be_marked_personal(self, session_client, workspace):
        response = session_client.patch(f"/api/workspaces/{workspace.slug}/", {"is_personal": True}, format="json")
        assert response.status_code == 200
        workspace.refresh_from_db()
        assert not workspace.is_personal

    @pytest.mark.parametrize("endpoint", ["collaborator-invites", "invitations"])
    def test_personal_projects_cannot_invite_collaborators(self, session_client, create_user, endpoint):
        response = session_client.post("/api/users/me/personal-workspace/")
        personal = Workspace.objects.get(pk=response.data["id"])
        project = Project.objects.create(name="Private Project", identifier="PRV", workspace=personal)
        ProjectMember.objects.create(project=project, workspace=personal, member=create_user, role=20)
        response = session_client.post(
            f"/api/workspaces/{personal.slug}/projects/{project.id}/{endpoint}/",
            {"emails" if endpoint == "invitations" else "invites": [{"email": "invited@example.com", "role": 15}]},
            format="json",
        )
        assert response.status_code == 403
        assert not WorkspaceMemberInvite.objects.filter(workspace=personal).exists()
        assert not ProjectMemberInvite.objects.filter(workspace=personal).exists()

    @pytest.mark.parametrize("bulk", [False, True])
    def test_personal_cannot_accept_a_workspace_invitation(self, session_client, create_user, bulk):
        owner = User.objects.create(email="private-owner@example.com", username="private-owner")
        personal = Workspace.objects.create(name="Personal", slug="private-owner", owner=owner, is_personal=True)
        invitation = WorkspaceMemberInvite.objects.create(
            workspace=personal, email=create_user.email, token="test-token", role=15
        )
        url = f"/api/workspaces/{personal.slug}/invitations/{invitation.id}/join/"
        payload = {"accepted": True, "token": invitation.token}
        if bulk:
            url = "/api/users/me/workspaces/invitations/"
            payload = {"invitations": [str(invitation.id)]}
        response = session_client.post(url, payload, format="json")
        assert response.status_code == 403
        assert not WorkspaceMember.objects.filter(workspace=personal, member=create_user).exists()

    def test_personal_cannot_accept_a_project_invitation(self, session_client, create_user):
        owner = User.objects.create(email="private-owner@example.com", username="private-owner")
        personal = Workspace.objects.create(name="Personal", slug="private-owner", owner=owner, is_personal=True)
        project = Project.objects.create(name="Private Project", identifier="PRV", workspace=personal)
        invitation = ProjectMemberInvite.objects.create(
            project=project, workspace=personal, email=create_user.email, token="test-token", role=15
        )
        response = session_client.post(
            f"/api/workspaces/{personal.slug}/projects/{project.id}/join/{invitation.id}/",
            {"token": invitation.token},
            format="json",
        )
        assert response.status_code == 403
        assert not WorkspaceMember.objects.filter(workspace=personal, member=create_user).exists()
        assert not ProjectMember.objects.filter(project=project, member=create_user).exists()

    def test_provisioning_requires_authentication(self, api_client):
        assert api_client.post("/api/users/me/personal-workspace/").status_code in (401, 403)
        assert not Workspace.objects.filter(is_personal=True).exists()
