
# Stage 1: Build the application
FROM node:22-bookworm-slim AS build

WORKDIR /app

# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

RUN corepack enable

COPY . .

# Install development and production dependencies
RUN pnpm install --frozen-lockfile

# Generate Prisma Client
RUN DATABASE_URL="postgresql://build:build@localhost:5432/task_manager" pnpm --filter @task-manager/api db:generate

# Build shared package before API
RUN pnpm --filter @task-manager/shared build
RUN pnpm --filter @task-manager/api build


# Stage 2: Install production dependencies
FROM node:22-bookworm-slim AS production-deps

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

RUN corepack enable

COPY . .

# Skip lifecycle scripts so the root Husky prepare script doesn't run
RUN pnpm install --prod --frozen-lockfile --filter @task-manager/api... --ignore-scripts

# Rebuild bcrypt, which needs its native installation step
RUN pnpm --filter @task-manager/api rebuild bcrypt


# Stage 3: Production runtime
FROM node:22-bookworm-slim AS runner

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3001

# Copy production dependencies
COPY --from=production-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=production-deps --chown=node:node /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=production-deps --chown=node:node /app/packages/shared/node_modules ./packages/shared/node_modules

# Copy compiled API
COPY --from=build --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist

# Copy shared package
COPY --from=build --chown=node:node /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build --chown=node:node /app/packages/shared/dist ./packages/shared/dist

EXPOSE 3001

# Run as non-root user
USER node

CMD ["node", "apps/api/dist/server.js"]
