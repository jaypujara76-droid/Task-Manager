# ADR-001: Frontend and Backend Hosting

**Status:** Accepted  
**Date:** 2026-12-21

## Context

The Task Manager application is structured as a pnpm monorepo containing:

- `apps/web` — Next.js frontend.
- `apps/api` — Express.js backend.
- `packages/shared` — Shared validation schemas and TypeScript types.

The application requires a deployment architecture that supports independent frontend and backend deployments, environment variable management, automated deployments, HTTPS, and PostgreSQL connectivity.

The hosting solution should also minimize infrastructure management and initial hosting costs.

## Decision

We decided to deploy the application using separate hosting platforms:

- **Vercel:** Next.js frontend.
- **Render:** Express.js backend.
- **Render PostgreSQL:** Production database.
- **Railway PostgreSQL:** Separate staging database.
- **GitHub Actions:** Continuous integration and database migration workflows.
- **UptimeRobot:** External availability monitoring.

The frontend communicates with the Express backend through Next.js API rewrites. The backend manages authentication, authorization, business logic, and database operations.

### Production Architecture

```text
User Browser
     |
     | HTTPS
     v
Vercel (Next.js Frontend)
     |
     | API Requests
     v
Render (Express Backend)
     |
     | Prisma ORM
     v
Render PostgreSQL
```

## Alternatives Considered

### 1. Host the entire application on a VPS

Advantages:

- Full control over infrastructure.
- Ability to run all services using Docker Compose.
- Flexible networking and deployment configuration.

Disadvantages:

- Requires manual server maintenance.
- Requires SSL, firewall, and operating system management.
- Requires additional monitoring and security configuration.

### 2. Host both frontend and backend on Render

Advantages:

- Centralized infrastructure management.
- Simplified service networking.
- Support for Docker-based deployments.

Disadvantages:

- Less specialized Next.js deployment integration than Vercel.
- Additional service resource management.
- Potential additional hosting costs.

### 3. Host frontend on Vercel and backend on Render

Advantages:

- Native Next.js deployment support on Vercel.
- Independent frontend and backend deployments.
- GitHub integration and automated deployments.
- Managed HTTPS.
- Reduced infrastructure maintenance.
- Low initial hosting costs.

Disadvantages:

- Multiple hosting platforms to manage.
- Environment variables must be configured separately.
- Network latency between frontend and backend services.
- Free-tier resource limitations and backend cold starts.

## Rationale

Vercel provides a deployment platform optimized for Next.js, while Render supports running the Express backend as a separate Node.js service.

Separating the frontend and backend allows each application to be deployed, maintained, and scaled independently.

This architecture is suitable for the current project size, development requirements, and hosting budget.

## Consequences

### Positive Consequences

- Independent frontend and backend deployments.
- Simplified infrastructure management.
- Automated deployment integration with GitHub.
- HTTPS-enabled public endpoints.
- Clear separation of application responsibilities.
- External uptime monitoring.

### Negative Consequences

- Dependency on multiple hosting providers.
- Render free-tier services may experience cold starts.
- Hosting and database resource limits must be monitored.
- Cross-service networking requires additional configuration.
- Free-tier database limitations require manual backup planning.

## Monitoring

UptimeRobot is configured to monitor the production services every five minutes.

Frontend:

https://task-manager-web-eta-five.vercel.app/

Backend:

https://task-manager-api-of41.onrender.com/docs.json

Email notifications are configured for monitoring incidents.

These HTTP checks verify endpoint availability but do not guarantee database connectivity or complete application functionality.

## Future Improvements

- Deploy a fully hosted staging environment.
- Introduce managed automated database backups.
- Upgrade hosting plans when traffic increases.
- Implement centralized logging and application performance monitoring.
- Review infrastructure requirements as the application grows.
