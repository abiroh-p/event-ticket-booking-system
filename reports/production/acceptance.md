# Production Acceptance Testing

## Environment

- Application: Evently
- Date: 2026-12-13
- Frontend: Azure Static Web Apps (Free)
- Backend: Azure App Service (Linux F1)
- Database: Azure Database for PostgreSQL 17
- Authentication: JWT
- Testing method: Manual browser-based acceptance testing

## Live URLs

- Frontend: https://yellow-bay-04f8bb400.3.azurestaticapps.net
- Backend: https://evently-api-3b26bf.azurewebsites.net
- API documentation: https://evently-api-3b26bf.azurewebsites.net/api/docs/

## Acceptance Results

| ID | Scenario | Result |
|---|---|---|
| PA-01 | Customer registration | PASS |
| PA-02 | Customer authentication | PASS |
| PA-03 | Event browsing, search and filtering | PASS |
| PA-04 | Ticket booking and price calculation | PASS |
| PA-05 | Seat inventory reduction | PASS |
| PA-06 | Personal booking history | PASS |
| PA-07 | Booking cancellation | PASS |
| PA-08 | Seat inventory restoration | PASS |
| PA-09 | Sold-out event restrictions | PASS |
| PA-10 | Administrator event creation | PASS |
| PA-11 | Administrator event editing | PASS |
| PA-12 | Administrator seat addition | PASS |
| PA-13 | Administrator event deletion | PASS |
| PA-14 | Customer access restrictions | PASS |

## Business Rule Verification

### Booking lifecycle

- Event: Technology Summit
- Initial availability: 120 seats
- Tickets booked: 2
- Unit price: INR 499
- Total price: INR 998
- Availability after booking: 118 seats
- Availability after cancellation: 120 seats
- Final booking status: Cancelled

### Administrator lifecycle

- Temporary event code: PROD-TEST-001
- Initial availability: 50 seats
- Initial ticket price: INR 250
- Updated ticket price: INR 350
- Additional seats: 25
- Final availability before deletion: 75 seats
- Temporary event deleted successfully
- Original demonstration catalogue retained: 8 events

## Infrastructure Verification

| Check | Result |
|---|---|
| Public HTTPS frontend | PASS |
| Public HTTPS backend | PASS |
| JWT authentication | PASS |
| PostgreSQL connectivity from App Service | PASS |
| Database persistence after backend restart | PASS |
| Production CORS preflight | PASS |
| SPA direct-route availability | PASS |
| Automated backend CI | PASS |
| Automated frontend CI | PASS |
| Azure OIDC authentication | PASS |
| Automated backend deployment | PASS |
| Automated frontend deployment | PASS |

## Summary

- Manual acceptance scenarios: 14
- Passed: 14
- Failed: 0

All scenarios were manually executed and confirmed by the developer
against the deployed application.

These results complement the automated backend, frontend and
Playwright test reports. They do not replace automated regression
testing or constitute an independent security audit.

## Known Operational Limitations

- Azure App Service F1 may experience cold-start delays.
- Database firewall rules authorize the currently reported possible
  App Service outbound IP addresses. These addresses may change.
- Future database schema migrations require a controlled manual step.
- Continuous deployment availability checks are not full business-flow
  regression tests.
- Production hosting availability depends on Azure service limits
  and continued subscription availability.
