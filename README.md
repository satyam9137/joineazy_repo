# Joineazy · Student, Group & Assignment Management

A role-based full-stack app where **students form groups and confirm assignment submissions**, and **professors post assignments and track every group's progress** from one dashboard.

| | |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router, Recharts |
| Backend | Node.js, Express, PostgreSQL (`pg`), Zod, JWT, bcrypt |
| Infra | Docker + Docker Compose, Vercel/Netlify (web), Render (API + DB) |

- **Live app:** `<add your Vercel/Netlify URL>`
- **Demo video:** `<add link>`
- **Demo logins** (seeded, password `password123`): student `aarav@joineazy.test`, professor `prof@joineazy.test`

---

## 1. What's implemented

**Student**
- Register / log in (JWT).
- Create a group; add members by **student email or student ID**; remove members; leave group (ownership transfers automatically).
- See every assignment that applies to them, with deadline status and the OneDrive link.
- **Two-step submission confirmation**: "Yes, I have submitted" → "Confirm submission".
- Visual progress: a personal progress bar, plus a *segmented member bar* per assignment (one segment per teammate; fills as each confirms) and a group-level progress summary.

**Professor (admin)**
- Create, edit, view and delete assignments (title, description, due date, OneDrive link).
- Assign to **all groups** or **specific groups**.
- Track **group-wise** (expand a group to see members) and **student-wise** (searchable list) confirmations.
- Analytics: totals, completion % per assignment (bar chart), group status split (donut), group performance ranking, and students not yet in a group.

## 2. Run it

### Option A: Docker (one command)
```bash
docker compose up --build
```
Open **http://localhost:8080** (API on `:4000`). Demo data is seeded automatically.

### Option B: Local dev
Requires Node 18+ and a running PostgreSQL.
```bash
# 1. database
createdb joineazy            # or: docker run -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=joineazy postgres:16-alpine

# 2. backend
cd backend
cp .env.example .env         # adjust DATABASE_URL / JWT_SECRET
npm install
npm run seed                 # creates tables + demo data (seed:reset to wipe and reseed)
npm run dev                  # http://localhost:4000

# 3. frontend (new terminal)
cd frontend
npm install
npm run dev                  # http://localhost:5173  (proxies /api to :4000)
```
The schema is created automatically every time the API boots, so `npm run migrate` is only needed if you want to run it by hand.

**Professor sign-up** requires the access code from `ADMIN_INVITE_CODE` (default `JOINEAZY-PROF`).

## 3. Architecture

```
┌─────────────────────┐   HTTPS + JWT    ┌──────────────────────────┐        ┌──────────────┐
│ React SPA (Vite)    │ ───────────────► │ Express API              │ ─────► │ PostgreSQL   │
│ Vercel / Netlify    │ ◄─────────────── │ Render (Docker)          │ ◄───── │ (managed)    │
│ Tailwind, Recharts  │      JSON        │ routes → services → pg   │  SQL   │ tables + view│
└─────────────────────┘                  └──────────────────────────┘        └──────────────┘
```

**Request flow:** `fetch` (token from localStorage) → `helmet`/`cors`/rate limit → `requireAuth` (verifies JWT, loads user) → `requireRole` → Zod validation → route handler (SQL, transactions where several writes must succeed together) → JSON.

```
backend/src
  config.js            env parsing, fails fast if JWT_SECRET missing in production
  db/                  pool + tx helper, schema.sql (idempotent), migrate, seed
  middleware/          auth (JWT + roles), validate (Zod), error (uniform JSON errors)
  routes/              auth, groups, assignments, analytics
  services/            groupService (shared group + progress queries)
frontend/src
  api/client.js        fetch wrapper, token storage, 401 handling
  context/             Auth, Toast
  components/          Layout (sidebar / bottom nav), Progress bars, SubmitConfirm, ui kit
  pages/               Login, Register, student/*, admin/*
```

## 4. Database

```mermaid
erDiagram
  USERS ||--o{ GROUPS : "owns"
  USERS ||--o| GROUP_MEMBERS : "belongs to (max 1 group)"
  GROUPS ||--|{ GROUP_MEMBERS : "has"
  USERS ||--o{ ASSIGNMENTS : "creates (professor)"
  ASSIGNMENTS ||--o{ ASSIGNMENT_GROUPS : "targets (when assign_to = groups)"
  GROUPS ||--o{ ASSIGNMENT_GROUPS : "receives"
  ASSIGNMENTS ||--o{ SUBMISSIONS : "confirmed by"
  USERS ||--o{ SUBMISSIONS : "confirms"

  USERS { int id PK  text name  text email UK  text student_id UK  text password_hash  text role "student|admin" }
  GROUPS { int id PK  text name  int owner_id FK }
  GROUP_MEMBERS { int group_id FK  int user_id FK,UK  timestamptz joined_at }
  ASSIGNMENTS { int id PK  text title  text description  timestamptz due_date  text onedrive_link  text assign_to "all|groups"  int created_by FK }
  ASSIGNMENT_GROUPS { int assignment_id FK  int group_id FK }
  SUBMISSIONS { int id PK  int assignment_id FK  int user_id FK  timestamptz confirmed_at }
```

