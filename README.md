# Competition Teammate Finder (DevMatch AI)

A full-stack competition team-formation platform designed to help hackathon and competition participants find **complementary, credible, and available** teammates through explainable, team-aware recommendations.

> Find people who *complete* your team, not people who look like you.

---

## Current Status

This repository is a **working full-stack prototype on the way to a production-oriented MVP**. Phase 0 (cleanup) is complete; Phase 1 (competition core) is in progress.

### Demo video

> 🎬 **Demo video:** _coming soon — link will be added here._ <!-- TODO: replace with demo video URL -->

### What works today

* **Accounts**: signup, login and current-user lookup with JWT + bcrypt.
* **Profiles**: skills, interests, availability, experience level, optional AI-generated summary.
* **Baseline matching**: cosine-similarity teammate suggestions (`GET /api/match/find`).
* **Competitions**:
  * Admins create, edit and move competitions through a status lifecycle (`DRAFT → PENDING → APPROVED → ACTIVE → COMPLETED → ARCHIVED`).
  * Normal users only see `APPROVED` / `ACTIVE` competitions, both in the list and on `GET /api/competitions/:id` (any other status returns 404). Admins see every status.
  * Users join and leave competitions from the **Competitions** page (`/competitions`), via `POST` / `DELETE /api/competitions/:id/join`. Joining is idempotent and only allowed for `APPROVED` / `ACTIVE` competitions. Leaving is refused while you are on a team for that competition.
* **Teams**: create teams, add/remove members, delete teams. A team linked to a competition (`competitionId`) only accepts members who joined that competition and can never exceed the competition's `maxTeamSize`.
* **Realtime chat (Socket.io)**:
  * Sockets must authenticate with a JWT in the handshake.
  * Only team members can join a team room or send to it. The sender is always taken from the authenticated socket, never from the client.
  * Messages must be 1–2000 characters.
  * Removed members (and everyone in a deleted team) are evicted from the room immediately.
* **AI helpers**: team-role suggestions with a deterministic fallback when no API key is configured.

### Run it locally (short version)

