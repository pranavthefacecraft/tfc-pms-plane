# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

from rest_framework import serializers

from plane.db.models import Team, WorkspaceMember


class TeamWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    description = serializers.CharField(required=False, allow_blank=True)
    logo_props = serializers.JSONField(required=False)
    member_ids = serializers.ListField(child=serializers.UUIDField(), required=False)

    def validate_member_ids(self, member_ids):
        if len(member_ids) != len(set(member_ids)):
            raise serializers.ValidationError("Duplicate members are not allowed.")
        active = WorkspaceMember.objects.filter(
            workspace=self.context["workspace"],
            member_id__in=member_ids,
            is_active=True,
        ).count()
        if active != len(member_ids):
            raise serializers.ValidationError("Every member must be an active member of this workspace.")
        return member_ids

    def validate_name(self, name):
        teams = Team.objects.filter(workspace=self.context["workspace"], name=name)
        if self.instance:
            teams = teams.exclude(pk=self.instance.pk)
        if teams.exists():
            raise serializers.ValidationError("A team with this name already exists in this workspace.")
        return name


class TeamReadSerializer(serializers.ModelSerializer):
    member_ids = serializers.SerializerMethodField()

    class Meta:
        model = Team
        fields = ("id", "name", "description", "logo_props", "member_ids")

    def get_member_ids(self, obj):
        return [membership.member_id for membership in obj.visible_memberships]