Key constraints: `group_members.user_id` is unique (one group per student); `submissions(assignment_id, user_id)` is unique (confirm once); all child tables cascade on delete.

`assignment_group_progress` is a SQL **view** that returns `members` and `confirmed` for every (assignment, group) pair that applies. The student list, professor list, detail pages and analytics all read from it, so progress is defined in exactly one place.

## 5. API

All routes are under `/api`. Send `Authorization: Bearer <token>`. Errors are `{ "error": "message", "fields"?: { field: "message" } }`.

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/health` | public | Liveness + DB check |
| POST | `/auth/register` | public | `{name,email,password,role,studentId?|adminCode?}` → `{token,user}` |
| POST | `/auth/login` | public | `{email,password}` → `{token,user}` |
| GET | `/auth/me` | any | Current user |
| GET | `/groups/me` | student | Own group, members, progress |
| POST | `/groups` | student | `{name}` create group (caller becomes owner) |
| POST | `/groups/me/members` | student (owner) | `{identifier}` add by email or student ID |
| DELETE | `/groups/me/members/:userId` | student (owner) | Remove a member |
| POST | `/groups/me/leave` | student | Leave (owner passes on; empty group is deleted) |
| GET | `/groups` | admin | All groups with members + progress |
| GET | `/assignments` | any | Student: applicable assignments + group/self progress. Admin: all + stats |
| GET | `/assignments/:id` | any | Detail with per-group, per-student confirmation state |
| POST | `/assignments` | admin | `{title,description,dueDate,oneDriveLink,assignTo,groupIds}` |
| PUT | `/assignments/:id` | admin | Replace fields and targets |
| DELETE | `/assignments/:id` | admin | Delete (cascades confirmations) |
| POST | `/assignments/:id/confirm/request` | student | **Step 1** → `{token}` (valid 2 min) |
| POST | `/assignments/:id/confirm` | student | **Step 2** `{token}` → stores confirmation |
| GET | `/analytics/overview` | admin | Totals, completion, per-assignment %, group ranking |

## 6. Design decisions

- **Confirmation is per student, group status is derived.** Each student confirms for themselves; a group is "complete" when every member has. This gives group-wise *and* student-wise tracking from one table, and a meaningful progress bar, without a second source of truth that could disagree.
- **Two-step confirmation is enforced on the server**, not just in the UI. Step 1 issues a 2-minute, single-purpose JWT bound to the user and assignment; step 2 must present it. Scripted or accidental one-shot calls can't record a confirmation.
- **One group per student** (DB-level unique) and **groups are created by students**, as in the brief. Members are added directly by the owner (email or ID) instead of an invitation inbox; this keeps the flow to one step and can be extended with accept/decline later.
- **Targeting:** `assign_to = 'all'` includes groups created *after* the assignment; `'groups'` uses a join table.
- **Security:** bcrypt hashes, JWT checked on every request *and* user re-loaded from DB (deleted users lose access immediately), role guards per route, Zod validation, `helmet`, CORS allow-list, auth rate limiting, parameterised SQL only. Professor registration is gated by an access code.
- **Frontend:** mobile-first. Sidebar on desktop, bottom tab bar on phones; modals become bottom sheets; keyboard focus rings, ARIA progressbars and `prefers-reduced-motion` are respected. Admin pages are lazy-loaded so students don't download the chart library.
- **Idempotent schema on boot** (`CREATE … IF NOT EXISTS`) keeps deployment to a single container with no separate migration step; for a larger team I'd switch to versioned migrations.

## 7. Deployment

**Backend + DB → Render** (free tier works)
1. Push this repo to GitHub → Render → *New → Blueprint* → select the repo (uses `render.yaml`).
2. After the first deploy, set `CORS_ORIGIN` to your frontend URL and redeploy.
3. Note the API URL, e.g. `https://joineazy-api.onrender.com`.

**Frontend → Vercel** (or Netlify)
1. Import the repo, set **Root Directory** to `frontend`.
2. Add env var `VITE_API_URL=https://joineazy-api.onrender.com/api`.
3. Deploy. `vercel.json` / `netlify.toml` already handle SPA routing.

Set `AUTO_SEED=false` once you no longer want demo data.

## 8. Possible next steps
Invitation accept/decline, email notifications for deadlines, CSV export of confirmations, automated API tests, versioned migrations.
