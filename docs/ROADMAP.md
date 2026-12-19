# Roadmap

## Day 1: Foundation
- [x] Monorepo with npm workspaces
- [x] PostgreSQL in Docker Compose
- [x] NestJS API skeleton, config, validation, health check
- [x] Prisma schema: users, masters, services, working hours, bookings
- [x] First migration

## Day 2: Authentication
- [x] Register / login with email and password (bcrypt)
- [x] JWT access tokens, `@CurrentUser()` decorator
- [x] Roles: CLIENT, MASTER; `RolesGuard`
- [x] e2e tests for auth

## Day 3: Masters and services
- [x] Master profile: create, update, public page by slug
- [x] Services CRUD (name, duration, price)
- [x] Weekly working hours
- [x] Search and pagination of masters

## Day 4: Slots and bookings (core logic)
- [x] Free slot calculation from working hours, bookings and service duration
- [x] Booking creation in a transaction, protection from double booking
- [x] Cancel booking, booking statuses
- [x] Unit tests for slot calculation

## Day 5: Frontend basics
- [x] Next.js app, Tailwind, layout
- [x] Sign up / sign in pages
- [x] Masters catalog with search

## Day 6: Booking flow in the frontend
- [ ] Master page with a slot picker
- [ ] Booking confirmation
- [ ] Client dashboard: my bookings, cancel

## Day 7: Master dashboard and production
- [ ] Master dashboard: schedule, services, working hours
- [ ] Email reminders
- [ ] GitHub Actions CI: lint, tests, build
- [ ] Playwright smoke test
- [x] Deployment setup: Render blueprint, Neon, Vercel ([guide](DEPLOYMENT.md))
- [ ] Live demo link in the README
