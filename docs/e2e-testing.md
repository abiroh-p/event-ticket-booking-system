# End-to-End Testing

## Overview

Evently uses Playwright to verify real browser interactions
against the React frontend, Django REST API and PostgreSQL.

Business API responses are not mocked.

## Test environment

- Chromium browser.
- Headless execution.
- Single worker.
- No automatic retries.
- Browser timezone: Asia/Kolkata.
- Browser locale: en-IN.
- Frontend: 127.0.0.1:5174.
- Backend: 127.0.0.1:8001.
- PostgreSQL: 127.0.0.1:5433.
- Database: evently_e2e.

## Database isolation

The end-to-end suite uses a dedicated Docker Compose project
and an isolated PostgreSQL instance.

The backend startup and fixture scripts verify the resolved
database configuration and actual PostgreSQL database identity
before executing migrations or destructive fixture operations.

The ordinary development database is not intentionally accessed.

The isolated database is reset before each suite invocation.
Concurrent invocations against the same test database are
not supported.

## Execution

Prerequisites:

- Docker with Compose.
- Python and uv.
- Node.js and npm.
- Installed backend and frontend dependencies.

From frontend/:

    npx playwright install --with-deps chromium
    npm run test:e2e

Playwright manages frontend and backend server startup.

To execute a specific test file:

    npm run test:e2e -- e2e/bookings.spec.ts

To inspect the local HTML report:

    npm run test:e2e:report

## Test coverage

| Suite | Tests |
| --- | ---: |
| Application smoke tests | 8 |
| Authentication and authorization | 7 |
| Event discovery | 5 |
| Booking and cancellation | 3 |
| Administrator workflows | 3 |
| API authorization | 2 |
| Accessibility and keyboard interaction | 11 |
| Responsive layouts | 8 |
| Total | 47 |

## Business workflow verification

The browser tests verify:

- Registration, authentication and session restoration.
- Real JWT refresh.
- Customer and administrator authorization.
- Event discovery, search and category filtering.
- Ticket booking and exact price calculations.
- Booking ownership across independent browser sessions.
- Cancellation and restoration of available inventory.
- Administrator event creation, editing and deletion.
- Seat inventory additions.
- Duplicate event code rejection.
- Deletion conflicts for events with booking history.
- Cross-role visibility of event changes.

## Failure diagnostics

Playwright generates screenshots and traces on failures.

Raw failure artifacts and authentication state are excluded
from version control because they may contain authentication
tokens or request data.

## Limitations

- Chromium is the only browser engine verified.
- E2E tests use the Vite development server.
- Authentication throttling is relaxed in the isolated test
  environment; rate limiting is covered by backend tests.
- Tests do not establish complete security or accessibility
  compliance.
- Production deployment requires separate smoke verification.

## Cleanup

From the repository root:

    docker compose -p evently-e2e -f compose.e2e.yaml down

This removes the isolated test environment without targeting
the development Compose project.

## Evidence

Release verification records are stored in reports/e2e/.
