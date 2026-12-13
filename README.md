# Evently — Event Ticket Booking System

[![Backend CI](https://github.com/abiroh-p/event-ticket-booking-system/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/abiroh-p/event-ticket-booking-system/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/abiroh-p/event-ticket-booking-system/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/abiroh-p/event-ticket-booking-system/actions/workflows/frontend-ci.yml)
[![Production Deployment](https://github.com/abiroh-p/event-ticket-booking-system/actions/workflows/deploy.yml/badge.svg)](https://github.com/abiroh-p/event-ticket-booking-system/actions/workflows/deploy.yml)

Evently is a full-stack event ticket booking application developed
for the Incubyte TDD Kata assessment.

The application allows customers to discover events, book tickets
and manage their reservations. Administrators can create and manage
events, update event information and increase ticket availability.

The project focuses on business-rule correctness, transactional
database operations, maintainability, automated testing and secure
deployment.

## Live Application

| Resource | Link |
|---|---|
| Website | [Launch Evently](https://yellow-bay-04f8bb400.3.azurestaticapps.net) |
| API documentation | [Swagger UI](https://evently-api-3b26bf.azurewebsites.net/api/docs/) |
| API reference | [ReDoc](https://evently-api-3b26bf.azurewebsites.net/api/redoc/) |
| OpenAPI specification | [API Schema](https://evently-api-3b26bf.azurewebsites.net/api/schema/) |

Customers can register directly on the deployed website.

The administrator account is not publicly shared for security reasons.
To evaluate administrator functionality locally, follow the superuser
creation instructions below.

The deployed application contains eight fictional demonstration events
covering multiple categories, price ranges and availability conditions.

The backend uses Azure App Service F1, so an initial request may
experience a cold-start delay.

## Features

### Customer

- Account registration and authentication.
- Browse upcoming events.
- Search events by name and venue.
- Filter by category, date range and price range.
- Book multiple tickets.
- View ticket availability and calculated booking prices.
- View personal booking history.
- Cancel eligible bookings.
- Automatic restoration of seats after cancellation.
- Booking restrictions for sold-out and past events.

### Administrator

- Administration dashboard.
- Create new events.
- Edit existing upcoming events.
- Delete eligible events.
- Add seats to existing events.
- View event availability and catalogue statistics.
- Role-based access control.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript |
| Styling | HTML5, CSS3, Tailwind CSS |
| Build tooling | Vite |
| Routing | React Router |
| Server state | TanStack Query |
| HTTP client | Axios |
| Backend | Python, Django, Django REST Framework |
| Database | PostgreSQL 17 |
| Authentication | JWT, Simple JWT |
| API documentation | drf-spectacular, OpenAPI |
| Backend testing | Pytest, pytest-django, pytest-cov |
| Frontend testing | Vitest, React Testing Library, MSW |
| End-to-end testing | Playwright |
| Accessibility testing | axe-core |
| Code quality | Ruff, ESLint, TypeScript |
| Dependency management | uv, npm |
| CI/CD | GitHub Actions |
| Cloud hosting | Microsoft Azure |

## Architecture

```mermaid
flowchart LR
    U[Customer or Administrator] --> F[React SPA]
    F -->|HTTPS REST API and JWT| B[Django REST Framework]
    B --> A[Authentication and Authorization]
    B --> E[Event Management]
    B --> K[Booking Management]
    A --> D[(PostgreSQL)]
    E --> D
    K --> D
```

The frontend communicates with a REST API and does not directly
access the database.

The backend is responsible for authorization, validation and
transactional business operations.

PostgreSQL provides persistent storage and transactional consistency.

### Booking lifecycle

```mermaid
flowchart TD
    A[Booking request] --> B[Authenticate user]
    B --> C[Validate ticket quantity]
    C --> D[Start database transaction]
    D --> E[Lock event row]
    E --> F{Event bookable and seats available?}
    F -->|No| G[Reject request]
    F -->|Yes| H[Create booking]
    H --> I[Decrease available seats]
    I --> J[Commit transaction]
    J --> K[Return booking confirmation]
```

Booking and cancellation operations use database transactions and
row-level locking to prevent concurrent requests from corrupting
ticket availability.

Booking records retain their original unit price and total price,
even if an administrator subsequently changes the event price.

## Business Rules

| Rule | Implementation |
|---|---|
| Unique event code | Database and application validation |
| Ticket quantity | Positive whole numbers only |
| Available inventory | Bookings cannot exceed available seats |
| Past events | Cannot be booked |
| Price calculation | Decimal-based monetary calculations |
| Booking ownership | Users can access and cancel their own bookings |
| Cancellation deadline | Cancellation allowed only before event start |
| Repeated cancellation | Rejected without restoring seats twice |
| Inventory consistency | Transactional updates and row-level locking |
| Administrator operations | Staff authorization required |
| Historical records | Booking history and original prices retained |
| Event deletion | Events with booking history cannot be deleted |

## Repository Structure

```text
event-ticket-booking-system/
├── .github/
│   └── workflows/          # CI/CD pipelines
├── backend/
│   ├── accounts/           # Authentication and users
│   ├── events/             # Event management
│   ├── bookings/           # Booking and cancellation
│   ├── common/             # Shared backend utilities
│   ├── config/             # Django configuration
│   ├── tests/              # Cross-cutting backend tests
│   ├── pyproject.toml
│   ├── uv.lock
│   └── manage.py
├── frontend/
│   ├── src/                # React application
│   ├── e2e/                # Playwright tests
│   ├── public/
│   ├── package.json
│   └── package-lock.json
├── docs/                   # Architecture and technical documentation
├── reports/                # Test and deployment evidence
├── prompts/                # AI conversation history
├── scripts/                # Supporting test scripts
├── compose.yaml            # Local PostgreSQL
├── compose.e2e.yaml        # Isolated E2E PostgreSQL
├── .env.example
└── README.md
```

## Local Setup

### Prerequisites

- Git
- Python 3.13
- uv
- Node.js 24
- npm 11
- Docker with Docker Compose

The verified development environment used Python 3.13.18,
uv 0.13.14, Node.js 24.24.0 and npm 11.21.3.

### 1. Clone the repository

```bash
git clone https://github.com/abiroh-p/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### 2. Configure environment variables

From the repository root:

```bash
cp .env.example .env
```

Edit `.env` and replace the placeholder Django secret key and
PostgreSQL password with suitable local values.

The remaining defaults can be used for local development.

The `.env` file must not be committed to Git.

### 3. Start PostgreSQL

From the repository root:

```bash
docker compose up -d --wait db
```

Verify the database service:

```bash
docker compose ps
```

PostgreSQL is exposed locally on port 5432.
A Docker named volume preserves database data across container
restarts.

### 4. Install backend dependencies

```bash
cd backend
uv sync --locked
```

### 5. Apply database migrations

```bash
uv run python manage.py migrate
```

### 6. Create a local administrator

```bash
uv run python manage.py createsuperuser --email admin@example.com
```

Follow the interactive prompts to configure the account.

Use a unique local password. Production credentials are not needed
to run the application locally.

### 7. Start the backend

```bash
uv run python manage.py runserver 127.0.0.1:8000
```

The API is available at:

- http://127.0.0.1:8000/api/docs/
- http://127.0.0.1:8000/api/redoc/
- http://127.0.0.1:8000/api/schema/

### 8. Install frontend dependencies

Open a separate terminal from the repository root:

```bash
cd frontend
cp .env.example .env
npm ci
```

The default frontend configuration uses the Vite development proxy
to communicate with the backend.

### 9. Start the frontend

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

Register a customer account or sign in with the administrator
created previously.

A fresh local database has no events. Use the administrator
interface to create events with future dates before testing
the customer booking workflow.

## API Endpoints

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| POST | /api/auth/refresh | Refresh token |
| GET | /api/auth/me | Authenticated |

### Events

| Method | Endpoint | Access |
|---|---|---|
| GET | /api/events | Authenticated |
| GET | /api/events/search | Authenticated |
| POST | /api/events | Administrator |
| PUT | /api/events/:id | Administrator |
| DELETE | /api/events/:id | Administrator |
| POST | /api/events/:id/add-seats | Administrator |

### Bookings

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/events/:id/book | Authenticated |
| GET | /api/bookings/me | Authenticated |
| POST | /api/bookings/:id/cancel | Booking owner |

Protected endpoints require:

```http
Authorization: Bearer <access_token>
```

### Booking request example

```json
{
  "tickets": 2
}
```

### Add seats request example

```json
{
  "seats": 50
}
```

The complete API contract is available in
[docs/api/openapi.yaml](docs/api/openapi.yaml).

## Testing

Testing is performed at multiple levels.

### Backend tests

Ensure the local PostgreSQL service is running.

From the backend directory:

```bash
uv run pytest
```

Run with branch coverage:

```bash
uv run pytest --cov --cov-branch --cov-report=term-missing
```

Run concurrency tests:

```bash
uv run pytest -m concurrency
```

Backend quality checks:

```bash
uv run ruff check .
uv run ruff format --check .
uv run python manage.py check
uv run python manage.py makemigrations --check --dry-run
uv lock --check
```

Never run the automated test suite against the production database.

### Frontend tests

From the frontend directory:

```bash
npm test
npm run test:coverage
npm run lint
npm run typecheck
npm run build
```

Frontend coverage thresholds:

| Metric | Minimum |
|---|---:|
| Statements | 95% |
| Branches | 90% |
| Functions | 95% |
| Lines | 95% |

### End-to-end tests

The Playwright suite uses a separate PostgreSQL database
and isolated application servers.

From the frontend directory:

```bash
npx playwright install --with-deps chromium
npm run test:e2e
```

See [E2E testing documentation](docs/e2e-testing.md)
for environment isolation and test execution details.

The suite covers authentication, customer workflows, administrator
workflows, API authorization, responsive layouts and accessibility.

### Recorded Test Results

| Test suite | Recorded result |
|---|---|
| Backend release regression | 449 tests passed |
| Backend production preparation regression | 453 tests passed |
| Backend configured source coverage | 100% |
| Backend concurrency suite | 30 tests passed |
| Frontend regression | 829 tests passed |
| Frontend statement coverage | 97.02% |
| Frontend branch coverage | 94.65% |
| Frontend function coverage | 96.98% |
| Frontend line coverage | 96.98% |
| Playwright end-to-end suite | 47 tests passed |
| Manual production acceptance | 14 scenarios passed |
| Backend GitHub Actions CI | Passed |
| Frontend GitHub Actions CI | Passed |
| Automated production deployment | Passed |

These results were recorded across different development and
deployment stages. They are not presented as one combined
test execution against a single commit.

The backend concurrency tests are included in the broader
backend suite and should not be counted as additional unique tests.

### Test Evidence

- [Backend test reports](reports/backend/)
- [Frontend test reports](reports/frontend/)
- [Playwright test reports](reports/e2e/)
- [Production acceptance report](reports/production/acceptance.md)
- [CI/CD execution records](reports/production/cicd-runs.json)

## Test-Driven Development

The project was developed incrementally, with particular emphasis
on test-driven development for backend business rules.

The development process included:

1. Define the expected behavior.
2. Introduce tests for that behavior.
3. Implement the required functionality.
4. Run regression tests.
5. Refactor while preserving behavior.
6. Record the work in Git.

Important test cases include invalid ticket quantities,
insufficient availability, duplicate event codes, unauthorized
operations, ownership restrictions, repeated cancellations and
concurrent booking operations.

Not every development increment follows a strictly separated
Red-Green-Refactor commit sequence. Some later frontend features
were delivered with their tests and implementation in a combined
commit.

These deviations are documented rather than retroactively
rewriting the development history.

See [Frontend development notes](docs/frontend-development-notes.md).

## Security

The application includes:

- JWT-based authentication.
- Password hashing using Django's authentication framework.
- Role-based administrator authorization.
- Booking ownership enforcement.
- Authentication rate limiting.
- Input validation.
- Transactional database updates.
- Explicit production allowed hosts and CORS configuration.
- HTTPS enforcement and security response headers.
- TLS certificate and hostname verification for production PostgreSQL.
- Restricted production database credentials.
- Resource-scoped Azure deployment permissions.
- Passwordless OIDC authentication for backend deployment.

Production secrets are stored outside source control.

See [Security documentation](docs/security.md) for details
and known limitations.

## Continuous Integration and Deployment

GitHub Actions runs independent backend and frontend quality
checks on pushes and pull requests targeting main.

```mermaid
flowchart TD
    A[GitHub push] --> B[Backend CI]
    A --> C[Frontend CI]
    B --> D{Both CI checks passed?}
    C --> D
    D -->|No| E[Block deployment]
    D -->|Yes| F[Package verified commit]
    F --> G[Azure OIDC authentication]
    G --> H[Deploy Django backend]
    H --> I[Verify backend availability]
    I --> J[Deploy React frontend]
    J --> K[Verify frontend availability]
```

The deployment workflow verifies that both CI pipelines have
succeeded for the same current main branch commit.

GitHub Actions dependencies are pinned to verified commit SHAs.

Production deployments use Azure App Service and Azure Static Web Apps.

See [Azure deployment documentation](docs/deployment.md).

## Application Screenshots

### Landing Page

![Evently landing page](docs/screenshots/01-homepage.png)

### Event Catalogue

![Event browsing and filtering](docs/screenshots/02-events.png)

### Ticket Booking

![Ticket booking workflow](docs/screenshots/03-bookings.png)

### My Bookings

![Customer booking history](docs/screenshots/04-my-bookings.png)

### Administrator Dashboard

![Administrator dashboard](docs/screenshots/05-admin-dashboard.png)

### Event Management

![Administrator event management](docs/screenshots/06-manage-events.png)

## My AI Usage

### AI tools used

I used ChatGPT as an AI-assisted development partner throughout
this assessment.

### How I used AI

AI assistance was used for:

- Breaking down the assessment requirements into development stages.
- Planning the backend and frontend architecture.
- Generating initial implementation code and test cases.
- Identifying business-rule edge cases.
- Designing transactional booking and cancellation operations.
- Reviewing API contracts and application security.
- Building React components and frontend tests.
- Developing Playwright integration and accessibility tests.
- Diagnosing test failures and improving implementation behavior.
- Preparing Azure infrastructure configuration.
- Troubleshooting PostgreSQL connectivity and CORS issues.
- Configuring GitHub Actions and OIDC authentication.
- Preparing technical documentation and test evidence.

### Development and verification

ChatGPT proposed implementation approaches, code, tests and
terminal commands. I executed the development steps in GitHub
Codespaces, reviewed outputs, reported errors and verified
the resulting application behavior.

Implementation changes were evaluated using automated tests,
linting, coverage checks, database verification and browser-based
testing.

The production application was deployed and manually tested
through its public frontend.

### Reflection

AI significantly accelerated development by helping me organize
the work, generate test cases and troubleshoot unfamiliar
infrastructure issues.

Its suggestions still required verification. For example,
deployment commands needed correction when Azure CLI behavior
differed from initial assumptions. PostgreSQL connectivity
required investigation of actual App Service outbound addresses,
and the GitHub Actions OIDC configuration required matching
the exact federated subject issued during deployment.

These experiences reinforced the importance of checking actual
runtime behavior instead of assuming generated instructions
are correct.

AI was also useful for identifying validation, concurrency and
authorization cases that might otherwise have been overlooked.

One trade-off was that some later development increments combined
implementation and tests rather than maintaining strictly separate
Red-Green-Refactor commits. This is disclosed in the development
notes.

### Transparency

AI-assisted commits include ChatGPT co-authorship trailers.

The AI conversation history is maintained in the
[prompts directory](prompts/) for assessment review.

The final submission will include the required conversation
records, subject only to permitted redaction of credentials,
personal information and local file paths.

## Known Limitations

- The administrator interface manages upcoming events through
  the existing event listing API.
- Events with booking history cannot be deleted, preserving
  historical booking records.
- JWT tokens are stored in browser session storage.
- Persistent request idempotency keys are not implemented.
- Authentication throttling uses a process-local cache.
- Production hosting uses resource-constrained demonstration tiers.
- Azure outbound IP addresses may change in the future.
- Future database migrations require a controlled manual step.
- Automated deployment does not include automated rollback.
- Deployment availability checks are not full production
  business-flow regression tests.
- Browser integration testing focuses on Chromium.

Further operational details are documented in the security,
frontend release and deployment documentation.

## Additional Documentation

| Document | Purpose |
|---|---|
| [Backend release](docs/backend-release.md) | Backend implementation and verification |
| [Frontend release](docs/frontend-release.md) | Frontend implementation and verification |
| [Frontend development notes](docs/frontend-development-notes.md) | Development process and TDD deviations |
| [E2E testing](docs/e2e-testing.md) | Integration testing and isolation |
| [Security](docs/security.md) | Security controls and limitations |
| [Azure deployment](docs/deployment.md) | Cloud infrastructure and CI/CD |
| [Production acceptance](reports/production/acceptance.md) | Manual live application verification |

## Author

Abishek Prasad

Developed as part of the Incubyte Event Ticket Booking System
assessment.

## License

See [LICENSE](LICENSE).
