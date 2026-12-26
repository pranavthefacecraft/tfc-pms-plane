# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

from uuid import uuid4

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from plane.db.models import Team, TeamMember, User, Workspace, WorkspaceMember


@pytest.fixture
def member(workspace):
    user = User.objects.create(email="team-member@example.test", username=uuid4().hex)
    WorkspaceMember.objects.create(workspace=workspace, member=user, role=15)
    return user


def url(workspace, suffix=""):
    return f"/api/workspaces/{workspace.slug}/teams/{suffix}"


@pytest.mark.contract
@pytest.mark.django_db
class TestTeams:
    def test_create_update_replace_members_and_delete(self, workspace, session_client, create_user, member):
        response = session_client.post(
            url(workspace),
            {"name": "Design", "description": "Creative", "member_ids": [str(create_user.id), str(member.id)]},
            format="json",
        )
        assert response.status_code == 201
        team = response.json()
        assert team["name"] == "Design"
        assert set(team["member_ids"]) == {str(create_user.id), str(member.id)}
        assert session_client.get(url(workspace)).json() == [team]
        assert session_client.get(url(workspace, "me/")).json() == [{"id": team["id"], "name": "Design"}]

        response = session_client.patch(
            url(workspace, f"{team['id']}/"), {"name": "Product", "member_ids": [str(member.id)]}, format="json"
        )
        assert response.status_code == 200
        assert response.json()["member_ids"] == [str(member.id)]
        assert session_client.get(url(workspace, "me/")).json() == []
        assert (
            session_client.patch(
                url(workspace, f"{team['id']}/"), {"member_ids": [str(create_user.id)]}, format="json"
            ).status_code
            == 200
        )
        assert TeamMember.objects.filter(team_id=team["id"], member=create_user).count() == 1
        assert session_client.delete(url(workspace, f"{team['id']}/")).status_code == 204
        assert session_client.get(url(workspace, "me/")).json() == []
        assert session_client.delete(url(workspace, f"{team['id']}/")).status_code == 404

    def test_me_filters_membership_and_team_state(self, workspace, session_client, create_user):
        for name in ("visible", "inactive", "removed", "deleted"):
            team = Team.objects.create(workspace=workspace, name=name)
            membership = TeamMember.objects.create(team=team, member=create_user, is_active=name != "inactive")
            if name == "removed":
                TeamMember.objects.filter(pk=membership.pk).update(deleted_at=timezone.now())
            if name == "deleted":
                Team.objects.filter(pk=team.pk).update(deleted_at=timezone.now())
        assert [item["name"] for item in session_client.get(url(workspace, "me/")).json()] == ["visible"]
        WorkspaceMember.objects.filter(workspace=workspace, member=create_user).update(is_active=False)
        assert session_client.get(url(workspace, "me/")).status_code == 403
        WorkspaceMember.objects.filter(workspace=workspace, member=create_user).update(
            is_active=True, deleted_at=timezone.now()
        )
        assert session_client.get(url(workspace, "me/")).status_code == 403

    @pytest.mark.parametrize("role", [5, 15])
    def test_non_admin_can_read_own_teams_but_not_manage(self, workspace, session_client, create_user, member, role):
        team = Team.objects.create(workspace=workspace, name="Team")
        TeamMember.objects.create(team=team, member=create_user)
        workspace.owner = member
        workspace.save()
        WorkspaceMember.objects.filter(workspace=workspace, member=create_user).update(role=role)
        assert session_client.get(url(workspace, "me/")).status_code == 200
        assert session_client.get(url(workspace)).status_code == 403
        assert session_client.post(url(workspace), {"name": "No"}, format="json").status_code == 403
        assert session_client.patch(url(workspace, f"{team.id}/"), {"name": "No"}, format="json").status_code == 403
        assert session_client.delete(url(workspace, f"{team.id}/")).status_code == 403

    def test_active_owner_can_manage_even_without_admin_role(self, workspace, session_client, create_user):
        WorkspaceMember.objects.filter(workspace=workspace, member=create_user).update(role=15)
        assert session_client.post(url(workspace), {"name": "Owners team"}, format="json").status_code == 201

    def test_workspace_scope_and_authentication(self, workspace, session_client, create_user, member, api_client):
        other = Workspace.objects.create(name="Other", slug="team-other", owner=create_user)
        other_team = Team.objects.create(workspace=other, name="Other team")
        TeamMember.objects.create(team=other_team, member=create_user)
        assert session_client.get(url(other, "me/")).status_code == 403
        assert session_client.get(url(other)).status_code == 403
        WorkspaceMember.objects.create(workspace=other, member=create_user, role=20)
        assert (
            session_client.patch(url(workspace, f"{other_team.id}/"), {"name": "No"}, format="json").status_code == 404
        )
        assert session_client.delete(url(workspace, f"{other_team.id}/")).status_code == 404
        assert session_client.get(url(workspace, "me/")).json() == []
        anonymous = APIClient()
        assert anonymous.get(url(workspace, "me/")).status_code in (401, 403)
        assert anonymous.post(url(workspace), {"name": "No"}, format="json").status_code in (401, 403)

    def test_validation_is_atomic(self, workspace, session_client, member):
        team = Team.objects.create(workspace=workspace, name="Original")
        outsider = User.objects.create(email="outsider@example.test", username=uuid4().hex)
        for ids in ([str(outsider.id)], [str(member.id), str(member.id)], ["not-a-uuid"]):
            response = session_client.patch(
                url(workspace, f"{team.id}/"), {"name": "Changed", "member_ids": ids}, format="json"
            )
            assert response.status_code == 400
            team.refresh_from_db()
            assert team.name == "Original"
            assert not TeamMember.objects.filter(team=team).exists()
        WorkspaceMember.objects.filter(workspace=workspace, member=member).update(is_active=False)
        assert (
            session_client.post(
                url(workspace), {"name": "Invalid", "member_ids": [str(member.id)]}, format="json"
            ).status_code
            == 400
        )
        assert session_client.post(url(workspace), {"name": "Original"}, format="json").status_code == 400
        assert session_client.post(url(workspace), {"name": ""}, format="json").status_code == 400

    def test_management_list_excludes_inactive_and_deleted_memberships(self, workspace, session_client, member):
        team = Team.objects.create(workspace=workspace, name="Team")
        membership = TeamMember.objects.create(team=team, member=member)
        assert session_client.get(url(workspace)).json()[0]["member_ids"] == [str(member.id)]
        WorkspaceMember.objects.filter(workspace=workspace, member=member).update(is_active=False)
        assert session_client.get(url(workspace)).json()[0]["member_ids"] == []
        WorkspaceMember.objects.filter(workspace=workspace, member=member).update(is_active=True)
        TeamMember.objects.filter(pk=membership.pk).update(is_active=False)
        assert session_client.get(url(workspace)).json()[0]["member_ids"] == []
        assert session_client.patch(
            url(workspace, f"{team.id}/"), {"member_ids": [str(member.id)]}, format="json"
        ).json()["member_ids"] == [str(member.id)]
        TeamMember.objects.filter(pk=membership.pk).update(deleted_at=timezone.now())
        assert session_client.get(url(workspace)).json()[0]["member_ids"] == []

    def test_personal_workspace_rejects_team_creation(self, workspace, session_client, create_user):
        workspace.is_personal = True
        workspace.save()
        assert session_client.post(url(workspace), {"name": "No"}, format="json").status_code == 400
        team = Team.objects.create(workspace=workspace, name="Legacy")
        TeamMember.objects.create(team=team, member=create_user)
        assert session_client.get(url(workspace, "me/")).json() == []
        assert session_client.patch(url(workspace, f"{team.id}/"), {"name": "No"}, format="json").status_code == 400
