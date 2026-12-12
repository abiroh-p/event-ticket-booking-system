from django.db import IntegrityError

UNIQUE_VIOLATION_SQLSTATE = "23505"

EMAIL_UNIQUE_CONSTRAINTS = frozenset(
    {
        "accounts_user_email_key",
        "accounts_user_email_ci_unique",
    }
)


def is_duplicate_email_error(error: IntegrityError) -> bool:
    database_error = error.__cause__

    diagnostics = getattr(
        database_error,
        "diag",
        None,
    )

    return (
        getattr(database_error, "sqlstate", None) == UNIQUE_VIOLATION_SQLSTATE
        and getattr(diagnostics, "constraint_name", None) in EMAIL_UNIQUE_CONSTRAINTS
    )
