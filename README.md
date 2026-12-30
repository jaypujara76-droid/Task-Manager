# Task Manager

[![Task Manager CI](https://github.com/jaypujara76-droid/Task-Manager/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/jaypujara76-droid/Task-Manager/actions/workflows/ci.yml)

A full-stack Task Manager application built with a pnpm monorepo architecture, featuring authentication, role-based access control, task management, automated testing, and CI/CD.

## Overview

Task Manager is a full-stack application that allows users to manage their tasks through a web interface backed by a REST API.

The project follows a monorepo architecture with separate packages for the frontend, backend, and shared validation schemas.

## Features

### Authentication and Authorization

- User registration and login.
- JWT-based authentication using HTTP-only cookies.
- Session verification.
- Role-based access control.
- Protected dashboard and admin routes.

### Task Management

- Create, read, update, and delete tasks.
- Mark tasks as completed or pending.
- Search, filter, and sort tasks.
- Cursor-based pagination.
- Task ownership validation.

### Admin

- Separate admin dashboard.
- Role-based access to administrative functionality.
- User and task management.

### Frontend

- Next.js App Router.
- TanStack Query for server-state management.
- Form validation with React Hook Form and Zod.
- Loading, error, and empty states.
- Toast notifications.

### Backend

- REST API built with Express.
- Prisma ORM and PostgreSQL.
- Request validation with Zod.
- Centralized error handling.
- Authentication and authorization middleware.
- API documentation.

### Docker and Deployment

- Docker Compose orchestration for the frontend, backend, and PostgreSQL.
- Multi-stage production Dockerfiles.
- Non-root container execution.
- Persistent PostgreSQL storage using Docker volumes.
- PostgreSQL and application healthchecks.
- Service dependencies using Docker Compose conditions.
- Automatic database migrations using `prisma migrate deploy`.
- Database seeding after successful migrations.

### Hosted Deployment and Operations

- Vercel frontend and Render API with managed PostgreSQL.
- Separate Railway staging database accessed through an SSH tunnel.
- Database backup and selective restore validation using synthetic staging data.
- HTTP uptime monitoring and email notifications.
- Architecture Decision Records (ADRs).

## Technology Stack

| Category          | Technologies                 |
| ----------------- | ---------------------------- |
| Frontend          | Next.js, React, TypeScript   |
| Backend           | Node.js, Express, TypeScript |
| Database          | PostgreSQL                   |
| ORM               | Prisma                       |
| Validation        | Zod                          |
| Authentication    | JWT, HTTP-only cookies       |
| Data fetching     | TanStack Query               |
| Forms             | React Hook Form              |
| Monorepo          | pnpm Workspaces              |
| Unit testing      | Vitest                       |
| Component testing | React Testing Library        |
| API mocking       | MSW                          |
| E2E testing       | Playwright                   |
| CI/CD             | GitHub Actions               |
| Containerization  | Docker, Docker Compose       |
| Frontend hosting  | Vercel                       |
| Backend hosting   | Render                       |
| Staging database  | Railway PostgreSQL           |
| Monitoring        | UptimeRobot                  |

## Project Structure

```text
task-manager-api/
│
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   └── src/
│   │       ├── config/
│   │       ├── data/
│   │       ├── docs/
│   │       ├── errors/
│   │       ├── lib/
│   │       ├── middlewares/
│   │       ├── routes/
│   │       ├── tests/
│   │       ├── types/
│   │       └── utils/
│   │
│   └── web/
│       └── src/
│           ├── app/
│           │   ├── admin/
│           │   ├── dashboard/
│           │   ├── login/
│           │   └── signup/
│           ├── components/
│           ├── lib/
│           ├── providers/
│           └── test/
│
├── packages/
│   └── shared/
│       └── src/
│           └── schemas/
│
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── production-migrations.yml
│
├── docs/
│   └── adr/
│       ├── 001-frontend-backend-hosting.md
│       ├── 002-database-selection.md
│       └── 003-api-communication.md
│
├── compose.yaml
├── pnpm-workspace.yaml
├── package.json
└── README.md
```

## Prerequisites

### For Docker deployment

Make sure you have installed:

- Git.
- Docker Desktop with the Docker Compose plugin.

### For local development

- Node.js 22 or later.
- pnpm 10.34.7.
- Git.
- Docker Desktop (for PostgreSQL).

## Docker Compose Setup

Docker Compose starts the complete application, including PostgreSQL, database migrations, the API, and the frontend.

You do not need to install Node.js or pnpm on your machine to run the Docker deployment.

### 1. Clone the repository

```bash
git clone https://github.com/jaypujara76-droid/Task-Manager.git
cd Task-Manager
```

### 2. Configure environment variables

Create your environment file from the example:

```powershell
Copy-Item .env.example .env
```

Open the root `.env` file and configure the required credentials.

At minimum, provide:

```env
POSTGRES_USER=task_manager
POSTGRES_DB=task_manager
POSTGRES_PASSWORD=YOUR_URL_SAFE_PASSWORD
JWT_SECRET=YOUR_RANDOM_SECRET
```

Replace the placeholders with your own values.

Important:

- Use a strong, URL-safe password for `POSTGRES_PASSWORD`.
- Use a sufficiently long random value for `JWT_SECRET`.
- Keep `.env` private and never commit actual credentials.
- The PostgreSQL credentials must match the values used by the Compose configuration.

### 3. Build and start the application

From the repository root, run:

```bash
docker compose up --build -d
```

Docker Compose automatically:

1. Creates the application network.
2. Starts PostgreSQL with persistent storage.
3. Waits for PostgreSQL to become healthy.
4. Runs the migration service.
5. Applies pending migrations using `prisma migrate deploy`.
6. Runs the database seed script.
7. Starts the API after successful migration completion.
8. Starts the frontend after the API becomes healthy.

No manual `prisma migrate dev` command is required for the Docker deployment.

### 4. Verify running containers

```bash
docker compose ps -a
```

Check the application logs:

```bash
docker compose logs postgres
docker compose logs migrate
docker compose logs api
docker compose logs web
```

Follow logs continuously:

```bash
docker compose logs -f
```

### 5. Access the application

| Service     | URL                   |
| ----------- | --------------------- |
| Frontend    | http://localhost:3000 |
| Backend API | http://localhost:3001 |
| PostgreSQL  | localhost:5433        |

### 6. Database migrations and seeding

The migration service uses:

```bash
prisma migrate deploy
```

This applies pending migrations in the Docker Compose deployment workflow.

After migrations complete successfully, the seed script runs to populate the database with initial data.

The seed script should be idempotent, so running it again does not create duplicate seed records.

For local development, `prisma migrate dev` can be used to create and apply migrations. It should not be used in the Docker deployment workflow.

### 7. Stop the application

Stop containers without deleting the database volume:

```bash
docker compose down
```

Start the application again:

```bash
docker compose up -d
```

To stop containers and remove the database volume:

```bash
docker compose down -v
```

**Warning:** The `-v` option permanently deletes the PostgreSQL data stored in the Compose volume. Only use it when you intentionally want to reset the database.

## Local Development Setup

For developers who want to run the API and frontend directly on their machine:

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Configure the local database connection using the PostgreSQL host port:

```env
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://task_manager:YOUR_PASSWORD@localhost:5433/task_manager
JWT_SECRET=YOUR_RANDOM_SECRET
POSTGRES_USER=task_manager
POSTGRES_DB=task_manager
POSTGRES_PASSWORD=YOUR_PASSWORD
```

Ensure the database password matches `POSTGRES_PASSWORD`.

### 3. Start PostgreSQL

```bash
docker compose up -d postgres
```

### 4. Generate Prisma Client

Build the shared package before starting the applications:

```bash
pnpm --filter @task-manager/shared build
```

```bash
pnpm --filter @task-manager/api db:generate
```

### 5. Apply development migrations

```bash
pnpm --filter @task-manager/api db:migrate
```

### 6. Start the API

```bash
pnpm --filter @task-manager/api dev
```

### 7. Start the frontend

Open another terminal. Configure `NEXT_PUBLIC_API_URL=http://localhost:3001` in `apps/web/.env.local` (or in the terminal environment). If `API_INTERNAL_URL` is set, ensure it points to the same local API.

```bash
pnpm --filter web dev
```

Application URLs:

- Frontend: http://localhost:3000
- Backend: http://localhost:3001

## Testing

The project uses Vitest, React Testing Library, MSW, and Playwright.

### API unit tests

```bash
pnpm --filter @task-manager/api test
```

### Frontend unit tests

```bash
pnpm --filter web test
```

### API coverage

```bash
pnpm --filter @task-manager/api test:coverage
```

### Frontend coverage

```bash
pnpm --filter web test:coverage
```

### Playwright E2E tests

```bash
pnpm --filter web test:e2e
```

### View Playwright report

```bash
pnpm --filter web test:e2e:report
```

### Lighthouse accessibility and Core Web Vitals

Start the web application, then run the Lighthouse threshold check:

```bash
pnpm --filter web dev --port 3003
pnpm --filter web lighthouse
```

Set `LIGHTHOUSE_URL` to audit a different page. The script requires Performance,
Accessibility, Best Practices, and SEO scores of at least 90.

## Quality Checks

Run the following commands from the repository root:

```bash
pnpm lint
pnpm typecheck
pnpm build
```

## CI/CD Pipeline

GitHub Actions automatically runs the quality gate on pushes and pull requests.

The pipeline includes:

- Dependency installation using the frozen lockfile.
- Shared package build.
- Prisma Client generation.
- Database migration execution.
- ESLint checks.
- TypeScript type checking.
- API unit tests with coverage enforcement.
- Frontend unit tests with coverage enforcement.
- Playwright E2E tests.
- Playwright report and test-result artifact uploads.
- API and frontend production builds.

### Test Reliability

The Playwright CI configuration includes:

- Two retries for failed tests.
- Single-worker execution in CI.
- Detection of flaky tests.
- Prevention of accidentally committed `.only` tests.
- Screenshot and trace collection for failures.

Playwright artifacts are retained in GitHub Actions for seven days.

## Development Workflow

This repository uses pnpm workspaces to manage the frontend, backend, and shared package.

Shared Zod schemas help maintain consistent validation between the frontend and backend.

Husky pre-push hooks run quality checks before pushing changes.

## Production Deployment

The hosted application uses Vercel for Next.js, Render for Express, and Render PostgreSQL for persistent storage.

- Frontend: https://task-manager-web-eta-five.vercel.app/
- API documentation: https://task-manager-api-of41.onrender.com/docs.json

```mermaid
flowchart LR
    Browser --> Web["Next.js / Vercel"]
    Web --> API["Express / Render"]
    API --> DB["PostgreSQL / Render"]
```

Browser API requests use relative `/api/v1` URLs. Next.js rewrites forward API requests to Express. Server Actions forward the authentication cookie to Express, which owns authorization, validation and database access.

### Hosted environment variables

| Service    | Variable                      | Purpose                                                     |
| ---------- | ----------------------------- | ----------------------------------------------------------- |
| Vercel     | `NEXT_PUBLIC_API_URL`         | Public API origin                                           |
| Vercel     | `API_INTERNAL_URL` (optional) | Server-side API origin override                             |
| Render API | `DATABASE_URL`                | Production PostgreSQL connection                            |
| Render API | `JWT_SECRET`                  | Private authentication signing secret                       |
| Render API | `NODE_ENV`                    | Production runtime mode                                     |
| Render API | `PORT`                        | Hosting platform listener port                              |
| Render API | `CORS_ORIGINS`                | Allowed browser origins where cross-origin access is needed |

Keep database credentials and signing secrets out of frontend configuration and source control. Configure secrets using the hosting platform's environment settings.

### Production migrations

The manually triggered [production migrations workflow](.github/workflows/production-migrations.yml) uses a GitHub Actions secret named `PRODUCTION_DATABASE_URL`.

Use `prisma migrate deploy` to apply committed migrations. Review migration changes, take a backup and confirm the target database before running the workflow. Review the workflow for any seed step before execution; demo credentials must not be seeded into production.

## Environment Comparison

| Component | Local development            | Staging                           | Production        |
| --------- | ---------------------------- | --------------------------------- | ----------------- |
| Frontend  | localhost:3000               | localhost:3003                    | Vercel            |
| API       | localhost:3001               | localhost:3002                    | Render            |
| Database  | Docker PostgreSQL, port 5433 | Railway PostgreSQL via SSH tunnel | Render PostgreSQL |
| Data      | Development data             | Synthetic test data               | Production data   |
| Purpose   | Development                  | Integration and recovery testing  | Live application  |

The staging frontend and API run locally. Railway hosts only the staging database. A Vercel preview deployment is not automatically an isolated staging environment; its API and database configuration must be checked separately.

## Staging Environment Setup

Use a dedicated Railway project and database, separate from production. Install and authenticate the Railway CLI, link the staging project and configure SSH access.

### Terminal 1: Database tunnel

```powershell
railway connect Postgres --tunnel-only
```

Keep the tunnel running and note its assigned local port. The port can change after reconnecting.

### Terminal 2: Staging API

From the repository root, set session-specific environment variables:

```powershell
$stagingPort = [int](Read-Host "Enter current tunnel port")
$securePassword = Read-Host "Enter staging database password" -AsSecureString
$credential = [System.Management.Automation.PSCredential]::new("postgres", $securePassword)
$encodedPassword = [System.Uri]::EscapeDataString($credential.GetNetworkCredential().Password)
$env:DATABASE_URL = "postgresql://postgres:${encodedPassword}@127.0.0.1:${stagingPort}/railway?uselibpqcompat=true&sslmode=require"
Remove-Variable securePassword, credential, encodedPassword
$env:JWT_SECRET = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
$env:NODE_ENV = "development"
$env:PORT = "3002"
$env:CORS_ORIGINS = "http://localhost:3003"

pnpm --filter @task-manager/api exec prisma migrate status --config prisma.config.ts
pnpm --filter @task-manager/api dev
```

The TLS compatibility setting above was used for the staging SSH tunnel with a self-signed database certificate. It encrypts the connection but does not enforce full certificate identity verification. Prefer a trusted CA and full verification where available; do not copy this relaxation into production.

Verify that the migration status identifies the Railway staging database before starting the API. If the tunnel disconnects, reconnect, update the port in the session connection string and restart the API.

### Terminal 3: Staging frontend

```powershell
$env:NEXT_PUBLIC_API_URL = "http://localhost:3002"
$env:API_INTERNAL_URL = "http://localhost:3002"
pnpm --filter "./apps/web" dev --port 3003
```

Open http://localhost:3003 in a separate browser profile or private window. Cookies are not isolated by port. Verify registration, login, task creation, editing, completion, deletion and logout using synthetic data.

Close the staging terminals when finished. Do not reuse staging environment variables for normal local development or production operations.

## Database Backup and Restore

PostgreSQL native tools (`pg_dump`, `pg_restore`, and `psql`) are used for database recovery exercises. Use a compatible PostgreSQL client version; the drill used PostgreSQL 18 tools in Docker.

### Backup and recovery procedure

1. Confirm the source database identity and use an authorized connection.
2. Create a custom-format backup with `pg_dump -Fc`.
3. Inspect the archive with `pg_restore --list`.
4. Confirm the isolated staging destination before restoring.
5. Restore the schema and migration history without copying production user or task data into staging.
6. Create synthetic staging records and back up the staging database.
7. Delete only the designated synthetic records in staging.
8. Restore the selected user records before their dependent task records.
9. Verify record counts, IDs, relationships, task values, migration history and sequence state.

Store backups securely outside the repository. Backups may contain sensitive data, including password hashes. Never commit them or publish database connection strings.

### Recovery drill result

The selective staging restore was completed successfully. Synthetic user and task records were recovered and their relationships verified. Staging application CRUD operations were also verified against Railway.

This exercise did not test a complete production disaster recovery or application rollback.

## Uptime Monitoring

UptimeRobot is configured with two HTTP/S monitors:

| Monitor             | URL                                                  | Interval  |
| ------------------- | ---------------------------------------------------- | --------- |
| Production frontend | https://task-manager-web-eta-five.vercel.app/        | 5 minutes |
| Production API      | https://task-manager-api-of41.onrender.com/docs.json | 5 minutes |

Email notification delivery was verified using a test notification. Check the monitoring dashboard for current availability and incident history.

These checks measure HTTP endpoint availability, not database readiness or end-to-end CRUD functionality. Frequent monitoring may affect free-tier hosting usage.

## Architecture Decision Records

| ADR                                                 | Decision                                        |
| --------------------------------------------------- | ----------------------------------------------- |
| [ADR-001](docs/adr/001-frontend-backend-hosting.md) | Frontend and backend hosting                    |
| [ADR-002](docs/adr/002-database-selection.md)       | Database selection and recovery                 |
| [ADR-003](docs/adr/003-api-communication.md)        | API communication and authentication boundaries |

## Known Limitations and Future Improvements

- Staging application services run locally rather than on dedicated hosted instances.
- Free-tier hosting may have cold starts, resource limits and database retention limits.
- Backup and restore procedures are manual; automated encrypted backups and retention policies are future improvements.
- Full production disaster recovery and application rollback have not been tested.
- HTTP uptime monitoring does not replace database readiness checks or synthetic end-to-end tests.
- Review cookie and CSRF protections, database TLS verification and OpenAPI documentation consistency.
- Verify required CI checks and review rules before merging production changes.

## License

This project is currently maintained as a private learning and development project.

## Logging and Observability

The API uses Pino for structured logging and Sentry for exception monitoring.

### Structured Logging

- `pino` and `pino-http` provide application and HTTP request logging.
- `pino-pretty` provides readable development logs.
- Production logs use structured JSON.
- Each HTTP request receives a unique UUID through the `X-Request-ID` response header.
- Request logs include the HTTP method, path, status code and response duration.
- Sensitive credentials, cookies, request bodies and query parameters are excluded or redacted by the configured serializers and redaction rules.

### Error Monitoring

Sentry captures unexpected application errors and server-side exceptions reported by the error handler.

Manually captured request errors include the request ID, HTTP method and status code for correlation with backend logs.

Sentry is disabled during automated tests and when no DSN is configured.

### Health and Readiness Endpoints

| Endpoint      | Purpose                 | Success | Failure |
| ------------- | ----------------------- | ------- | ------- |
| `GET /health` | Application liveness    | 200     | —       |
| `GET /ready`  | PostgreSQL connectivity | 200     | 503     |

The readiness endpoint executes a lightweight `SELECT 1` query with a three-second response timeout.

The liveness endpoint remains independent of database connectivity.

Neither endpoint requires authentication.

### Environment Variables

| Variable     | Required | Description                                                  |
| ------------ | -------- | ------------------------------------------------------------ |
| `LOG_LEVEL`  | No       | Overrides the default logging level                          |
| `SENTRY_DSN` | No       | Enables Sentry error monitoring outside the test environment |

Default logging levels are `debug` in development, `info` in production and `silent` during tests.

### Verification

```bash
curl -i http://localhost:3001/health
curl -i http://localhost:3001/ready

pnpm --filter @task-manager/api test
```

Use the `X-Request-ID` response header to correlate HTTP requests with application logs and captured Sentry exceptions.

## Redis Caching

The Task Manager API uses Redis as an optional caching layer to reduce repeated PostgreSQL aggregate queries and improve response latency.

### Features

- Redis integration using `ioredis`.
- Cache-aside pattern.
- Configurable TTL (Time To Live), defaulting to 60 seconds.
- User-specific and administrator-specific cache keys.
- Cache invalidation after task creation, updates and deletion.
- Graceful fallback to PostgreSQL when Redis is unavailable.
- Structured cache logging using Pino.
- Zod validation of cached data.

### Start Redis locally

```bash
docker compose up -d redis
```

Verify the connection:

```bash
docker exec task-manager-redis redis-cli ping
```

### Environment variables

| Variable            | Description                   | Default               |
| ------------------- | ----------------------------- | --------------------- |
| `REDIS_URL`         | Optional Redis connection URL | Disabled when omitted |
| `CACHE_TTL_SECONDS` | Cache expiration in seconds   | `60`                  |

Local development configuration:

```env
REDIS_URL=redis://127.0.0.1:6379
CACHE_TTL_SECONDS=60
```

### Cached endpoint

```http
GET /api/v1/tasks/summary
```

Authentication is required.

The existing paginated task endpoint also uses the cached summary service.

### Cache response headers

| Header value      | Description                                                  |
| ----------------- | ------------------------------------------------------------ |
| `X-Cache: HIT`    | Summary retrieved from Redis                                 |
| `X-Cache: MISS`   | Summary retrieved from PostgreSQL and cached                 |
| `X-Cache: BYPASS` | Summary retrieved from PostgreSQL without successful caching |

### Cache keys

```text
tasks:summary:user:<userId>
tasks:summary:admin:all
```

Task mutations invalidate the task owner's summary and the administrator's global summary.

Cache invalidation is best-effort. Redis failures and concurrent requests may temporarily result in stale cached statistics until expiration.

### Local performance benchmark

Three paired requests were measured using the authenticated task summary endpoint.

| Attempt | Cache MISS | Cache HIT |
| ------- | ---------: | --------: |
| 1       |  221.70 ms |  81.30 ms |
| 2       |  194.50 ms |  40.30 ms |
| 3       |  103.50 ms |  35.80 ms |
| Average |  173.23 ms |  52.47 ms |

Observed average latency reduction: approximately **69.71%**.

Observed speed multiplier: approximately **3.30x**.

These preliminary measurements include HTTP request overhead and were collected using a small local dataset. Production performance may differ.

### Automated testing

Redis caching is covered by 22 additional unit tests:

- Cache reads, writes and deletion.
- Default and custom TTL configuration.
- Invalid cached data handling.
- Cache HIT, MISS and BYPASS behavior.
- User and administrator cache key isolation.
- Cache invalidation.
- Redis command failure handling.

Run the API test suite:

```bash
pnpm --filter @task-manager/api test
```

Current API test results: 86 tests passing

## File Attachments and Object Storage

The Task Manager supports attaching files to tasks using S3-compatible object storage and presigned URLs.

### Technologies

- SeaweedFS — local S3-compatible object storage.
- AWS SDK for JavaScript v3 — storage operations.
- Presigned URLs — temporary authorized uploads and downloads.
- PostgreSQL and Prisma — attachment metadata and task relationships.
- Zod — request and response validation.
- TanStack Query — attachment fetching, mutations and cache invalidation.
- Playwright — end-to-end attachment testing.

### Upload Workflow

1. The user selects a file from the task attachment panel.
2. The frontend validates the file type, filename and size.
3. The API verifies authentication, task access and file metadata.
4. The API creates a pending attachment record and generates a presigned upload URL.
5. The browser uploads the file directly to object storage.
6. The frontend requests upload confirmation.
7. The API verifies object metadata and file signature.
8. The verified object is copied to a permanent storage key.
9. The attachment status changes from `PENDING` to `READY`.
10. TanStack Query refreshes the attachment list.

File contents are stored in object storage, while PostgreSQL stores attachment metadata.

### Supported Files

| File type | Extensions      |
| --------- | --------------- |
| PDF       | `.pdf`          |
| PNG       | `.png`          |
| JPEG      | `.jpg`, `.jpeg` |
| WEBP      | `.webp`         |

- Default maximum file size: 5 MiB.
- Default presigned URL expiry: 300 seconds.
- Multiple attachments per task are supported.

### Environment Variables

Configure the following variables in the root `.env` file for local development:

```dotenv
S3_ENDPOINT=http://127.0.0.1:8333
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=task_manager_storage
S3_SECRET_ACCESS_KEY=<your-local-storage-secret>
S3_BUCKET=task-attachments
UPLOAD_MAX_SIZE_BYTES=5242880
UPLOAD_URL_TTL_SECONDS=300
```

Never commit actual storage credentials or production secrets.

Storage configuration is optional for the API when all required S3 variables are absent. Attachment operations requiring storage are unavailable until storage is configured.

### Local Storage Setup

Start the development services:

```bash
docker compose up -d postgres redis seaweedfs
```

Verify storage connectivity:

```bash
pnpm --filter @task-manager/api exec tsx scripts/verify-storage.ts
```

Verify presigned upload and download operations:

```bash
pnpm --filter @task-manager/api exec tsx scripts/verify-presigned-upload.ts
```

Run these verification scripts against local development or isolated test storage only.

Apply database migrations:

```bash
pnpm --filter @task-manager/api db:migrate:deploy
```

The current storage configuration supports running the API locally on the host. A fully containerized API requires additional storage endpoint configuration.

### Attachment API Endpoints

| Method | Endpoint                                                   | Description                       |
| ------ | ---------------------------------------------------------- | --------------------------------- |
| POST   | `/api/v1/tasks/:taskId/attachments/initiate`               | Initiate an upload                |
| POST   | `/api/v1/tasks/:taskId/attachments/:attachmentId/confirm`  | Verify and confirm an upload      |
| GET    | `/api/v1/tasks/:taskId/attachments`                        | List confirmed attachments        |
| GET    | `/api/v1/tasks/:taskId/attachments/:attachmentId/download` | Generate a temporary download URL |
| DELETE | `/api/v1/tasks/:taskId/attachments/:attachmentId`          | Delete an attachment              |

All attachment endpoints require authentication and appropriate task access.

### Security

- Private object storage bucket.
- Short-lived presigned URLs.
- Task ownership and administrator authorization.
- File size, MIME type and filename validation.
- Server-side object metadata verification.
- File signature validation.
- Unique storage keys.
- Pending and confirmed attachment states.
- Storage credential and presigned URL log redaction.
- Best-effort object cleanup when attachments or tasks are deleted.

### Automated Testing

Backend tests:

```bash
pnpm --filter @task-manager/api test
```

Frontend tests:

```bash
pnpm --filter web test
```

End-to-end testing uses isolated infrastructure:

| Service        | Development      | E2E                  |
| -------------- | ---------------- | -------------------- |
| Frontend port  | 3000             | 3003                 |
| API port       | 3001             | 3002                 |
| Database       | task_manager     | task_manager_e2e     |
| Storage port   | 8333             | 8334                 |
| Storage bucket | task-attachments | task-attachments-e2e |

Start the dedicated E2E storage container:

```bash
docker run -d --name task-manager-seaweedfs-e2e -p 127.0.0.1:8334:8333 -e AWS_ACCESS_KEY_ID=task_manager_e2e -e AWS_SECRET_ACCESS_KEY=local-e2e-storage-secret-only -e S3_BUCKET=task-attachments-e2e chrislusf/seaweedfs@sha256:99e4fa17c0e5e449e75faa67957a6216b4c342f9c5ab868474c25d5f028c3aef
```

Configure `E2E_DATABASE_URL` to point to the isolated local E2E database and apply migrations to that database before running Playwright.

Run E2E tests:

```bash
pnpm --filter web test:e2e
```

Run tests with Chromium visible:

```bash
pnpm --filter web test:e2e --headed
```

Open Playwright UI:

```bash
pnpm --filter web test:e2e:ui
```

Attachment E2E scenarios include upload, persistence after refresh, download content verification, deletion, unsupported file rejection and oversized file rejection.

### CI/CD Integration

GitHub Actions is configured to start PostgreSQL and SeaweedFS services, apply database migrations, execute backend and frontend tests, run Playwright tests and upload test reports.

### Known Limitations and Future Improvements

- Automatic cleanup of expired pending uploads and orphaned objects.
- Background retries for failed storage deletion.
- Storage-level upload size enforcement.
- Malware scanning and deeper file content validation.
- Upload progress percentage.
- Production object storage deployment.
- Restricted production storage CORS configuration.
- Dedicated E2E coverage for cross-user access and task deletion cleanup.

File signature validation is not a replacement for malware scanning. Production storage deployment requires separate credentials, access policies and configuration.

## Background Jobs and Transactional Email

The Task Manager uses BullMQ, Redis and Nodemailer to process asynchronous task reminder emails.

### Features

- Redis-backed background job queues.
- Independent background worker.
- Automatic retries with exponential backoff.
- Recurring task deadline scanning.
- Transactional email using Nodemailer.
- Optional task deadlines.
- Automatic reminders for incomplete tasks.
- Deterministic job IDs to reduce duplicate reminders.
- Graceful worker shutdown.

### Architecture

```text
Next.js Frontend
       |
Express API
       |
PostgreSQL
       |
BullMQ Scheduler
       |
Redis Email Queue
       |
Background Worker
       |
Nodemailer / SMTP
```

### Reminder workflow

1. The user creates a task with an optional deadline.
2. PostgreSQL stores the deadline in UTC.
3. The scheduler scans for eligible tasks every 60 seconds by default.
4. Incomplete tasks due within the next 30 minutes are queued.
5. The worker checks that the task is still eligible.
6. Nodemailer sends the reminder email to the task owner.
7. PostgreSQL records the reminder delivery timestamp.

### Environment variables

| Variable                  | Description                             | Default |
| ------------------------- | --------------------------------------- | ------- |
| REDIS_URL                 | Redis connection URL                    | —       |
| SMTP_HOST                 | SMTP server hostname                    | —       |
| SMTP_PORT                 | SMTP server port                        | 587     |
| SMTP_SECURE               | Use implicit TLS                        | false   |
| SMTP_USER                 | SMTP username                           | —       |
| SMTP_PASSWORD             | SMTP password                           | —       |
| EMAIL_FROM                | Email sender address                    | —       |
| TASK_REMINDERS_ENABLED    | Enable task reminders                   | false   |
| TASK_REMINDER_MINUTES     | Reminder window in minutes              | 30      |
| TASK_REMINDER_INTERVAL_MS | Scheduler interval in milliseconds      | 60000   |
| DOCKER_DATABASE_URL       | PostgreSQL connection URL inside Docker | —       |

Keep credentials in environment variables. Never commit actual passwords or connection strings.

### Local development

Start the required infrastructure:

```powershell
docker compose up -d postgres redis seaweedfs
```

Start the background worker in a separate terminal:

```powershell
pnpm --filter @task-manager/api worker:dev
```

Ethereal Email can be used for local SMTP testing without delivering messages to real recipients.

### Docker worker

```powershell
docker compose up -d --build worker
docker compose logs -f worker
```

The worker uses the same production Dockerfile as the API but runs a different entry point.

### Retry strategy

Each reminder job supports a maximum of three attempts.

| Attempt | Retry delay             |
| ------- | ----------------------- |
| First   | Immediate               |
| Second  | Approximately 2 seconds |
| Third   | Approximately 4 seconds |

Failed jobs are retained temporarily for inspection and recovery.

### Testing

Verify BullMQ automatic retries:

```powershell
pnpm --filter @task-manager/api exec tsx scripts/verify-bullmq-retry.ts
```

Verify SMTP delivery using Ethereal:

```powershell
pnpm --filter @task-manager/api exec tsx scripts/verify-email-delivery.ts
```

Run backend and frontend tests:

```powershell
pnpm --filter @task-manager/api test
pnpm --filter web test
```

### Limitations

- SMTP delivery and database updates are not atomic. Duplicate emails remain possible if a worker crashes after SMTP acceptance but before recording delivery.
- SMTP acceptance does not guarantee final inbox delivery.
- The frontend due-soon indicator uses a fixed 30-minute window.
- The current scheduler is designed for small workloads.
- Production deployment requires persistent Redis, production SMTP credentials and a continuously running worker.

## Realtime Task Updates (Server-Sent Events)

The Task Manager supports realtime task synchronization using Server-Sent Events (SSE) and Redis Pub/Sub.

### Architecture

```text
Task CRUD operation
        |
        v
    Express API
        |
        +----> Local SSE clients
        |
        v
    Redis Pub/Sub
        |
        v
Other API instances
        |
        v
    SSE clients
        |
        v
TanStack Query invalidation
        |
        v
Updated dashboard
```

### SSE Endpoint

`GET /api/v1/events/tasks`

The endpoint establishes a persistent HTTP connection and sends task events to authenticated clients.

Authentication uses the existing HTTP-only JWT cookie.

### Supported Events

| Event          | Description                  |
| -------------- | ---------------------------- |
| `connected`    | SSE connection established   |
| `task.created` | A new task was created       |
| `task.updated` | An existing task was updated |
| `task.deleted` | A task was deleted           |

Task events contain the task ID. The frontend invalidates the relevant TanStack Query cache and fetches updated task data.

### Authentication and Security

- JWT authentication is required before establishing the stream.
- Normal users receive only their own task events.
- Administrators can receive events for all users.
- Connections are limited to 10 per user and 1,000 per API instance.
- Connections expire after a maximum of 60 seconds or when the JWT expires, whichever occurs first.
- Disconnected clients and their timers are cleaned up.
- Slow or failed connections are terminated to prevent excessive buffering.

### Reconnection

The server sends heartbeat comments every 15 seconds and specifies a reconnection interval of 3 seconds.

The browser automatically attempts to reconnect after recoverable connection interruptions.

When a connection is established or re-established, the frontend invalidates task queries to recover potentially missed updates.

### Redis Pub/Sub

Redis distributes task events between API instances through the channel:

`task-manager:events:tasks`

Each API instance maintains a dedicated Redis subscriber.

An instance identifier prevents events from being delivered twice by the originating API instance.

When Redis is unavailable, local SSE broadcasting continues to work. Cross-instance delivery is temporarily unavailable.

### Environment Configuration

```env
REDIS_URL=redis://127.0.0.1:6379
```

Redis is optional for single-instance realtime operation.

### Local Testing

1. Start PostgreSQL and Redis.
2. Start the Express API and Next.js frontend.
3. Log in to the Task Manager.
4. Open the dashboard in two browser tabs.
5. Verify that both tabs display "Live updates connected".
6. Create, edit, complete or delete a task in one tab.
7. Verify that the other tab updates without a manual page refresh.

### Automated Testing

Realtime test coverage includes:

- SSE client registration and removal.
- Owner and administrator event isolation.
- Connection limits and event formatting.
- Authentication and streaming response headers.
- Redis publishing and subscription behavior.
- Duplicate event prevention.
- Redis failure handling.
- Frontend EventSource lifecycle.
- Query invalidation and reconnection.

### Limitations

- Redis Pub/Sub provides best-effort delivery rather than durable event storage.
- Missed events are not replayed; reconnecting clients refetch task data.
- Connection limits are maintained independently by each API instance.
- Existing authenticated streams may remain active until their connection timeout after a user's role changes or the user logs out.
- Production streaming behavior depends on hosting platform and reverse proxy support.
- Cross-instance network delivery and production SSE behavior require separate deployment verification.

## Advanced React Component Patterns

The frontend includes reusable, type-safe UI components built with React and TypeScript.

### Compound Components

The Tabs component uses the compound component pattern to provide a flexible and composable API:

- `Tabs.Root` — manages shared selection state.
- `Tabs.List` — groups tab triggers and handles keyboard navigation.
- `Tabs.Trigger` — selects a tab.
- `Tabs.Panel` — displays the corresponding content.

Both controlled and uncontrolled state are supported.

### Generics

The `createTabs<T>()` factory restricts tab values to a defined TypeScript string union, preventing invalid tab selections at compile time.

### Polymorphic Components

The reusable `Text` component supports an `as` property to render different semantic HTML elements while sharing consistent typography styles.

Supported styling variants include heading, body, muted and caption.

### Accessibility

The Tabs component implements:

- Semantic tablist, tab and tabpanel roles.
- ARIA relationships between triggers and panels.
- Roving tabindex.
- Horizontal and vertical keyboard navigation.
- Home and End navigation.
- Disabled tab handling.
- Visible keyboard focus indicators.
- Hidden inactive panels with preserved component state.

### Dashboard Integration

The dashboard uses accessible tabs to separate task management and task creation. Summary cards remain visible regardless of the selected tab.

Existing task filtering, sorting, pagination, attachments and realtime functionality are retained.

### Testing

The component test suite includes 33 tests covering Tabs behaviour, polymorphic rendering and compile-time type safety.

Run component tests:

`pnpm --filter web exec vitest run src/components/ui`

Run TypeScript verification:

`pnpm --filter web typecheck`

Run all frontend unit tests:

`pnpm --filter web test`

Automated component tests verify specific accessibility behaviours but do not establish complete WCAG compliance.

### Login Rate Limiting in E2E Tests

The Express API limits login requests to 10 attempts per IP address within a 15-minute window by default.

The Playwright suite performs multiple independent signup and login flows from the same local IP address. To prevent legitimate automated tests from exceeding the default limit, Playwright configures `LOGIN_RATE_LIMIT=100` for its isolated development-mode API server.

Production and API unit-test environments retain the original limit of 10 attempts.

Rate limiting remains enabled in every environment.

## React Rendering Performance

The application includes a React Performance Lab at `/dashboard/performance` for demonstrating rendering optimizations using a synthetic dataset of 5,000 tasks.

### Optimization techniques

- **React Profiler:** Measures React rendering duration.
- **React.memo:** Skips unnecessary task row re-renders when props remain unchanged.
- **useMemo:** Reuses filtered task results when dependencies remain unchanged.
- **useCallback:** Maintains stable callback references for memoized components.
- **TanStack Virtual:** Mounts only visible rows and overscan items instead of rendering the entire dataset.

### Benchmark modes

| Mode        | Memoization | Virtualization |
| ----------- | ----------- | -------------- |
| Baseline    | Disabled    | Disabled       |
| Memoized    | Enabled     | Disabled       |
| Virtualized | Enabled     | Enabled        |

Changing the benchmark mode resets the synthetic dataset, search input and counter.

### Recorded performance evidence

| Metric                | Baseline design | Virtualized measurement |
| --------------------- | --------------: | ----------------------: |
| Available tasks       |           5,000 |                   5,000 |
| Mounted DOM rows      |           5,000 |                      14 |
| DOM row reduction     |               — |                  99.72% |
| Virtual scroll height |               — |              360,000 px |

Manual browser verification confirmed that the virtualized list can scroll to Task 5000.

An earlier list-level React Profiler measurement recorded four scroll-related render durations: 19.40 ms, 1.50 ms, 27.90 ms and 7.00 ms, averaging 13.95 ms.

Comparable baseline and optimized rendering-duration measurements have not yet been recorded.

### Reproducing the benchmark

1. Start the application and sign in.
2. Navigate to `/dashboard/performance`.
3. Open the browser developer console.
4. Select a benchmark mode.
5. Perform one warm-up counter update.
6. Perform five measured counter updates.
7. Record the React Profiler `actualDuration` values.
8. Repeat under identical conditions for the remaining modes.

React Profiler measurements represent React rendering duration, not complete browser interaction latency. Development-mode results may differ from production performance.

### React Compiler

React Compiler can automatically memoize eligible React components, values and functions. It is not enabled for this exercise, allowing manual optimization techniques to be studied independently.

React Compiler does not replace list virtualization.

### Limitations

- The benchmark uses synthetic data rather than production task records.
- Fixed-height virtualization assumes a row height of 72 pixels.
- Keyboard focus across unmounted rows requires further accessibility testing.
- DOM reduction does not directly represent rendering speed improvement.

## Concurrent React and Dashboard Streaming

The dashboard uses advanced React and Next.js rendering patterns
to improve responsiveness and separate independent loading states.

### Implemented Features

- React Suspense for asynchronous server-rendered task analytics.
- Route-level loading.tsx for dashboard loading feedback.
- Independent loading skeletons for task summaries and task lists.
- useTransition for analytics refresh and optimistic task updates.
- useDeferredValue for responsive task searching.
- Authenticated server-side analytics requests with no-store caching.
- Accessible loading announcements and progress indicators.
- Analytics error fallback with a refresh action.

### Streaming Architecture

The authenticated dashboard shell renders independently of the
task query and analytics request. Slow analytics are streamed
through a dedicated Suspense boundary.

### Development Streaming Demonstration

Optional Next.js development environment variables:

- DASHBOARD_STREAMING_DEMO=true
- DASHBOARD_STREAMING_DELAY_MS=3000

Playwright uses an artificial delay of 8000 milliseconds to
verify independent dashboard rendering.

The artificial delay is disabled in production.

### E2E Verification

All three dedicated streaming tests passed:

| Test                                             | Result | Duration |
| ------------------------------------------------ | ------ | -------- |
| Dashboard renders before slow analytics finishes | Passed | 22.9s    |
| Valid analytics for a new user                   | Passed | 14.7s    |
| Refresh preserves selected tab                   | Passed | 24.2s    |

Total suite duration: approximately 1.5 minutes.

The streaming test verifies that the dashboard tabs remain
interactive while the analytics section is loading.

These durations represent complete E2E test execution,
not dashboard rendering latency benchmarks.

### Limitations

- Authentication must complete before the authenticated shell renders.
- Analytics represent a server-rendered snapshot and can be refreshed.
- Production streaming behaviour has not yet been independently verified.
- Comparative rendering latency benchmarks have not been recorded.

## Advanced Next.js Caching and Routing

### Parallel and Intercepting Routes

Task titles on the dashboard link to:

`/dashboard/prisma/tasks/[taskId]`

- Client-side navigation opens task details in an intercepted modal.
- The dashboard remains mounted behind the modal.
- Direct navigation and browser refresh render a standalone details page.
- The modal supports a Close button, Escape, and browser history.
- Shared task detail components are reused by both routes.

### Task Detail Security

- Task details are fetched through the authenticated Express API.
- The API enforces task ownership and administrator permissions.
- Authentication cookies are forwarded by the server-side loader.
- Private task detail requests use `cache: "no-store"`.
- React `cache()` provides request-scoped memoization.

### Next.js Cache Demonstration

Open `/dashboard/cache-demo` to explore Cache Components.

The demonstration uses:

- `use cache` for reusable server-side content.
- `cacheLife("minutes")` to configure cache lifetime.
- `cacheTag()` to associate cached data with a tag.
- `revalidateTag(tag, "max")` for stale-while-revalidate.
- `updateTag()` for immediate cache expiration.

The cached content contains only non-sensitive application information.
Shared cache invalidation is restricted to administrators.

### Caching Layers

| Layer                    | Responsibility               |
| ------------------------ | ---------------------------- |
| Next.js Router Cache     | Client-side route navigation |
| React cache              | Request-scoped memoization   |
| Next.js Cache Components | Reusable server-side content |
| TanStack Query           | Client-side task data        |
| Redis                    | Backend task summary caching |
| PostgreSQL               | Persistent application data  |

### Testing

Run the dedicated routing tests:

    pnpm --filter web exec playwright test e2e/task-details.spec.ts --workers=1

The tests cover modal navigation, closing the modal, Escape,
browser history, standalone rendering after refresh, and
unauthenticated access protection.

Manual routing checks passed. All six routing tests passed across
separate test runs. A clean full-suite run and production-mode cache
verification are required for final validation.
