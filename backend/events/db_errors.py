from django.db import IntegrityError

from events.models import EVENT_CODE_UNIQUE_CONSTRAINT

UNIQUE_VIOLATION_SQLSTATE = "23505"


def is_duplicate_event_code_error(error: IntegrityError) -> bool:
    database_error = error.__cause__

    diagnostics = getattr(
        database_error,
        "diag",
        None,
    )

    return (
        getattr(database_error, "sqlstate", None) == UNIQUE_VIOLATION_SQLSTATE
        and getattr(diagnostics, "constraint_name", None)
        == EVENT_CODE_UNIQUE_CONSTRAINT
    )
