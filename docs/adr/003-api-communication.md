# ADR-003: API Communication and Authentication Strategy

**Status:** Accepted  
**Date:** 2026-12-21

## Context

The Task Manager application uses Next.js for frontend development and Express.js for backend development.

The frontend and backend are deployed independently:

- Next.js frontend on Vercel.
- Express REST API on Render.
- PostgreSQL database on Render.

The application requires secure and reliable communication between the frontend and backend for:

- User registration.
- User authentication.
- Session validation.
- Task creation, retrieval, updates, and deletion.
- Role-based authorization.
- Task ownership validation.

During deployment, the application encountered challenges involving cross-origin requests, authentication cookies, environment configuration, and direct database access from Next.js Server Actions.

Although direct Prisma access from Next.js worked during local development, task creation encountered server errors during preview deployment.

A consistent communication strategy was required across development, staging, preview, and production environments.

## Decision

We decided to centralize application business logic, authentication, authorization, and database operations in the Express backend.

The frontend communicates with the backend using:

- Relative API URLs for browser requests.
- Next.js rewrites for forwarding browser API requests.
- Server-side HTTP requests for Next.js Server Actions.
- HTTP-only cookies for JWT-based authentication.
- Shared Zod schemas for input and response validation.
- TanStack Query for client-side server-state management.

Direct Prisma database access from the Next.js frontend was removed.

## Application Architecture

```text
User Browser
     |
     | Same-origin HTTP requests
     v
Next.js Frontend
     |
     | Next.js API rewrites / Server Actions
     v
Express REST API
     |
     | Authentication
     | Authorization
     | Input validation
     | Business logic
     v
Prisma ORM
     |
     v
PostgreSQL
```

## API Communication Strategy

### Browser-Side Requests

The frontend API client uses a relative base URL:

```typescript
const API_URL = "/api/v1";
```

Instead of directly calling the Render backend domain, the browser sends requests to the frontend origin.

Example:

```text
GET /api/v1/tasks
```

Next.js forwards the request to the configured Express backend.

### Next.js Rewrites

Next.js rewrites map incoming API requests to the backend service.

A simplified representation of the configuration is:

```typescript
const apiUrl =
  process.env.API_INTERNAL_URL ??
  process.env.NEXT_PUBLIC_API_URL;

async rewrites() {
  return [
    {
      source: "/api/:path*",
      destination: `${apiUrl}/api/:path*`,
    },
  ];
}
```

This allows the frontend to use consistent API paths across different environments.

The backend destination is determined by environment configuration.

### Server-Side Requests

Next.js Server Actions communicate with Express using server-side HTTP requests.

Server Actions are responsible for:

- Receiving submitted form data.
- Validating input.
- Reading the authentication cookie.
- Forwarding authenticated requests to Express.
- Handling API errors.
- Revalidating affected application paths.

Express remains responsible for actual database operations and authorization.

## Authentication Strategy

The application uses JWT-based authentication with an HTTP-only cookie named `token`.

### Login Flow

1. The user submits login credentials.
2. Next.js forwards the login request to Express.
3. Express validates the credentials.
4. Express generates a signed JWT.
5. The authentication token is returned through a Set-Cookie response.
6. The browser stores the HTTP-only cookie.
7. Subsequent authenticated requests include the cookie.
8. Express verifies the JWT and identifies the authenticated user.

### Authentication Flow

```text
User submits credentials
          |
          v
POST /api/v1/login
          |
          v
Express validates credentials
          |
          v
Express generates JWT
          |
          v
Set-Cookie: token
          |
          v
Browser stores HTTP-only cookie
          |
          v
Authenticated API requests
```

### Cookie Security

HTTP-only cookies prevent client-side JavaScript from directly reading the authentication token.

The application must also use appropriate cookie security settings, including:

- `HttpOnly` to restrict JavaScript access.
- `Secure` for HTTPS-based production environments.
- An appropriate `SameSite` policy.
- Appropriate expiration settings.
- Suitable cookie path and domain configuration.

HTTP-only cookies reduce token exposure to JavaScript but do not eliminate all security risks.

Cross-site request forgery protections, input validation, authorization, and secure application development practices remain necessary.

## Authorization Strategy

Authentication determines the identity of the user.

Authorization determines which operations the authenticated user is permitted to perform.

The Express backend enforces:

- Authentication middleware.
- Role-based authorization.
- Task ownership validation.
- Request input validation.
- Protected API routes.

Regular users can access their own tasks, while administrators have broader access according to the application's authorization rules.

Frontend route protection improves the user experience but is not a replacement for backend authorization.

## Shared Validation

The monorepo contains a shared package:

```text
packages/shared
```

This package provides reusable Zod schemas and TypeScript types.

Both frontend and backend applications use shared validation definitions to reduce inconsistencies between API requests, responses, and application forms.

