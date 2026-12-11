from plane.db.models import IssueCustomFieldValue, ProjectCustomField


def task_status_names(tasks):
    if not tasks:
        return {}
    fields = {}
    for field in ProjectCustomField.objects.filter(
        project_id__in={task["project_id"] for task in tasks},
        name__iexact="Status",
        field_type="single_select",
    ).order_by("id"):
        fields.setdefault(field.project_id, field)
    options = {
        field.id: {option["id"]: option["name"] for option in field.options}
        for field in fields.values()
    }
    return {
        issue_id: options[field_id].get(value)
        for issue_id, field_id, value in IssueCustomFieldValue.objects.filter(
            field_id__in=options, issue_id__in=[task["id"] for task in tasks]
        ).values_list("issue_id", "field_id", "value")
        if isinstance(value, str)
    }
