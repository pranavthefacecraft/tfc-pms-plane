from uuid import uuid4

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from plane.app.permissions import ROLE, WorkspaceUserPermission, allow_permission
from plane.app.views.base import BaseAPIView
from plane.db.models import Issue, IssuePublicShare


class IssueShareEndpoint(BaseAPIView):
    permission_classes = [WorkspaceUserPermission]

    def get_issue(self, slug, project_id, issue_id, *, lock=False):
        issues = Issue.issue_objects.filter(
            project_id=project_id, workspace__slug=slug, project__deleted_at__isnull=True
        )
        return get_object_or_404(issues.select_for_update(of=("self",)) if lock else issues, pk=issue_id)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST])
    def get(self, request, slug, project_id, issue_id):
        issue = self.get_issue(slug, project_id, issue_id)
        token = IssuePublicShare.objects.filter(issue=issue).values_list("token", flat=True).first()
        return Response({"token": str(token) if token else None})

    @allow_permission([ROLE.ADMIN])
    @transaction.atomic
    def post(self, request, slug, project_id, issue_id):
        issue = self.get_issue(slug, project_id, issue_id, lock=True)
        sharing, _ = IssuePublicShare.objects.get_or_create(issue=issue)
        if sharing.token is None:
            sharing.token = uuid4()
            sharing.save(update_fields=["token", "updated_at"])
        return Response({"token": str(sharing.token)})

    @allow_permission([ROLE.ADMIN])
    @transaction.atomic
    def delete(self, request, slug, project_id, issue_id):
        issue = self.get_issue(slug, project_id, issue_id, lock=True)
        IssuePublicShare.objects.filter(issue=issue).update(token=None)
        return Response(status=204)


class SharedIssueEndpoint(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, token):
        sharing = get_object_or_404(
            IssuePublicShare.objects.filter(
                issue_id__in=Issue.issue_objects.values("id"),
                issue__project__deleted_at__isnull=True,
                issue__workspace__deleted_at__isnull=True,
            ).select_related("issue"),
            token=token,
        )
        issue = sharing.issue
        response = Response(
            {
                "name": issue.name,
                "description": issue.description_stripped or "",
                "priority": issue.priority,
                "start_date": issue.start_date,
                "target_date": issue.target_date,
                "completed_at": issue.completed_at,
            }
        )
        response["Cache-Control"] = "no-store"
        response["X-Robots-Tag"] = "noindex, nofollow"
        response["Referrer-Policy"] = "no-referrer"
        return response