The backend remains the authoritative validation and security boundary.

## Client-Side Server-State Management

TanStack Query is used to manage server state in the frontend.

Its responsibilities include:

- Fetching task records.
- Caching API responses.
- Managing loading and error states.
- Invalidating outdated queries.
- Refetching data after mutations.
- Supporting responsive user interface updates.

TanStack Query does not replace the backend API or database.

## Environment Configuration

The application uses environment variables to configure API destinations.

| Variable              | Purpose                                   |
| --------------------- | ----------------------------------------- |
| `NEXT_PUBLIC_API_URL` | Configured backend base URL               |
| `API_INTERNAL_URL`    | Optional server-side backend URL override |
| `DATABASE_URL`        | Backend PostgreSQL connection string      |
| `JWT_SECRET`          | Backend JWT signing secret                |
| `CORS_ORIGINS`        | Allowed cross-origin request origins      |

Database credentials and JWT signing secrets must not be exposed through public frontend environment variables.

### Environment Architecture

| Environment | Frontend       | Backend        | Database           |
| ----------- | -------------- | -------------- | ------------------ |
| Development | localhost:3000 | localhost:3001 | Local PostgreSQL   |
| Staging     | localhost:3003 | localhost:3002 | Railway PostgreSQL |
| Production  | Vercel         | Render         | Render PostgreSQL  |

The current staging environment uses a Railway SSH tunnel for database connectivity.

## Alternatives Considered

### 1. Direct Cross-Origin API Requests

The browser communicates directly with the Express backend domain.

Advantages:

- Fewer frontend proxying layers.
- Straightforward API destination.
- Independent frontend and backend services.

Disadvantages:

- Requires careful CORS configuration.
- Cross-origin cookie handling is more complex.
- Browser cookie policies may affect authentication.
- Environment-specific API configuration is required.

### 2. Direct Prisma Access from Next.js

Next.js Server Actions directly communicate with PostgreSQL using Prisma.

Advantages:

- Avoids an additional HTTP request for database operations.
- Convenient for applications with a single full-stack Next.js backend.
- Can simplify small application architectures.

Disadvantages:

- Duplicates database access responsibilities when Express is also used.
- Requires database connectivity and credentials in the Next.js runtime.
- Can introduce inconsistent authorization and validation logic.
- Increases deployment and configuration complexity.

### 3. Next.js Rewrites and Centralized Express API

Browser requests use relative API paths, and Next.js forwards requests to Express.

Server Actions communicate with the same backend through server-side HTTP requests.

Advantages:

- Consistent browser API paths.
- Simplified browser-side origin handling.
- Centralized authentication and authorization.
- Centralized database access.
- Clear frontend and backend responsibilities.
- Improved deployment consistency.

Disadvantages:

- Adds a request-forwarding layer.
- Requires correct rewrite and environment configuration.
- Frontend functionality depends on backend availability.
- Additional network latency may occur.
- Backend failures must be handled appropriately by the frontend.

## Rationale

The selected architecture maintains a clear separation of responsibilities.

Next.js handles rendering, user interaction, forms, and frontend server-state management.

Express handles authentication, authorization, business logic, validation, and database operations.

Prisma provides type-safe access to PostgreSQL.

Centralizing database operations in Express avoids maintaining two independent database access paths and reduces deployment complexity.

Using relative API URLs and Next.js rewrites simplifies browser-side communication with the independently hosted backend.

## Consequences

### Positive Consequences

- Centralized business logic.
- Consistent authentication and authorization.
- Reduced duplication of database access logic.
- Simplified browser-side API communication.
- Improved separation of concerns.
- Reduced need for frontend database credentials.
- Consistent API consumption across application features.
- Improved maintainability.

### Negative Consequences

- Additional network request overhead.
- Dependency on backend availability.
- Rewrite configuration must be maintained.
- Authentication cookie forwarding requires careful implementation.
- Free-tier backend cold starts may affect response times.
- Multiple deployment environments require configuration management.

## Verification

The selected architecture was verified through:

- Backend unit and integration tests.
- Frontend component and API client tests.
- Playwright end-to-end tests.
- GitHub Actions CI checks.
- Vercel preview deployment testing.
- Production application testing.
- Staging signup and authentication.
- Staging task CRUD operations.
- Direct verification of staging database records.

External uptime monitoring is configured for the frontend and the backend documentation endpoint.

These monitoring checks verify HTTP availability but do not independently verify authentication, database connectivity, or task CRUD operations.

## Future Improvements

- Review and strengthen CSRF protections.
- Review production cookie security settings.
- Introduce centralized request tracing.
- Improve API error monitoring.
- Add application performance monitoring.
- Keep OpenAPI documentation synchronized with cookie-based authentication.
- Introduce a dedicated database readiness endpoint if required.
- Deploy a fully hosted staging environment.
