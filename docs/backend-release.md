# Backend Release Checkpoint

## Release Information

- Version: v0.1.0-backend
- Verification date: 2026-12-12
- Tested source revision:
  d0fa7a65d721b97e882d178780c85b2de12d2349
- Status: Backend implementation and verification complete

## Technology Stack

| Component | Version |
| --- | --- |
| Python | 3.13.18 |
| Django | 5.2.20 |
| Django REST Framework | 3.18.3 |
| PostgreSQL | 17.12 |
| SimpleJWT | 5.5.1 |
| drf-spectacular | 0.30.0 |
| psycopg | 3.3.10 |
| pytest | 9.2.0 |
| coverage | 7.18.0 |
| Ruff | 0.17.7 |
| uv | 0.13.14 |

## Implemented Functionality

- Email-based user registration and authentication.
- JWT access and refresh token endpoints.
- Authenticated user profile retrieval.
- Administrator-controlled event management.
- Upcoming event listing and filtered searching.
- Transactional ticket booking.
- Transactional seat addition.
- Personal booking history.
- Owner-controlled booking cancellation.
- Historical ticket price preservation.
- Concurrent inventory protection.
- Database integrity constraints.
- Read-only event and booking administration.
- Authentication endpoint throttling.
- Environment-specific transport security.
- OpenAPI schema, Swagger UI and ReDoc documentation.

## Verification Results

| Metric | Result |
| --- | --- |
| Total automated tests | 449 |
| Passed | 449 |
| Failed | 0 |
| Errors | 0 |
| Skipped | 0 |
| Regression execution time | 96.54 seconds |
| Statement coverage | 609/609 (100%) |
| Branch coverage | 42/42 (100%) |
| Combined coverage | 100% |
| Independent concurrency tests | 30 passed |
| Concurrency execution time | 19.06 seconds |
| OpenAPI contract tests | 48 passed |
| Business API operations | 13 |
| Ruff lint | Passed |
| Ruff formatting | 90 files verified |
| Django system checks | Passed |
| Migration consistency | Passed |
| Dependency lock consistency | Passed |

The independent concurrency and OpenAPI test counts are
subsets of the 449-test regression suite.

Coverage applies to the configured application source
scope. It excludes migrations, tests, ASGI and WSGI
entry points.

## Concurrency and Transactional Integrity

Inventory-changing operations use PostgreSQL transactions
and row-level locking.

The test suite verifies:

- Concurrent booking contention.
- Prevention of overselling.
- Concurrent cancellation protection.
- Prevention of duplicate seat restoration.
- Concurrent seat addition.
- Cross-operation inventory consistency.
- Transaction rollback.
- Revalidation after waiting for database locks.
- Protection of historical booking records.

Tests execute against PostgreSQL rather than substituting
SQLite for transactional and concurrency verification.

## API Documentation

The backend exposes:

- /api/schema/
- /api/docs/
- /api/redoc/

The exported OpenAPI specification is available at:

[OpenAPI specification](api/openapi.yaml)

## Verification Evidence

Reports are preserved under reports/backend/:

- pytest.txt
- junit.xml
- coverage.txt
- coverage.json
- concurrency.txt
- quality-checks.txt
- deployment-check.txt
- environment.txt

The environment report records the tested source revision,
dependency versions, database version and dependency
file checksums.

## Reproduce Verification

From the backend directory, with the configured local
PostgreSQL database running:

    uv sync --locked
    uv run python manage.py migrate
    uv run pytest --cov --cov-branch --cov-report=term-missing
    uv run pytest -m concurrency -v
    uv run ruff check .
    uv run ruff format --check .
    uv run python manage.py check
    uv run python manage.py makemigrations --check --dry-run
    uv run python manage.py spectacular --validate --fail-on-warn

## Security Considerations

Two Django deployment recommendations remain intentionally
unresolved:

- security.W005: HSTS subdomain enforcement.
- security.W021: HSTS browser preload.

These policies are deferred until production domain
configuration has been verified.

See [Security documentation](security.md) for the complete
security configuration and known limitations.

## Limitations

Full measured statement and branch coverage does not
establish the absence of software defects.

Concurrency tests exercise specific interleavings and
contention scenarios, not every possible execution order.

Authentication throttling currently uses process-local
cache storage.

Actual cloud deployment, production proxy verification,
frontend security and end-to-end browser integration
remain pending.

## Next Milestone

React frontend development using TypeScript and Tailwind CSS.
