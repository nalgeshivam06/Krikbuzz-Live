# Krikbuzz Live 🏏

A real-time cricket match centre with live scoring, ball-by-ball updates, AI-assisted match Q&A and innings recaps, win-probability insights, fan predictions, leaderboard, and moderated fan chat.

> **Demo disclaimer:** The `demo` match is simulated for demonstration. It is not an official live-data feed and should not be presented as real-world match data.

## Features and implementation status

Status below describes what is present in the current repository; it is not a claim that every feature has been independently end-to-end tested in production.

| Feature | Status | Notes |
| --- | --- | --- |
| Live match centre and scoreboard | Implemented | Match details, innings score, overs, run rate, target and current players are exposed by the API. |
| Ball-by-ball feed | Implemented | Deliveries are persisted and can be streamed to subscribed WebSocket clients. |
| Demo match simulator | Implemented | Backend generates a demo delivery on a 3-second interval when enabled; completed demo cycles are reset. |
| Authentication | Implemented | Registration/login, bcrypt password hashing and JWT-protected routes. |
| Win-probability predictions | Implemented | Latest prediction and prediction history endpoints. |
| Fan predictions | Implemented | Authenticated users submit a prediction and can retrieve their own entry. |
| Leaderboard | Implemented | Public leaderboard endpoint; match-specific leaderboard is also available. |
| Fan chat | Implemented | Persisted chat history; sending requires JWT and applies rate limiting/moderation. |
| Ask the Match | Implemented | Uses match context and Gemini when available; local match-data fallback is used for Gemini quota/rate-limit unavailability. |
| Ball commentary and innings recap | Implemented | Gemini generation with deterministic local fallback for quota/rate-limit unavailability. |
| Cross-instance WebSocket fan-out | Optional | Redis Pub/Sub integration is enabled only when `REDIS_URL` is configured. |
| Production live cricket data provider | Not included | The demo simulator is synthetic; no official score provider is claimed. |

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas, Mongoose |
| Realtime | WebSocket (`ws`), optional Redis Pub/Sub |
| AI | Google Gemini via `@google/genai`, with local fallbacks |
| Authentication | JWT, bcryptjs |

## Architecture overview

The application currently uses a modular Express backend and a React single-page frontend. See [ARCHITECTURE.md](./ARCHITECTURE.md) for the component diagram, data model, request/event flows, and trade-offs.

## Prerequisites

- Node.js 22 or later (Node 22 is used by the CI workflow)
- npm
- MongoDB Atlas connection string or compatible MongoDB deployment
- Google Gemini API key (optional for local fallback behavior; required for Gemini-generated responses)
- Redis/Valkey URL (optional; only needed for cross-instance Pub/Sub)

## Run locally

Open two terminals from the repository root.

### 1. Configure and start the backend

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` and set your own values:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>/<database>
JWT_SECRET=replace-with-a-long-random-secret
GEMINI_API_KEY=your-gemini-api-key
# Optional: enables cross-instance WebSocket event fan-out
REDIS_URL=
SIMULATOR_ENABLED=true
```

Never commit `.env`, real API keys, database credentials, or JWT secrets. The committed `server/.env.example` contains placeholders only.

Start the API and WebSocket server:

```powershell
npm run dev
```

The backend listens on `http://localhost:5000` by default. Health check:

```text
GET http://localhost:5000/api/health
```

### 2. Start the frontend

In a second terminal, from the repository root:

```powershell
cd client
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The Vite development server proxies API and WebSocket requests to the backend.

### 3. Create a demo account

There are no committed public test credentials or seeded demo-user passwords. Register your own account through the app's registration screen, then sign in. This avoids publishing a shared password in the repository.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | HTTP server port; defaults to `5000` locally. Hosting platforms may provide this automatically. |
| `MONGO_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Secret used to sign/verify authentication tokens. Use a long, unique value. |
| `GEMINI_API_KEY` | No | Enables Gemini-powered Q&A, commentary, recap and moderation. Local fallbacks cover Gemini quota/rate-limit unavailability; other provider errors may still fail a request. |
| `REDIS_URL` | No | Redis/Valkey connection for cross-instance WebSocket Pub/Sub. |
| `SIMULATOR_ENABLED` | No | Set to `false` to disable the simulator on an instance; otherwise it starts after database initialization. In a multi-instance deployment, enable it on exactly one instance. |

## API reference

