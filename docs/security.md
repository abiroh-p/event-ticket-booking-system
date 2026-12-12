# Security and Business Integrity

## Overview

The Event Ticket Booking System implements security controls
across authentication, authorization, application services,
database constraints and deployment configuration.

Security decisions prioritize correctness, simplicity and
preservation of booking and inventory invariants.

## Authentication

- Email-based authentication.
- Django password hashing and password validators.
- Case-insensitive email uniqueness enforced in PostgreSQL.
- JWT bearer authentication.
- Access token lifetime of 15 minutes.
- Refresh token lifetime of one day.
- Authentication required by default for REST API endpoints.
- Public registration, login and token refresh endpoints.

## Authorization

- Administrator-only event creation, modification and deletion.
- Administrator-only seat addition.
- Booking history restricted to the authenticated owner.
- Booking cancellation restricted to the authenticated owner.
- Django Admin access controlled by Django permissions.
- Event and booking administration is read-only, including
  for superusers using these model admin interfaces.

## Business Integrity

- Database-enforced uniqueness and check constraints.
- Strict integer validation for booking and seat addition.
- Transactional booking, cancellation and inventory updates.
- PostgreSQL row-level locking for concurrent inventory operations.
- Prevention of booking after an event has started.
- Prevention of booking more tickets than available seats.
- Historical booking price preservation.
- Prevention of duplicate cancellation and seat restoration.
- Protection against deletion of events with booking history.
- Transaction rollback when a booking operation fails.

## Authentication Rate Limiting

Authentication endpoints use independent DRF throttle scopes.

| Endpoint | Default limit |
| --- | --- |
| Login | 10 requests per minute |
| Registration | 5 requests per minute |
| Token refresh | 30 requests per minute |

Limits are configurable through environment variables.

Requests exceeding their allowance receive HTTP 429 with
a Retry-After header.

## Transport Security

When DJANGO_DEBUG is False:

- HTTP requests are redirected to HTTPS.
- Session cookies are secure-only.
- CSRF cookies are secure-only.

Additional settings include:

- HTTP-only session cookies.
- MIME type sniffing protection.
- DENY framing policy.
- Environment-driven CORS and CSRF trusted origins.
- Explicit allowed-host configuration.
- Configurable HSTS duration.
- Explicit opt-in for trusted reverse proxy headers.

## Secrets Management

Database credentials and the Django secret key are supplied
through environment variables.

The repository contains an environment template with placeholder
values rather than actual credentials.

Local environment files are excluded through .gitignore.

The local PostgreSQL Docker port is bound to 127.0.0.1.

## Deployment Security Checklist

Before exposing the application publicly:

- [ ] Generate a strong production Django secret key.
- [ ] Disable Django DEBUG mode.
- [ ] Configure exact production allowed hosts.
- [ ] Configure exact frontend CORS origins.
- [ ] Configure CSRF trusted origins where required.
- [ ] Verify public HTTPS and HTTP-to-HTTPS redirects.
- [ ] Verify reverse proxy header sanitization.
- [ ] Configure the correct trusted proxy count.
- [ ] Verify secure session and CSRF cookie behavior.
- [ ] Enable HSTS after verifying HTTPS.
- [ ] Configure PostgreSQL TLS and certificate verification.
- [ ] Configure production static-file serving.
- [ ] Verify authentication throttling behind the proxy.
- [ ] Run deployment security checks.

## Known Limitations

### Authentication throttling

DRF throttling is an application-level safeguard, not a
comprehensive brute-force or denial-of-service defense.

The current local-memory cache is process-local. A shared
cache and additional infrastructure-level controls are needed
for consistent multi-worker rate limiting.

Concurrent requests may exceed DRF's approximate limits.

Django Admin login is not covered by the REST API throttle
scopes.

### JWT lifecycle

Refresh-token rotation and token revocation have not been
implemented.

Client-side token handling must be evaluated during frontend
implementation.

### Reverse proxy trust

Forwarded HTTPS headers are not trusted by default.

Proxy trust and client IP identification must be verified
against the actual deployment architecture before enabling
forwarded-header-based behavior.

### HSTS configuration

HSTS is disabled by default and can be enabled after HTTPS
has been verified.

Subdomain enforcement and browser preload remain disabled.

Django deployment warnings W005 and W021 are intentionally
retained when HSTS is enabled because the final domain and
preload policies have not been established.

### Database transport security

The local Docker database uses an unencrypted loopback
connection.

Production database TLS and server identity verification
must be configured for the selected database provider.

### Privileged database access

Read-only Django Admin restrictions do not prevent privileged
shell access or direct SQL operations.

Business operations should use the application's supported
transactional service interfaces.

## Verification

Security and business integrity behavior is covered by automated
unit, API, database, transaction rollback and concurrency tests.

The backend regression suite passed 401 tests at the completion
of authentication throttling.

Passing automated tests and Django deployment checks does not
constitute a comprehensive security audit or penetration test.
