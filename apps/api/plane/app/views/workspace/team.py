# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

from django.db import transaction
from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from plane.app.serializers.team import TeamReadSerializer, TeamWriteSerializer
from plane.app.views.base import BaseAPIView
from plane.db.models import Team, TeamMember, WorkspaceMember


def workspace_for(request, slug, admin=False):
    membership = (
        WorkspaceMember.objects.select_related("workspace")
        .filter(
            workspace__slug=slug,
            workspace__deleted_at__isnull=True,
            member=request.user,
            is_active=True,
        )
        .first()
    )
    if not membership or (admin and membership.role != 20 and membership.workspace.owner_id != request.user.id):
        raise PermissionDenied()
    return membership.workspace


def teams_for(workspace):
    memberships = TeamMember.objects.filter(
        is_active=True,
        member__member_workspace__workspace=workspace,
        member__member_workspace__is_active=True,
        member__member_workspace__deleted_at__isnull=True,
    )
    return Team.objects.filter(workspace=workspace).prefetch_related(
        Prefetch("memberships", queryset=memberships, to_attr="visible_memberships")
    )


def save_team(workspace, data, team=None):
    serializer = TeamWriteSerializer(team, data=data, partial=team is not None, context={"workspace": workspace})
    serializer.is_valid(raise_exception=True)
    values = dict(serializer.validated_data)
    member_ids = values.pop("member_ids", None)
    if team is None:
        team = Team.objects.create(workspace=workspace, **values)
    else:
        for field, value in values.items():
            setattr(team, field, value)
        team.save()
    if member_ids is not None:
        TeamMember.objects.filter(team=team).exclude(member_id__in=member_ids).delete()
        existing = set(
            TeamMember.objects.filter(team=team, member_id__in=member_ids).values_list("member_id", flat=True)
        )
        TeamMember.objects.filter(team=team, member_id__in=member_ids, is_active=False).update(is_active=True)
        TeamMember.objects.bulk_create(
            [TeamMember(team=team, member_id=member_id) for member_id in member_ids if member_id not in existing]
        )
    return teams_for(workspace).get(pk=team.pk)


class TeamListEndpoint(BaseAPIView):
    def get(self, request, slug):
        workspace = workspace_for(request, slug, admin=True)
        return Response(TeamReadSerializer(teams_for(workspace), many=True).data)

    def post(self, request, slug):
        workspace = workspace_for(request, slug, admin=True)
        if workspace.is_personal:
            raise ValidationError({"error": "Teams are not allowed in personal workspaces."})
        with transaction.atomic():
            team = save_team(workspace, request.data)
            return Response(TeamReadSerializer(team).data, status=status.HTTP_201_CREATED)


class TeamDetailEndpoint(BaseAPIView):
    def patch(self, request, slug, pk):
        workspace = workspace_for(request, slug, admin=True)
        if workspace.is_personal:
            raise ValidationError({"error": "Teams are not allowed in personal workspaces."})
        with transaction.atomic():
            team = get_object_or_404(Team.objects.select_for_update(), workspace=workspace, pk=pk)
            team = save_team(workspace, request.data, team)
            return Response(TeamReadSerializer(team).data)

    def delete(self, request, slug, pk):
        workspace = workspace_for(request, slug, admin=True)
        with transaction.atomic():
            team = get_object_or_404(Team.objects.select_for_update(), workspace=workspace, pk=pk)
            TeamMember.objects.filter(team=team).delete()
            Team.objects.filter(pk=team.pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MyTeamsEndpoint(BaseAPIView):
    def get(self, request, slug):
        workspace = workspace_for(request, slug)
        teams = Team.objects.filter(
            workspace=workspace,
            workspace__is_personal=False,
            memberships__member=request.user,
            memberships__is_active=True,
            memberships__deleted_at__isnull=True,
        ).values("id", "name")
        return Response(list(teams))
