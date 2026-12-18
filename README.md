# Slotly

Online booking for independent professionals: barbers, therapists, tutors, nail artists.
A master publishes services and working hours, clients pick a free slot and book it.

> Status: work in progress. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Tech stack

| Layer     | Tech                                                   |
| --------- | ------------------------------------------------------ |
| Frontend  | Next.js (App Router), React, TypeScript, Tailwind CSS  |
| Backend   | NestJS, TypeScript, REST                               |
| Database  | PostgreSQL, Prisma ORM                                 |
| Auth      | JWT, bcrypt, role-based access (client / master)       |
| Tooling   | npm workspaces, Docker Compose, GitHub Actions         |
| Testing   | Vitest / Jest, Supertest, Playwright                   |

## Project structure

```
slotly/
├── apps/
│   ├── api/        # NestJS REST API
│   └── web/        # Next.js frontend (coming soon)
├── docs/           # roadmap and architecture notes
└── docker-compose.yml
```

## Getting started

Requirements: Node.js 22+, Docker.

```bash
# 1. install dependencies
npm install

# 2. start PostgreSQL
cp .env.example .env
npm run db:up

# 3. apply database migrations
npm run db:migrate --workspace=api

# 4. run the API in watch mode
npm run dev:api
```

The API is served at http://localhost:4000/api. Health check: `GET /api/health`.

## Tests

```bash
npm test                                # unit tests
npm run test:e2e --workspace=api        # e2e tests (needs the database running)
```
