# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Python imports
from datetime import date, timedelta

# Django imports
from django.contrib.postgres.aggregates import ArrayAgg
from django.core.exceptions import ValidationError
from django.db.models import Case, CharField, Count, F, IntegerField, OuterRef, Q, Subquery, Value, When
from django.db.models.functions import Coalesce
from django.utils import timezone

# Third party imports
from rest_framework import status
from rest_framework.response import Response

# Module imports
from plane.app.permissions import ROLE, allow_permission
from plane.db.models import FileAsset, Issue, IssueComment, IssueLink, ProjectMember, State
from plane.app.views.project.task_status import task_status_names

from ..base import BaseAPIView

MY_TASK_TABS = ("upcoming", "overdue", "completed")
OPEN_EXCLUDED_GROUPS = ("completed", "cancelled")
DEFAULT_LIMIT = 10
MAX_LIMIT = 100
FILES_LIMIT = 300


def collect_task_files(slug, issues):
    """Attachments and links on the given work items, newest first."""
    issue_fields = {
        "issue_name": F("issue__name"),
        "sequence_id": F("issue__sequence_id"),
        "project_identifier": F("project__identifier"),
        "state_group": F("issue__state__group"),
        "created_by_name": F("created_by__display_name"),
    }
    attachments = (
        FileAsset.objects.filter(
            issue_id__in=issues.values("id"),
            entity_type=FileAsset.EntityTypeContext.ISSUE_ATTACHMENT,
            is_uploaded=True,
            is_deleted=False,
        )
        .order_by("-created_at")
        .values(
            "id", "attributes", "size", "created_at", "updated_at", "issue_id", "project_id", **issue_fields
        )[:FILES_LIMIT]
    )
    links = (
        IssueLink.objects.filter(issue_id__in=issues.values("id"))
        .order_by("-created_at")
        .values(
            "id", "title", "url", "created_at", "updated_at", "issue_id", "project_id", **issue_fields
        )[:FILES_LIMIT]
    )
    files = [
        {
            **{key: value for key, value in item.items() if key != "attributes"},
            "kind": "attachment",
            "name": (item["attributes"] or {}).get("name") or "Attachment",
            "mime_type": (item["attributes"] or {}).get("type") or "",
            "url": f"/api/assets/v2/workspaces/{slug}/projects/{item['project_id']}/issues/"
            f"{item['issue_id']}/attachments/{item['id']}/",
        }
        for item in attachments
    ] + [
        {
            **{key: value for key, value in item.items() if key != "title"},
            "kind": "link",
            "name": item["title"] or item["url"],
            "mime_type": "",
            "size": 0,
        }
        for item in links
    ]
    files.sort(key=lambda item: item["created_at"], reverse=True)
    return files[:FILES_LIMIT]


