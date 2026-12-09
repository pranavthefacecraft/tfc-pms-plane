from uuid import uuid4

from django.db import transaction
from rest_framework import status
from rest_framework.response import Response

from plane.app.serializers import WorkSpaceSerializer
from plane.app.views.base import BaseAPIView
from plane.db.models import Workspace, WorkspaceMember
from plane.utils.cache import invalidate_cache


class PersonalWorkspaceEndpoint(BaseAPIView):
    @invalidate_cache(path="/api/users/me/workspaces/", multiple=True)
    @invalidate_cache(path="/api/users/me/settings/", multiple=True)
    @transaction.atomic
    def post(self, request):
        if request.user.is_bot:
            return Response({"error": "Personal organizations are only available to users."}, status=403)
        workspace, created = Workspace.objects.get_or_create(
            owner=request.user,
            is_personal=True,
            defaults={
                "name": "Personal",
                "slug": f"personal-{uuid4().hex}",
                "created_by": request.user,
            },
        )
        WorkspaceMember.objects.update_or_create(
            workspace=workspace,
            member=request.user,
            defaults={"role": 20, "is_active": True},
        )
        data = WorkSpaceSerializer(workspace).data
        data.update(role=20, total_members=1)
        return Response(data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)
