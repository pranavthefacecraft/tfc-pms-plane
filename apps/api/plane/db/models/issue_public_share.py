from django.db import models

from .base import BaseModel


class IssuePublicShare(BaseModel):
    issue = models.OneToOneField("db.Issue", on_delete=models.CASCADE, related_name="public_share")
    token = models.UUIDField(null=True, blank=True, unique=True, editable=False)

    class Meta:
        db_table = "issue_public_shares"
