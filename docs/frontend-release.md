# Evently Frontend Release

## Overview

The frontend implements the complete customer and administrator
workflows for the Event Ticket Booking System.

## Implemented functionality

### Customer portal

- Account registration and authentication.
- JWT session restoration and refresh.
- Upcoming event catalogue.
- Event search and filtering.
- Ticket booking with inventory validation.
- Personal booking history.
- Booking cancellation.

### Administrator portal

- Upcoming event and inventory dashboard.
- Event creation.
- Event editing.
- Event deletion.
- Dedicated seat inventory management.
- Administrator route protection.

## Architecture

- React and TypeScript.
- Vite development and production build tooling.
- Tailwind CSS design system.
- React Router for navigation.
- TanStack Query for server-state management.
- Axios for authenticated HTTP communication.
- Vitest and React Testing Library for automated verification.

## Quality gates

| Metric | Minimum |
| --- | ---: |
| Statement coverage | 95% |
| Branch coverage | 90% |
| Function coverage | 95% |
| Line coverage | 95% |

Release verification evidence is preserved in reports/frontend/.

## Verified baseline

- Test files: 50.
- Passing tests: 829.
- Statement coverage: 97.02%.
- Branch coverage: 94.65%.
- Function coverage: 96.98%.
- Line coverage: 96.98%.
- Reported npm dependency vulnerabilities: 0.

The machine-readable release reports are authoritative if a
subsequent verification run changes these values.

## Security and reliability

- Backend authorization remains authoritative.
- Authentication tokens are stored in sessionStorage.
- Concurrent token refresh requests are deduplicated.
- Unauthorized requests receive at most one authentication retry.
- Logout clears session tokens and cached server state.
- Business mutations disable automatic retries.
- Submission guards prevent repeated pending operations.
- Ambiguous mutation outcomes require reconciliation before retrying.
- Administrator mutations invalidate relevant query caches.

## Known limitations

- Administrator event management currently lists upcoming events only.
- Dashboard statistics do not include historical revenue or global
  booking analytics.
- Session storage does not protect JWTs against successful XSS.
- Token refresh failure clears the local authentication session.
- Logout does not revoke already-issued JWTs on the server.
- Server-side mutation idempotency keys are not implemented.
- Cache invalidation does not provide real-time cross-client updates.
- Displayed event times use the browser's local timezone.
- Ticket prices are displayed using an INR currency convention.
- Production API routing requires explicit deployment configuration.
- Real-browser accessibility and end-to-end verification are tracked
  separately from the unit and integration test suite.
- A zero-vulnerability npm audit is not a comprehensive security audit.

## Coverage scope

Coverage is measured using Vitest with the V8 coverage provider.

Test files, test infrastructure, application bootstrap and TypeScript
declaration files are excluded according to vite.config.ts.

Coverage does not establish complete behavioral correctness.

## Development methodology

The project uses automated regression testing and incremental
implementation. Some later frontend changes combine implementation
and tests within a single commit rather than recording separate
RED and GREEN commits.

These deviations are intentionally documented rather than rewriting
development history to simulate strict TDD compliance.

AI assistance is acknowledged in relevant commit messages and
the project's AI usage documentation.
