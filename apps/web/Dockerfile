
# Stage 1: Build the Next.js application
FROM node:22-bookworm-slim AS build

WORKDIR /app

ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

RUN corepack enable

# Copy monorepo files
COPY . .

# Install dependencies
RUN pnpm install --frozen-lockfile

# Generate Prisma Client
RUN DATABASE_URL="postgresql://build:build@localhost:5432/task_manager" pnpm --filter web db:generate

# Build shared package first
RUN pnpm --filter @task-manager/shared build

# Build Next.js application
RUN pnpm --filter web build

# Stage 2: Production runtime
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Copy Next.js standalone output
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./

# Copy static assets
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static

# Copy public assets
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public

# Copy generated Prisma Client
COPY --from=build --chown=node:node /app/apps/web/src/generated/prisma ./apps/web/src/generated/prisma

EXPOSE 3000

# Run as non-root user
USER node

# Start Next.js standalone server
WORKDIR /app/apps/web

CMD ["node", "server.js"]