1. Start the database with `docker compose up -d --wait` (or use your own PostgreSQL), then `cp backend/.env.example backend/.env` (see [Quick Start](#quick-start--local-setup) below).
2. `cd backend && npm install && npm run prisma:generate && npm run prisma:push && npm run seed && npm run dev`
3. In another terminal: `cd frontend && npm install && npm run dev`, then open `http://localhost:3000`.
4. Log in with a seeded demo account (see [Demo accounts](#demo-accounts)).

#### Demo accounts

`npm run seed` creates a demo-ready database and prints these logins. It is safe to re-run: it restores the seeded accounts (name, role, password, profile) and the competitions' details and statuses, but it does not remove teams, memberships or messages created since. For a clean demo state use `npm run db:reset`, which wipes the database and re-seeds it. The seed only runs against a local database (`localhost`/`127.0.0.1`) unless you set `ALLOW_DEMO_SEED=1`.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `password123` |
| User | `alice@example.com`, `bob@example.com`, `carol@example.com`, `david@example.com` | `password123` |

> ⚠️ These passwords are **demo-only** fake values for a local database. Never use them anywhere else.

The seed also creates 3 competitions: *Smart Campus Hackathon 2027* (`ACTIVE`), *AI for Good Challenge* (`APPROVED`) and *Green Tech Pair Ideathon* (`DRAFT`, teams of up to 2, hidden from users until the admin approves it). It creates no teams.

Run the tests with `cd backend && npm test` (Node's built-in `node:test`; no database needed).

### Future work

Everything not listed above is planned, not implemented. Planned work includes:
* team requirements and invitations
* the team-aware v2 matcher with explanations
* recommendation feedback tracking
* the moderation and safety layer
* email verification and password reset
* AI cost controls
* the Redis socket adapter

See:
* [`DEVELOPMENT_PLAN.md`](DEVELOPMENT_PLAN.md): phase-by-phase checklist.
* [`Competition_Teammate_Finder_Revised_Master_Plan.pdf`](Competition_Teammate_Finder_Revised_Master_Plan.pdf): full product specification.
* [`CLAUDE.md`](CLAUDE.md): project state, technical debt and execution rules.

---

## Screenshots

Captured from a local run with the seeded demo data (`npm run db:reset`).

| | |
|---|---|
| **Teammate matches** (dashboard, ranked by match score) | **Profile with AI summary** |
| ![Dashboard with ranked teammate matches](docs/screenshots/01-dashboard-matches.png) | ![Profile page with AI profile summary](docs/screenshots/02-profile-ai-summary.png) |
| **Competitions** (join/leave; only approved competitions are listed) | **Team room** for a competition team |
| ![Competitions page with joined competition](docs/screenshots/03-competitions.png) | ![Team collaboration room](docs/screenshots/04-team-room.png) |
| **Live chat** between two users (Socket.io) | **AI team suggestions** |
| ![Live team chat between Alice and Bob](docs/screenshots/05-live-chat.png) | ![AI Suggestion Hub with suggested team roles](docs/screenshots/06-ai-team-suggestions.png) |

---

## Tech Stack

### Currently Implemented
| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript 6 + Vite 8 + Tailwind CSS v4 + Zustand 5 + Framer Motion |
| Backend | Node.js + Express 4 |
| Database | PostgreSQL + Prisma ORM 5 |
| Auth | JWT (`jsonwebtoken`) + Password Hashing (`bcryptjs`) |
| Realtime | Socket.io 4 (single-instance server) |
| AI | OpenAI (`gpt-3.5-turbo`) + OpenRouter (`meta-llama/llama-3.1-8b-instruct:free`) |
| Matching | Cosine similarity baseline algorithm (skills 50%, interests 25%, competitions 25%) |

### Planned / Future Roadmap
| Layer | Technology / Feature |
|---|---|
| Domain Models | TeamRequirement, TeamInvite, Recommendation, Moderation (Competition & CompetitionMember already exist) |
| Matching v2 | Team-aware cold-start matcher with role complementarity & score versioning |
| Auth Hardening | Email verification tokens, password reset workflow, cookie-based sessions, rate limiting |
| Realtime Scaling | Redis adapter (`@socket.io/redis-adapter`) for multi-instance deployments |
| Safety Layer | Report & block user workflow, moderation queue, invite rate limits |

---

## Quick Start & Local Setup

### Prerequisites
* Node.js (v18+)
* Docker (easy path) **or** your own PostgreSQL 16 database
* OpenAI / OpenRouter API Key (optional; built-in fallbacks are used without one)

### 1. Database (easy path: Docker)
From the repository root:
```bash
docker compose up -d --wait
```
This starts only a local PostgreSQL 16 (`docker-compose.yml`). Its credentials are local-dev values that already match `backend/.env.example`. Stop it with `docker compose down`; add `-v` to also delete the data.

Using your own PostgreSQL instead? Put its URL in `DB_URL` and `DIRECT_URL` in step 2.

### 2. Backend Setup
From the repository root:
```bash
cd backend
cp .env.example .env
npm install
```

With the Docker database, `backend/.env` works as copied. Otherwise edit it (variables come from `backend/.env.example`):

| Variable | Required | Description |
|---|---|---|
| `DB_URL` | Yes | PostgreSQL connection string |
| `DIRECT_URL` | Yes | Same as `DB_URL` for local setups (Prisma reads both) |
| `JWT_SECRET` | Yes | Any long random string |
| `PORT` | No | Backend port (default `5000`) |
| `CORS_ORIGIN` | No | Frontend origin (default `http://localhost:3000`) |
| `OPENAI_API_KEY`, `OPENROUTER_API_KEY` | No | Leave empty to use the built-in AI fallbacks |
| `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL` | No | OpenRouter endpoint and model |

Create the database schema and seed data (the project uses `prisma db push`; there are no migration files):
```bash
npm run prisma:generate
npm run prisma:push
npm run seed
```

Start the backend server:
```bash
npm run dev
# or: npm start
```
Backend runs on `http://localhost:5000`.

### 3. Frontend Setup
In a new terminal:
```bash
cd frontend
npm install
npm run dev
```
Frontend dev server runs on `http://localhost:3000`.

---

## Project Structure

```
competition-teammate-finder/
├── CLAUDE.md                    # Main AI context & handoff documentation
├── README.md                    # Project quick start & state
├── Competition_Teammate_Finder_Revised_Master_Plan.pdf # Master product spec
├── docker-compose.yml           # Local PostgreSQL 16 for development only
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── server.js               # Express + Socket.io entry point
│   ├── middleware/
│   │   ├── auth.js             # JWT authentication middleware
│   │   └── admin.js            # Admin role authorization middleware
│   ├── services/
│   │   └── competition.service.js # Competition domain service & status lifecycle helper
│   ├── prisma/
│   │   ├── schema.prisma       # Prisma data models (User, Profile, Competition, Team, etc.)
│   │   └── seed.js             # Seed database script
│   ├── routes/
│   │   ├── auth.js             # Signup, login, current user endpoints
│   │   ├── competition.js      # Competition CRUD, status lifecycle, join/leave
│   │   ├── profile.js          # Profile lookup, update, summary generation
│   │   ├── match.js            # Baseline similarity matching
│   │   ├── team.js             # Team CRUD & membership operations
│   │   ├── chat.js             # Chat history REST endpoints
│   │   ├── ai.js               # AI team suggestion generator
│   │   └── suggestions.js      # Saved AI suggestions
│   ├── tests/                  # node:test unit tests (matching, competition rules, socket auth)
│   └── utils/
│       ├── matching.js         # Cosine similarity vector matching logic
│       ├── openai.js           # OpenAI & OpenRouter integration
│       └── socketAuth.js       # Socket handshake auth, room membership & message validation helpers
└── frontend/
    ├── package.json
    ├── vite.config.ts          # Vite configuration & proxy routes
    ├── index.html
    └── src/
        ├── App.tsx             # React router & protected route wrappers
        ├── main.tsx
        ├── store/
        │   └── useStore.ts     # Zustand global store & Socket.io client handlers
        ├── components/
        │   ├── Layout.tsx      # Sidebar & top navigation layout
        │   └── ui/             # Reusable UI components (button, card, dialog, input)
        └── pages/
            ├── Landing.tsx     # Public landing page with demo sandbox
            ├── Login.tsx       # Sign in page
            ├── Signup.tsx      # Sign up page
            ├── Dashboard.tsx   # Teammate Finder matching list & profile inspector
            ├── Competitions.tsx # Competition list with join/leave
            ├── Profile.tsx     # User profile page
            ├── Messages.tsx    # Realtime team collaboration channels & chat
            └── Settings.tsx   # Profile editing & AI Suggestion Hub
```

---

## Development & Testing Commands

### Backend Commands
```bash
npm run dev            # Start backend with nodemon
npm start              # Start backend with node
npm run prisma:generate # Generate Prisma client
npm run prisma:push     # Create/update the database schema (prisma db push)
npm run seed           # Seed demo users and competitions (idempotent)
npm run db:reset       # Wipe the database and re-seed it
npm test               # Run unit tests (node:test)
```

### Frontend Commands
```bash
npm run dev            # Start Vite development server
npm run build          # Typecheck & build production bundle
npm run lint           # Run ESLint analysis
npm run preview        # Preview production build locally
```

---

## License
MIT — see `LICENSE` for details.
