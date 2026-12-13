# Azure Deployment

Evently is deployed as a full-stack cloud application on Microsoft Azure.

## Live Application

- Frontend: https://yellow-bay-04f8bb400.3.azurestaticapps.net
- Backend: https://evently-api-3b26bf.azurewebsites.net
- Swagger: https://evently-api-3b26bf.azurewebsites.net/api/docs/
- OpenAPI: https://evently-api-3b26bf.azurewebsites.net/api/schema/

Evaluators can register a customer account and use the application
directly without installing dependencies or creating an Azure account.

## Architecture

```mermaid
flowchart TD
    U[User Browser] -->|HTTPS| F[Azure Static Web Apps]
    F -->|HTTPS REST API and JWT| B[Azure App Service]
    B -->|TLS verified PostgreSQL| D[Azure PostgreSQL]
    G[GitHub Repository] --> CI[GitHub Actions CI]
    CI --> Q{Quality gates passed}
    Q -->|Yes| CD[Production Deployment]
    Q -->|No| X[Deployment blocked]
    CD -->|OIDC| B
    CD -->|Deployment token| F
```

## Infrastructure

| Component | Azure Service | Configuration |
|---|---|---|
| Frontend | Static Web Apps | Free tier |
| Backend | App Service | Linux F1 |
| Application server | Gunicorn | Single worker |
| Backend runtime | Python | 3.13 |
| Database | PostgreSQL Flexible Server | PostgreSQL 17 |
| Database compute | Burstable | Standard B1ms |
| Database storage | Managed storage | 32 GiB |
| Region | East Asia | Application and database |
| Resource group | evently-rg | Resource organization |

## Backend Configuration

The Django application runs with production settings:

- DEBUG disabled.
- HTTPS enforced.
- Explicit allowed hosts.
- Restricted CORS origin.
- JWT authentication.
- Role-based authorization.
- WhiteNoise static file delivery.
- Gunicorn application server.
- PostgreSQL TLS certificate and hostname verification.
- Restricted application database account.
- Database connection timeout.
- HSTS and additional HTTP security headers.

Production credentials are managed through Azure App Service
application settings and are not committed to source control.

The backend package is created from tracked repository files.
Development environments, local credentials and generated caches
are excluded from deployment.

## Frontend Configuration

The React application is compiled with Vite.

The production API endpoint is supplied at build time through
VITE_API_BASE_URL.

Azure Static Web Apps serves the generated dist directory.

The staticwebapp.config.json configuration provides SPA routing
fallback and browser security headers.

## Database Network Security

The PostgreSQL firewall authorizes the individually reported
possible outbound IP addresses of Azure App Service.

During initial deployment, an outbound address outside the
current outbound IP list caused database connectivity failures.

The issue was diagnosed using:

1. Production HTTP endpoint checks.
2. Application logs.
3. Azure SSH connectivity testing.
4. DNS resolution checks.
5. Outbound IP inspection.
6. Direct Django database connection verification.

The firewall was subsequently configured with all 31 reported
possible outbound IP addresses.

Temporary direct access from GitHub Codespaces was removed.

Successful authentication and retrieval of the eight demonstration
events were verified after restarting the backend.

A blanket rule allowing all Azure services was not enabled.

## Continuous Integration

GitHub Actions executes independent backend and frontend workflows
for pushes and pull requests targeting main.

### Backend quality gates

- Locked Python dependency installation.
- Isolated PostgreSQL service.
- Ruff linting and formatting.
- Django system checks.
- Migration consistency.
- Pytest regression suite.
- 100 percent configured coverage gate.
- OpenAPI schema validation.

### Frontend quality gates

- Locked npm dependency installation.
- ESLint.
- TypeScript compilation.
- Vitest regression tests.
- Coverage thresholds.
- Dependency security audit.
- Production build verification.

## Continuous Deployment

Production deployment requires successful backend and frontend
CI runs for the same current main branch commit.

The deployment workflow:

1. Verifies both CI results.
2. Checks out the verified commit.
3. Packages the backend.
4. Builds the production frontend.
5. Uploads deployment artifacts.
6. Authenticates to Azure.
7. Deploys the backend.
8. Checks backend availability.
9. Deploys the frontend.
10. Checks frontend availability.

Deployment jobs are serialized to prevent concurrent production
deployments.

## Deployment Authentication

Backend deployment uses GitHub Actions OpenID Connect with
an Azure user-assigned managed identity.

Federated authentication is restricted to this repository's
main branch using the GitHub-issued subject claim.

The identity has the Website Contributor role scoped to the
backend App Service.

Frontend deployment uses an Azure Static Web Apps deployment token.

GitHub repository secrets:

- AZURE_CLIENT_ID
- AZURE_TENANT_ID
- AZURE_SUBSCRIPTION_ID
- AZURE_STATIC_WEB_APPS_API_TOKEN

Secret values are not included in the repository.

## Operational Verification

Following deployment, verify:

- Public frontend availability.
- OpenAPI endpoint availability.
- Correct CORS response headers.
- Customer authentication.
- Administrator authentication.
- Event catalogue retrieval.
- Booking and cancellation.
- Administrator event management.

Manual production acceptance results are recorded in
reports/production/acceptance.md.

## Troubleshooting

### Backend HTTP 500 during authentication

Inspect App Service application logs and verify database
connectivity from the application container.

Check PostgreSQL firewall rules against the current possible
App Service outbound IP addresses.

Do not disable TLS verification to bypass connection failures.

### Browser CORS failures

Verify the configured frontend origin and inspect the public
OPTIONS response.

Allow application configuration changes to take effect before
retesting.

### GitHub Actions OIDC failure

Verify the configured federated credential against the exact
issuer, subject and audience presented by GitHub Actions.

### Frontend routing errors

Verify that staticwebapp.config.json is included in the deployed
frontend build.

## Known Limitations

- App Service F1 may experience cold starts and resource limits.
- App Service possible outbound IP addresses may change.
- PostgreSQL hosting may incur charges against Azure student credits.
- Future database migrations require a controlled manual step.
- Automated deployment checks verify availability, not the entire
  production business workflow.
- Deployment does not currently include automated rollback.
- Production infrastructure is a demonstration environment rather
  than a highly available commercial deployment.
- Hosting availability depends on Azure subscription status,
  quotas and available credits.

## Verification Evidence

- Backend reports: reports/backend/
- Frontend reports: reports/frontend/
- Playwright reports: reports/e2e/
- Production acceptance: reports/production/acceptance.md
- Security documentation: docs/security.md
- CI/CD workflows: .github/workflows/
