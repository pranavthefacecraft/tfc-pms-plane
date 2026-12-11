from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("db", "0143_workspace_is_personal")]

    operations = [
        migrations.AddField(
            model_name="personaltask",
            name="status",
            field=models.CharField(
                blank=True,
                choices=[
                    ("", "No Status"),
                    ("on_track", "On Track"),
                    ("needs_attention", "Needs Attention"),
                    ("at_risk", "At Risk"),
                    ("blocked", "Blocked"),
                    ("on_hold", "On Hold"),
                    ("completed", "Completed"),
                ],
                default="",
                max_length=20,
            ),
        ),
    ]
