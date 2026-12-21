# ADR-002: Database and ORM Selection

**Status:** Accepted  
**Date:** 2026-12-21

## Context

The Task Manager application requires a persistent database to store user accounts, authentication-related information, task records, task completion statuses, and user-task relationships.

The database solution must support:

- Relational data modeling.
- Data integrity and constraints.
- Transactions.
- Efficient querying and pagination.
- Database schema migrations.
- Type-safe database operations.
- Backup and restore capabilities.
- Separate development, staging, and production environments.

The application uses TypeScript and Express.js for backend development.

## Decision

We decided to use PostgreSQL as the relational database and Prisma as the Object-Relational Mapper (ORM).

The database infrastructure is organized as follows:

| Environment    | Database   | Hosting                          |
| -------------- | ---------- | -------------------------------- |
| Development    | PostgreSQL | Local Docker container           |
| CI and testing | PostgreSQL | GitHub Actions service container |
| Staging        | PostgreSQL | Railway                          |
| Production     | PostgreSQL | Render                           |

Prisma is responsible for database schema definitions, migrations, client generation, and type-safe database queries.

All application database operations are managed by the Express backend.

## Database Architecture

```text
Next.js Frontend
       |
       v
Express REST API
       |
       v
Prisma Client
       |
       v
Prisma PostgreSQL Adapter
       |
       v
PostgreSQL Database
```

## Data Model

The application contains two primary business entities:

### User

Stores user information, including:

- Unique user ID.
- Username.
- Email address.
- Hashed password.
- User role.
- Account creation timestamp.

### Task

Stores task information, including:

- Unique task ID.
- Title.
- Description.
- Completion status.
- Associated user ID.
- Creation timestamp.
- Last updated timestamp.

### Relationship

A user can own multiple tasks, while each task belongs to one user.

```text
User (1) -------- (Many) Task
```

PostgreSQL foreign key constraints maintain referential integrity between users and tasks.

## Alternatives Considered

### 1. MongoDB

Advantages:

- Flexible document-based schema.
- Suitable for applications with frequently changing data structures.
- Supports nested document storage.

Disadvantages:

- Less natural fit for the application's relational data model.
- Relational integrity requires a different modeling approach.
- Additional application-level validation may be necessary.

### 2. MySQL

Advantages:

- Mature relational database.
- Supports transactions, indexes, and foreign keys.
- Widely supported by hosting providers.

Disadvantages:

- Switching would introduce unnecessary migration work.
- No significant advantage over PostgreSQL for the current application requirements.

### 3. SQLite

Advantages:

- Lightweight and easy to configure.
- Does not require a separate database server.
- Suitable for prototypes and small local applications.

Disadvantages:

- Limited concurrent write capabilities compared with server-based databases.
- Less suitable for independently deployed application instances.
- Persistent storage management can be challenging on cloud hosting platforms.

### 4. PostgreSQL with Raw SQL

Advantages:

- Complete control over SQL queries.
- No ORM abstraction.
- Flexible query optimization.

Disadvantages:

- Requires more manual query and type management.
- Increased development effort.
- Schema migrations require separate management.
- Greater responsibility for safe parameterized queries.

### 5. PostgreSQL with Prisma

Advantages:

- Type-safe database operations.
- Declarative database schema.
- Automated Prisma Client generation.
- Database migration management.
- Supports relational queries and transactions.
- Integrates with TypeScript.

Disadvantages:

- Additional ORM abstraction and dependency.
- Prisma Client generation is required.
- Complex queries may require raw SQL.
- Connection management requires careful configuration.

## Rationale

PostgreSQL provides reliable relational data storage, ACID transactions, constraints, indexing, and mature backup and recovery tools.

The application's one-to-many relationship between users and tasks is well suited to a relational database.

Prisma improves developer productivity by providing generated TypeScript types, schema-based database modeling, migration management, and a consistent database query interface.

Using PostgreSQL across development, testing, staging, and production reduces database-engine compatibility differences between environments.

## Database Migration Strategy

The project uses Prisma Migrate to manage database schema changes.

During development:

```bash
prisma migrate dev
```

During staging and production deployments:

```bash
prisma migrate deploy
```

Development migrations are generated locally and committed to version control.

Production migrations are applied through a dedicated GitHub Actions workflow.

Database migration history is maintained in the `_prisma_migrations` table.

Production database credentials are managed through secure environment variables and GitHub secrets.

## Backup and Restore Strategy

PostgreSQL native utilities are used for database backup and restoration:

- `pg_dump` — Creates database backups.
- `pg_restore` — Restores custom-format database backups.
- `psql` — Executes SQL queries and verifies database records.

The project has completed a backup and restore exercise involving:

1. Creating a production database backup.
2. Restoring the production schema into a separate staging database.
3. Restoring Prisma migration history.
4. Creating synthetic staging users and tasks.
5. Creating a staging database backup.
6. Deleting selected synthetic records.
7. Restoring the deleted records.
8. Verifying record counts, relationships, and sequence values.

Production user and task records were not copied into staging during this exercise.

The exercise verified selective staging data recovery. A complete production disaster recovery procedure has not yet been tested.

## Security Considerations

- Database credentials must not be committed to Git.
- Passwords are stored as hashes rather than plaintext.
- Database access is managed by the Express backend.
- Separate database environments reduce the risk of accidental production modifications.
- Remote database connections use encrypted transport.
- Database backups must be stored securely outside the repository.
- Application-level authorization must enforce task ownership and user roles.

## Consequences

### Positive Consequences

- Reliable relational data storage.
- Strong data integrity.
- Type-safe database queries.
- Consistent migration management.
- Improved developer productivity.
- Support for transactions and pagination.
- Separate staging and production databases.
- Verified selective backup and restore capabilities.

### Negative Consequences

- Prisma adds an additional dependency and abstraction layer.
- Database migrations must be carefully reviewed before deployment.
- Database connection management requires configuration.
- Free-tier cloud databases have resource and availability limitations.
- Manual backups require operational effort.
- The local staging environment depends on an active Railway SSH tunnel.

## Future Improvements

- Configure automated database backups.
- Establish a backup retention policy.
- Define recovery time and recovery point objectives.
- Perform a complete disaster recovery exercise.
- Improve database performance monitoring.
- Review indexes as the dataset grows.
- Use least-privilege database roles.
- Configure fully verified TLS certificates for remote database connections.
- Deploy a dedicated hosted staging environment.
