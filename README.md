# FestOS — Universal Event Operating System

FestOS enables organizers to create and manage events (starting with college festivals and hackathons) while participants discover events, claim QR passes, and check in at the venue.

## Stack

- **Frontend (`apps/web`)**: React, Vite, TypeScript, Tailwind CSS (Vercel)
- **Backend (`apps/api`)**: Node.js, Express, TypeScript, Prisma (Render)
- **Database**: PostgreSQL (Neon)
- **Shared (`packages/shared`)**: Zod validation schemas and DTO types

## Local Development

1. Configure environment variables:
   - Copy `apps/api/.env.example` to `apps/api/.env` and set `DATABASE_URL` and `JWT_SECRET`.
   - Copy `apps/web/.env.example` to `apps/web/.env` if running against a non-proxied API URL.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Push schema / run migrations and generate Prisma Client:
   ```bash
   npm run prisma:generate --workspace=@festos/api
   npm run prisma:migrate --workspace=@festos/api
   ```
4. Start both API and Web dev servers:
   ```bash
   npm run dev
   ```

## Tests & Typecheck

```bash
npm run typecheck
npm test
npm run build
```

For full PostgreSQL integration tests in `apps/api`, set `TEST_DATABASE_URL` to a disposable PostgreSQL database and run `npm test --workspace=@festos/api`.

## Deployment Targets

- **Neon PostgreSQL**: Provision database and set `DATABASE_URL` in Render.
- **Render (`apps/api`)**:
  - Build command: `npm ci --include=dev && npm run build --workspace=@festos/shared && npm run prisma:generate --workspace=@festos/api && npm run build --workspace=@festos/api && npm run prisma:migrate --workspace=@festos/api`
  - Start command: `npm run start --workspace=@festos/api`
  - Env vars: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` (comma-separated allowed origins including your Vercel domain).
- **Vercel (`apps/web`)**:
  - Root directory: `apps/web` (or monorepo install from root)
  - Build command: `npm run build --workspace=@festos/shared && npm run build --workspace=@festos/web`
  - Output directory: `dist`
  - Env vars: `VITE_API_URL` pointing to your Render API base URL.
