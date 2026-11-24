# Telecom Demo Admin Portal

A telecom user administration system built with Next.js and Spring Boot.

> **Demo use only:** This project uses generated sample data and an unauthenticated local API.
> Do not use real customer data or expose the application to the public internet.

## Features

- **Dashboard** - KPI cards and charts showing business metrics
- **Customer Management** - CRUD operations for subscriber accounts
- **Plan Management** - Service plan catalog (Basic, Standard, Premium, Unlimited, Family)
- **Device Inventory** - Track devices and SIM cards with assignment status
- **Usage Records** - View call, data, and SMS usage history
- **Support Tickets** - Customer service ticket management

## Tech Stack

**Frontend:**

- Next.js 16 with App Router
- React 19
- Tailwind CSS 4
- shadcn/ui components
- Recharts (via shadcn/ui)
- TypeScript

**Backend:**

- Spring Boot 4.0
- Java 21
- Gradle
- SQLite (auto-seeded with demo data)

## Getting Started

### Prerequisites

- Node.js 22+ (`.nvmrc` pins 22)
- pnpm 10 (`corepack enable` installs the version pinned in `package.json`)
- Java 21 (the Gradle wrapper downloads Gradle itself)
- Python 3.10+ with the `venv` module (for the database seeder)

Or open the repo in the dev container (`.devcontainer/`), which installs all of the above,
seeds the database, and installs Playwright's Chromium.

### Setup

```bash
pnpm run setup   # Install deps, create .venv with the seeder dependency, seed the database
```

Use `pnpm run setup`, not `pnpm setup`: `pnpm setup` is a built-in pnpm command that
configures pnpm itself and never runs this project's script.

Or install without seeding:

```bash
pnpm install
```

### Environment variables

Every variable has a default, so none are required. See `.env.example`.

| Variable       | Default                 | Used by                                                             |
| -------------- | ----------------------- | ------------------------------------------------------------------- |
| `BACKEND_URL`  | `http://localhost:8080` | Next.js `/api` proxy, Playwright                                    |
| `FRONTEND_URL` | `http://localhost:3000` | Playwright                                                          |
| `LOG_FORMAT`   | `ecs`                   | Backend console log format (empty = plain text; `logstash`, `gelf`) |

### Database Seeding

The Python seeder (`scripts/seed-database.py`) generates production-like data
(fixed random seed, so every run produces the same data):

| Entity          | Count    |
| --------------- | -------- |
| Plans           | 8        |
| Customers       | 500      |
| Devices         | 600      |
| Usage Records   | ~220,000 |
| Support Tickets | 250      |

```bash
pnpm setup:python   # Create .venv and install the hash-pinned seeder dependency
pnpm setup:db       # Run the seeder (writes backend/app.db)
pnpm reset:db       # Delete backend/app.db and re-seed
```

### Development

Run both frontend and backend:

```bash
pnpm dev
```

- Frontend: http://localhost:3000 (`http://127.0.0.1:3000` also works)
- Backend: http://localhost:8080

Or run separately:

```bash
pnpm dev:frontend   # Frontend only
pnpm dev:backend    # Backend only
```

### Testing

```bash
pnpm test                     # Frontend + backend unit tests
pnpm test:frontend            # Vitest
pnpm test:frontend:coverage   # Vitest with coverage (coverage/)
pnpm test:backend             # Gradle test
pnpm test:backend:coverage    # Gradle test + JaCoCo (backend/build/reports/jacoco/)
pnpm test:e2e                 # Playwright (needs a seeded database and Java)
```

`pnpm test:e2e` starts both dev servers itself, or reuses ones already running locally.
Install the browser once with `pnpm exec playwright install chromium`.

### Linting and formatting

```bash
pnpm lint            # ESLint + TypeScript type check
pnpm lint:backend    # SpotBugs + PMD
pnpm lint:all        # Both
pnpm format:check    # Prettier + Spotless check (what CI runs)
pnpm format          # Apply Prettier + Spotless
pnpm build:backend   # Full Gradle build, including all checks
```

A Husky pre-commit hook formats staged files (Prettier/ESLint, and Spotless for Java), and a
commit-msg hook enforces Conventional Commits (`feat: ...`, `fix(api): ...`).

## Application Pages

| Page      | URL          | Description           |
| --------- | ------------ | --------------------- |
| Dashboard | `/dashboard` | KPIs and charts       |
| Customers | `/customers` | Subscriber management |
| Plans     | `/plans`     | Service plan catalog  |
| Devices   | `/devices`   | Device/SIM inventory  |
| Usage     | `/usage`     | Usage records         |
| Tickets   | `/tickets`   | Support tickets       |

## API Endpoints

| Endpoint           | Methods                | Description          |
| ------------------ | ---------------------- | -------------------- |
| `/api/health`      | GET                    | Health check         |
| `/api/customers`   | GET, POST, PUT, DELETE | Customer CRUD        |
| `/api/plans`       | GET, POST, PUT, DELETE | Plan CRUD            |
| `/api/devices`     | GET, POST, PUT, DELETE | Device CRUD          |
| `/api/usage`       | GET                    | Usage records        |
| `/api/tickets`     | GET, POST, PUT, DELETE | Ticket CRUD          |
| `/api/dashboard/*` | GET                    | Dashboard statistics |

## API Documentation

Start the backend, then open the Swagger UI at
`http://localhost:8080/swagger-ui.html` (OpenAPI JSON at `/v3/api-docs`).

Operational endpoints: `/actuator/health`, `/actuator/info`, `/actuator/metrics`.

Errors are returned as RFC 9457 `application/problem+json` (`title`, `status`, `detail`,
`requestId`, and `errors[]` for field validation failures). Unknown IDs return 404 with an
empty body. Every response carries an
`X-Request-Id` header that also appears in the backend logs.

## Project Structure

```
├── AGENTS.md               # Instructions for coding agents
├── .devcontainer/          # Reproducible dev environment
├── .github/                # CI, Dependabot, templates, CODEOWNERS
├── __tests__/              # Vitest unit tests
├── e2e/                    # Playwright end-to-end and API contract tests
├── app/                    # Next.js pages
│   ├── dashboard/          # Dashboard with KPIs/charts
│   ├── customers/          # Customer management
│   ├── plans/              # Plan management
│   ├── devices/            # Device inventory
│   ├── usage/              # Usage records
│   └── tickets/            # Support tickets
├── backend/                # Spring Boot backend
│   └── src/main/java/com/example/telecom/
│       ├── model/          # JPA entities
│       ├── repository/     # Spring Data repos
│       └── controller/     # REST controllers
├── scripts/                # Utility scripts
│   ├── seed-database.py    # Production-like data seeder
│   └── requirements.txt    # Python dependencies
├── components/             # React components
│   └── ui/                 # shadcn/ui components
├── hooks/                  # Custom React hooks
└── lib/                    # Utilities
```

## License

No open-source license is granted. See `LICENSE`.
