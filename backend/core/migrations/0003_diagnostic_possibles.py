from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0002_droits"),
    ]

    operations = [
        migrations.AddField(
            model_name="diagnostic",
            name="possibles",
            field=models.JSONField(default=list),
        ),
    ]
