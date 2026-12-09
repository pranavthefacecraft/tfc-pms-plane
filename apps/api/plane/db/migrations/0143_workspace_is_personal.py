from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("db", "0142_issue_public_sharing")]

    operations = [
        migrations.AddField(
            model_name="workspace",
            name="is_personal",
            field=models.BooleanField(default=False),
        ),
        migrations.AddConstraint(
            model_name="workspace",
            constraint=models.UniqueConstraint(
                fields=("owner",),
                condition=models.Q(is_personal=True, deleted_at__isnull=True),
                name="unique_personal_workspace_per_owner",
            ),
        ),
    ]
