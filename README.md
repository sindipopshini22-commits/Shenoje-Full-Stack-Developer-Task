# Shënime Takimesh — Mission Brief

## 1. Mission Objective

Deliver a production-quality local full-stack meeting-notes application with PostgreSQL, Express, React, and Tailwind CSS.

Mission scope:

- Preserve ownership and shared-reader permissions.
- Enforce trash, restore, and permanent-delete behavior.
- Return controlled Albanian JSON API errors.
- Provide a responsive implementation based on `design/mockup.html`.
- Produce verifiable automated test evidence.
- Maintain disciplined commit history and submission documentation.

## 2. Operational Status

| Control | Status |
|---|---|
| PostgreSQL seed data | Ready |
| Express API | Implemented |
| Zod validation | Implemented |
| React routing | Implemented |
| Mockup frontend | Implemented |
| Markdown rendering | Implemented safely |
| Unsaved-change protection | Implemented |
| Node API tests | 9 passing |
| Frontend production build | Passing |

## 3. Environment & Deployment

### Prerequisites

- Node.js 20+
- Docker, or PostgreSQL 14+
- A modern browser

### Start mission stack

```bash
# Terminal 1 — PostgreSQL
cd /path/to/Shenoje-fullstack-dev-task
docker compose up -d

# Terminal 2 — Backend
cd backend
cp .env.example .env
npm install
npm run dev

# Terminal 3 — Frontend
cd frontend
npm install
npm run dev
```

Primary URLs:

- Frontend: `http://localhost:5173`
- API health: `http://localhost:4000/api/health`
- API users: `http://localhost:4000/api/users`

Docker Compose alternative for older installations:

```bash
docker-compose up -d
docker-compose down -v
docker-compose up -d
```

Reset the database completely:

```bash
docker compose down -v
docker compose up -d
```

PostgreSQL without Docker:

1. Create an empty PostgreSQL database.
2. Execute `db/01_schema.sql`.
3. Execute `db/02_seed.sql`.
4. Set `DATABASE_URL` in `backend/.env`.

## 4. Architecture

```text
Browser / React / Tailwind
          |
     Vite proxy
          |
 Express API middleware
          |
 PostgreSQL with pg
```

Authorisation is fake identity authentication: the frontend sends `X-User-Id`, and the backend validates that the user exists.

## 5. Execution Rules

### Ownership

- Owners may read, edit, and trash their own active notes.
- Shared users may read only shared active notes.
- Shared users receive `403` when attempting owner operations.
- Invisible notes receive `404`.

### Trash Operations

- Trashed notes disappear from owner and shared lists.
- Restore removes the trash row and restores visibility everywhere.
- Permanent deletion requires an existing trash row.
- Permanent deletion cascades to trash and share records.

### API Contract

Success:

```json
{ "success": true }
```

Failure:

```json
{
  "success": false,
  "message": "Shënimi nuk u gjet."
}
```

Status codes:

| Code | Meaning |
|---|---|
| 400 | Invalid ID, malformed JSON, or invalid payload |
| 401 | Missing or unknown user |
| 403 | Operation forbidden for a shared reader |
| 404 | Invisible, missing, unknown, or untrashed route/resource |
| 500 | Unexpected server failure; real error remains server-side |

## 6. Frontend Execution

Implemented routes:

| Route | Mission view |
|---|---|
| `/` | Owned notes |
| `/shared` | Notes shared with the selected user |
| `/trash` | Owner trash |
| `/notes/:id` | Owner editor or shared read-only detail |

Required interaction controls:

- User picker.
- Title search.
- Owner save and trash controls.
- Markdown write/preview tabs.
- Shared-read-only banner.
- Restore and permanent-delete confirmation.
- Unsaved-change browser and navigation warnings.
- Loading, empty, and API error states.
- 375px mobile layout support.

## 7. Verification Standard

Run backend tests:

```bash
cd backend
npm test
```

Run frontend build:

```bash
cd frontend
npm run build
```

Automated coverage includes:

- Missing and unknown user authentication.
- Shared-note `403` editing.
- Unshared-note `404` reading.
- Trash hide and restore visibility behavior.
- Malformed JSON `400` handling.
- Invalid ID `400` handling.
- Unknown `/api/*` route `404` handling.

Direct API smoke checks should use `X-User-Id` with users `1`, `3`, `4`, or `5`.

## 8. Libraries & Rationale

| Library | Mission reason |
|---|---|
| React 19 | Component-based UI |
| Tailwind CSS 4 | Mockup-aligned responsive styling |
| Vite | Fast development and production build |
| React Router | Refreshable and back-button-compatible URLs |
| Express 5 | Backend routing and middleware |
| `pg` | Direct parameterized PostgreSQL access |
| Zod | Strict input and route-ID validation |
| `node:test` | Required native Node testing framework |
| `react-markdown` | Safe Markdown rendering from user content |
| `remark-gfm` | Tables, task lists, and GFM seed-note support |

No ORM or query builder is used.

## 9. Decisions, Trade-offs & Future Orders

Decision: use the supplied mockup as visual guidance rather than copying static markup. The mockup color tokens, `600px` desktop shell, `240px` sidebar, grid breakpoints, buttons, and state cards are retained.

Decision: use local storage for the selected fake user to preserve identity across refreshes.

Decision: use React Markdown rather than raw HTML, protecting user-supplied script-like content.

Decision: keep bulk selection optional and delay it to protect required correctness delivery.

Next priority with additional time:

1. Bulk trash restore/delete operations.
2. Vitest and Testing Library frontend coverage.
3. Keyboard and screen-reader accessibility improvements.
4. Database and API mutation test isolation.
5. 2–3 minute narrated screen recording with route and action walkthrough.

## 10. Time & Effort

Estimated implementation and verification time: 4–6 hours.

Measured workstreams:

- Repository and requirement analysis.
- Database/API architecture.
- Route and validation implementation.
- React routing and state implementation.
- Mockup and responsive styling.
- Automated testing and live API verification.
- Documentation and commit discipline.

## 11. Test Evidence

The final gate passed:

- 9/9 backend tests.
- Frontend production build.
- Live user-matrix checks.
- Live trash hide/restore round trip.
- Live invalid JSON, invalid ID, validation, and unknown-route checks.

## 12. Screen Recording

A 2–3 minute walkthrough asset is the remaining presentation deliverable. The walkthrough should show:

1. Starting the app and switching users.
2. Searching owned notes.
3. Opening and editing an owned note.
4. Markdown write/preview behavior.
5. Opening a shared read-only note.
6. Moving a note to trash and restoring it.
7. Confirming permanent deletion.
8. Refreshing or navigating back with browser routes.
