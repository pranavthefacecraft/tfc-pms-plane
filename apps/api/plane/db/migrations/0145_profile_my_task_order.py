from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("db", "0144_personal_task_status")]

    operations = [
        migrations.AddField(
            model_name="profile",
            name="my_task_order",
            field=models.JSONField(default=list),
        ),
    ]