All HTTP routes are mounted under `/api`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Service health |
| GET | `/matches` | Public | List matches |
| GET | `/matches/:id` | Public | Match details |
| GET | `/matches/:id/scoreboard` | Public | Match scoreboard |
| GET | `/matches/:id/balls` | Public | Ball-by-ball history |
| GET | `/matches/:id/summary` | Public | Stored innings summaries |
| POST | `/matches/:id/predictions` | JWT | Submit an over prediction |
| POST | `/matches/:id/simulate` | Admin JWT | Generate a delivery manually |
| GET | `/matches/:id/chat` | Public | Match chat history |
| POST | `/matches/:id/chat` | JWT | Send a match chat message (rate-limited and moderated) |
| POST | `/matches/:id/ask` | Public | Ask a question about the match |
| GET | `/matches/:id/leaderboard` | Public | Match-specific leaderboard |
| GET | `/predictions/:matchId` | Public | Latest win-probability prediction |
| GET | `/predictions/:matchId/history` | Public | Prediction history |
| POST | `/predictions/:matchId/fan` | JWT | Submit a fan prediction |
| GET | `/predictions/:matchId/fan` | JWT | Get the signed-in user's fan prediction |
| POST | `/ai/:matchId/ask` | Public | Ask the Match endpoint |
| GET | `/chat/:matchId` | Public | Chat history |
| POST | `/chat/:matchId` | JWT | Send a chat message |
| POST | `/auth/register` | Public | Register |
| POST | `/auth/signup` | Public | Registration alias |
| POST | `/auth/login` | Public | Login |
| GET | `/auth/me` | JWT | Current authenticated user |
| GET | `/leaderboard` | Public | Global leaderboard |

Protected endpoints expect:

```text
Authorization: Bearer <JWT>
```

For chat, send a JSON body containing a `message` string. The authenticated username is derived from the JWT.

## WebSocket

Connect to the backend WebSocket endpoint with a match ID and optional sequence cursor:

```text
ws://localhost:5000/ws?matchId=demo&since=0
```

Use `wss://` when the application is served over HTTPS. The `since` parameter lets a client resume from a known delivery sequence. The demo simulator's match ID is **`demo`**.

When `REDIS_URL` is configured, backend instances use Redis Pub/Sub for cross-instance match-event fan-out. In a multi-instance deployment, set `SIMULATOR_ENABLED=true` on exactly one instance and `false` on the others to avoid duplicate demo generators.

## AI usage log

| AI capability | Input/context | Output/use | Fallback and safeguards |
| --- | --- | --- | --- |
| Ask the Match | User question plus server-built match context | Concise answer grounded in supplied match data | Prompt instructs the model not to invent match facts; local match-data response is used when Gemini is unavailable due to quota/rate limiting. |
| Ball commentary | Structured delivery facts (innings, over, batter, bowler, runs, extras, wicket) | One short commentary line | Deterministic delivery-based commentary fallback for Gemini quota/rate-limit unavailability. |
| Innings recap | Verified innings totals, batting/bowling highlights and key moments | Narrative plus three highlights | Deterministic statistics-based recap; result records whether it was generated by Gemini or local logic. |
| Chat moderation | User-submitted message | Approve/reject decision and reason | Conservative local pattern checks when Gemini is unavailable due to quota/rate limiting. Chat also requires authentication and is rate-limited. |

The AI is an assistive layer, not the source of truth for scores. Match facts come from application data. Gemini usage depends on API-key configuration, model availability and provider quotas; AI output may therefore use local fallback logic.

## Quality checks

The repository's GitHub Actions CI workflow runs on pushes and pull requests targeting `main`. It installs frontend and backend dependencies, runs the frontend production build, and runs backend tests.

Run the same checks locally:

```bash
# Frontend
cd client
npm ci
npm run lint
npm run build

# Backend (from repository root, in another terminal)
cd server
npm ci
npm test
```

**Latest checked CI status:** the workflow run associated with commit `46d1221` completed successfully. This verifies the configured build/test jobs; it does not replace manual end-to-end testing of the deployed app.

## Security notes

- Keep real `.env` files out of version control.
- Use strong, private values for `JWT_SECRET` and database credentials.
- Never expose `GEMINI_API_KEY` in frontend code.
- Restrict MongoDB network access to the required hosts.
- Chat creation requires authentication and applies server-side rate limiting and moderation.
- Do not use shared demo passwords; create a separate account for each tester.

## Demo notes

The backend creates/ensures the `demo` match after connecting to MongoDB and starts its simulator unless `SIMULATOR_ENABLED=false`. The simulator generates synthetic deliveries approximately every three seconds and resets the demo match after a completed cycle. It is intended for a continuously demonstrable experience, not official live cricket scoring.

---

Built for the Open India Hackathon. Every ball. Every moment. Every insight.