class WorkspaceMyTasksEndpoint(BaseAPIView):
    """Work items assigned to the current user, split into Asana-style tabs."""

    def _parse_today(self, value):
        if not value:
            return timezone.localdate()
        try:
            return date.fromisoformat(value)
        except ValueError:
            return None

    def _parse_limit(self, value):
        try:
            limit = int(value) if value else DEFAULT_LIMIT
        except ValueError:
            return None
        return max(1, min(limit, MAX_LIMIT))

    def _files(self, slug, issues):
        return collect_task_files(slug, issues)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST], level="WORKSPACE")
    def get(self, request, slug):
        tab = request.GET.get("tab", "upcoming")
        if tab not in MY_TASK_TABS:
            return Response(
                {"error": f"Invalid tab. Expected one of: {', '.join(MY_TASK_TABS)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # The client sends its local date so "overdue" matches the user's timezone.
        today = self._parse_today(request.GET.get("today"))
        if today is None:
            return Response({"error": "Invalid today date. Expected YYYY-MM-DD"}, status=status.HTTP_400_BAD_REQUEST)

        limit = self._parse_limit(request.GET.get("limit"))
        if limit is None:
            return Response({"error": "Invalid limit"}, status=status.HTTP_400_BAD_REQUEST)

        assigned_issue_ids = Issue.issue_objects.filter(
            workspace__slug=slug,
            issue_assignee__assignee=request.user,
            issue_assignee__deleted_at__isnull=True,
            project__project_projectmember__member=request.user,
            project__project_projectmember__is_active=True,
            project__project_projectmember__deleted_at__isnull=True,
        ).values("id")
        base_queryset = Issue.issue_objects.filter(id__in=assigned_issue_ids)
        list_view = request.GET.get("view") == "list"
        offset = 0
        if list_view:
            try:
                offset = int(request.GET.get("offset", 0))
                if offset < 0:
                    raise ValueError
            except ValueError:
                return Response({"error": "Invalid offset"}, status=status.HTTP_400_BAD_REQUEST)

        if request.GET.get("view") == "files":
            return Response({"results": self._files(slug, base_queryset)}, status=status.HTTP_200_OK)

        if request.GET.get("view") == "subtasks":
            parent_id = request.GET.get("parent")
            try:
                parent = base_queryset.filter(id=parent_id).select_related("project").first()
            except (ValueError, TypeError, ValidationError):
                parent = None
            if parent is None:
                return Response({"error": "Task not found"}, status=status.HTTP_404_NOT_FOUND)
            children = Issue.issue_objects.filter(parent=parent, project_id=parent.project_id, workspace__slug=slug)
            if not parent.project.guest_view_all_features and ProjectMember.objects.filter(
                project_id=parent.project_id, member=request.user, role=ROLE.GUEST.value, is_active=True
            ).exists():
                children = children.filter(created_by=request.user)
            return Response(
                {
                    "results": list(
                        children.order_by("sort_order", "id").values(
                            "id", "name", "priority", state_group=F("state__group")
                        )
                    )
                }
            )

        if request.GET.get("view") in ("schedule", "activity"):
            is_activity = request.GET.get("view") == "activity"
            start = today if is_activity else self._parse_today(request.GET.get("start"))
            end = today if is_activity else self._parse_today(request.GET.get("end"))
            if (
                (is_activity and not request.GET.get("today"))
                or (not is_activity and (not request.GET.get("start") or not request.GET.get("end")))
                or start is None
                or end is None
                or end < start
                or (end - start).days > 62
                or start == date.min
                or end == date.max
            ):
                return Response(
                    {
                        "error": (
                            "Expected a valid today date (YYYY-MM-DD)."
                            if is_activity
                            else "Expected a valid start/end date range of at most 63 days (YYYY-MM-DD)."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            # Include adjacent completion dates; the client applies the user's timezone.
            scheduled = (
                Q(start_date__lte=end, target_date__gte=start)
                | Q(start_date__range=(start, end), target_date__isnull=True)
                | Q(target_date__range=(start, end))
                | Q(completed_at__date__range=(start - timedelta(days=1), end + timedelta(days=1)))
            )
            if is_activity:
                created_or_assigned_ids = Issue.issue_objects.filter(
                    Q(created_by=request.user) | Q(id__in=assigned_issue_ids),
                    workspace__slug=slug,
                    project__project_projectmember__member=request.user,
                    project__project_projectmember__is_active=True,
                    project__project_projectmember__deleted_at__isnull=True,
                ).values("id")
                base_queryset = Issue.issue_objects.filter(id__in=created_or_assigned_ids)
                scheduled |= (Q(target_date__lt=today) & ~Q(state__group="completed")) | Q(
                    start_date__isnull=True,
                    target_date__isnull=True,
                    created_at__date__range=(today - timedelta(days=1), today + timedelta(days=1)),
                )
            results = list(
                base_queryset.exclude(state__group="cancelled")
                # Sub-tasks are soft-deleted asynchronously after their parent; hide them immediately.
                .exclude(parent__deleted_at__isnull=False)
                .filter(scheduled)
                .annotate(
                    assignee_ids=ArrayAgg(
                        "issue_assignee__assignee_id",
                        distinct=True,
                        filter=Q(issue_assignee__deleted_at__isnull=True, issue_assignee__assignee_id__isnull=False),
                        default=Value([]),
                    )
                )
                .order_by("target_date", "name", "id")
                .values(
                    "id",
                    "name",
                    "project_id",
                    "sequence_id",
                    "start_date",
                    "target_date",
                    "completed_at",
                    "created_at",
                    "assignee_ids",
                    "created_by",
                    project_identifier=F("project__identifier"),
                    project_name=F("project__name"),
                    state_group=F("state__group"),
                )
            )
            return Response({"results": results}, status=status.HTTP_200_OK)

        open_queryset = base_queryset.exclude(state__group__in=OPEN_EXCLUDED_GROUPS)
        overdue_filter = Q(target_date__lt=today)
        tab_querysets = {
            "upcoming": open_queryset.exclude(overdue_filter),
            "overdue": open_queryset.filter(overdue_filter),
            "completed": base_queryset.filter(state__group="completed"),
        }
        counts = {key: queryset.count() for key, queryset in tab_querysets.items()}

        ordering = (
            ("-created_at", "id")
            if list_view
            else {
                "upcoming": (F("target_date").asc(nulls_last=True), "-created_at"),
                "overdue": (F("target_date").asc(), "-created_at"),
                "completed": (F("completed_at").desc(nulls_last=True), "-updated_at"),
            }[tab]
        )

        selected_queryset = base_queryset if list_view else tab_querysets[tab]
        results_queryset = selected_queryset.annotate(
            project_identifier=F("project__identifier"),
            state_group=F("state__group"),
            state_name=F("state__name"),
            state_color=F("state__color"),
            completed_state_id=Subquery(
                State.objects.filter(project_id=OuterRef("project_id"), group="completed")
                .order_by("sequence")
                .values("id")[:1]
            ),
            default_state_id=Subquery(
                State.objects.filter(project_id=OuterRef("project_id"), default=True).values("id")[:1]
            ),
        ).order_by(*ordering)
        fields = [
            "id",
            "name",
            "sequence_id",
            "project_id",
            "project_identifier",
            "priority",
            "target_date",
            "completed_at",
            "state_id",
            "state_group",
            "state_name",
            "state_color",
            "completed_state_id",
            "default_state_id",
        ]
        if list_view:
            comments = (
                IssueComment.objects.filter(issue_id=OuterRef("id"), deleted_at__isnull=True)
                .order_by().values("issue_id").annotate(total=Count("id")).values("total")
            )
            attachments = (
                FileAsset.objects.filter(
                    issue_id=OuterRef("id"), entity_type=FileAsset.EntityTypeContext.ISSUE_ATTACHMENT,
                    is_uploaded=True, is_deleted=False,
                )
                .order_by().values("issue_id").annotate(total=Count("id")).values("total")
            )
            children = Issue.issue_objects.filter(parent_id=OuterRef("id"), project_id=OuterRef("project_id"))
            child_counts = children.order_by().values("parent_id").annotate(total=Count("id")).values("total")
            guest_child_counts = (
                children.filter(created_by=request.user)
                .order_by().values("parent_id").annotate(total=Count("id")).values("total")
            )
            results_queryset = results_queryset.annotate(
                project_name=F("project__name"),
                section_name=Case(
                    When(section__deleted_at__isnull=True, then=F("section__name")),
                    default=Value(None),
                    output_field=CharField(),
                ),
                assignee_ids=ArrayAgg(
                    "issue_assignee__assignee_id",
                    distinct=True,
                    filter=Q(issue_assignee__deleted_at__isnull=True),
                ),
                project_role=Subquery(
                    ProjectMember.objects.filter(
                        project_id=OuterRef("project_id"),
                        member=request.user,
                        is_active=True,
                    ).values("role")[:1]
                ),
                comment_count=Coalesce(Subquery(comments, output_field=IntegerField()), Value(0)),
                attachment_count=Coalesce(Subquery(attachments, output_field=IntegerField()), Value(0)),
                subtask_count=Case(
                    When(
                        project_role=ROLE.GUEST.value,
                        project__guest_view_all_features=False,
                        then=Coalesce(Subquery(guest_child_counts, output_field=IntegerField()), Value(0)),
                    ),
                    default=Coalesce(Subquery(child_counts, output_field=IntegerField()), Value(0)),
                    output_field=IntegerField(),
                ),
            )
            fields += [
                "project_name", "assignee_ids", "section_id", "section_name", "start_date", "created_at",
                "updated_at", "project_role", "comment_count", "attachment_count", "subtask_count",
            ]
        results = list(results_queryset.values(*fields)[offset : offset + limit])
        if list_view:
            status_by_issue = task_status_names(results)
            for task in results:
                task["status_name"] = status_by_issue.get(task["id"])
            return Response({"count": selected_queryset.count(), "results": results}, status=status.HTTP_200_OK)

        return Response({"tab": tab, "counts": counts, "results": results}, status=status.HTTP_200_OK)
