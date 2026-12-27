# Krikbuzz Live 🏏

A real-time cricket match centre with live scoring, ball-by-ball updates, AI-powered match Q&A, win-probability insights, fan predictions, leaderboard, and moderated fan chat.

## Features

- **Live match centre:** scoreboard, innings, overs, run rate, target, runs required, current players, and recent deliveries.
- **Ball-by-ball feed:** delivery events are persisted and streamed to connected clients over WebSockets.
- **Always-live demo:** the `demo-live` match simulator generates a delivery approximately every 3 seconds and resets the demo match for another cycle after completion.
- **AI match assistant:** ask questions about the match using Google Gemini and the server-provided match context.\n- **AI innings recap:** when an innings closes, the backend generates a concise recap with three highlights, stores it in MongoDB, and publishes it over WebSockets. If Gemini is unavailable, a deterministic data-based recap is saved instead.\n- **Horizontal WebSocket fan-out:** optional Redis Pub/Sub broadcasts ball, commentary, prediction, chat, and innings-summary events across backend instances.
- **Win probability:** view the latest match prediction and prediction history.
- **Fan predictions:** signed-in users can predict a match result and earn points for correct predictions.
- **Fan chat:** authenticated messages are persisted, moderated, rate-limited, and broadcast live.
- **Leaderboard:** view users ranked by prediction points.
- **Authentication:** register and sign in with password hashing and JWT-based protected routes.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas, Mongoose |
| Realtime | WebSocket (`ws`), optional Redis Pub/Sub |
| AI | Google Gemini via `@google/genai` |
| Authentication | JWT, bcryptjs |

## Architecture

The application currently uses a modular Node.js/Express backend and a React single-page frontend.

```text
Krikbuzz-Live/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── features/       # Auth, predictions, leaderboard, etc.
│       └── App.jsx
├── server/                 # Express API + WebSocket server
│   └── src/
│       ├── config/         # MongoDB connection
│       ├── middleware/     # Shared middleware
│       └── modules/
│           ├── ai/
│           ├── auth/
│           ├── chat/
│           ├── leaderboard/
│           ├── matches/
│           └── predictions/
└── README.md
```

### Realtime flow

1. The backend connects to MongoDB and initializes the demo matches.
2. The `demo-live` simulator creates a ball event approximately every 3 seconds.
3. The scoring service updates the match and persists the delivery.
4. The WebSocket server broadcasts ball, prediction, and chat events to subscribed clients.
5. The frontend updates the scoreboard, recent deliveries, prediction panel, and fan chat.

## Prerequisites

- Node.js 22 or later
- npm
- A MongoDB Atlas connection string (or a compatible MongoDB deployment)
- A Google Gemini API key for AI Q&A and chat moderation

## Run locally

Open two terminals from the repository root.

### 1. Configure and start the backend

```powershell
cd server
npm install
```

Create a file named `.env` inside the `server/` directory:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>/<database>
JWT_SECRET=replace-with-a-long-random-secret
GEMINI_API_KEY=your-gemini-api-key\n# Optional: enable cross-instance WebSocket event fan-out\nREDIS_URL=redis://localhost:6379\n# Set false on all but one backend instance when running multiple instances\nSIMULATOR_ENABLED=true
```

Replace the placeholders with your own values. Do not commit `.env` or share its secrets.

Start the API and WebSocket server:

```powershell
npm run dev
```

The backend starts on `http://localhost:5000` by default. Its health endpoint is:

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

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

The Vite development server proxies `/api` requests and `/ws` WebSocket connections to the backend on port 5000.

## API overview

All endpoints are served under `/api`.

| Area | Endpoint | Access |
| --- | --- | --- |
| Health | `GET /health` | Public |
| Matches | `GET /matches` | Public |
| Match details | `GET /matches/:matchId` | Public |
| Scoreboard | `GET /matches/:matchId/scoreboard` | Public |
| Ball feed | `GET /matches/:matchId/balls` | Public |
| Register | `POST /auth/register` | Public |
| Login | `POST /auth/login` | Public |
| Current user | `GET /auth/me` | JWT required |
| AI prediction | `GET /predictions/:matchId` | Public |
| Prediction history | `GET /predictions/:matchId/history` | Public |
| Submit fan prediction | `POST /predictions/:matchId/fan` | JWT required |
| Get my fan prediction | `GET /predictions/:matchId/fan` | JWT required |
| Submit over prediction | `POST /matches/:matchId/predictions` | JWT required |
| Chat history | `GET /chat/:matchId` | Public |
| Send chat message | `POST /chat/:matchId` | JWT required; rate-limited and moderated |
| Ask the Match | `POST /ai/:matchId/ask` | Public |
| Leaderboard | `GET /leaderboard` | Public |\n| Innings recaps | `GET /matches/:matchId/summary` | Public |

Protected endpoints expect this request header:

```text
Authorization: Bearer <JWT>
```

For chat, send a JSON body containing a `message` string. The authenticated username is taken from the JWT.

### WebSocket

When `REDIS_URL` is configured, each backend instance subscribes to the shared `krikbuzz:match-events` channel and publishes match events so clients connected to different instances receive the same updates. Use a managed Redis/Valkey service in production. For multiple backend instances, set `SIMULATOR_ENABLED=true` on exactly one instance and `false` on the others to avoid multiple demo generators.\n\nThe frontend connects to the backend WebSocket endpoint using a match ID and an optional sequence cursor:

```text
ws://localhost:5000/ws?matchId=demo-live&since=0
```

Use `wss://` when the application is served over HTTPS. The `since` parameter allows a client to resume from a known ball sequence.

## Frontend quality checks

Run these commands from `client/`:

```bash
npm run lint
npm run build
```

## Security notes

- Keep `.env` out of version control.
- Use a strong, private `JWT_SECRET`.
- Restrict MongoDB Atlas network access to the IPs that need database access.
- Never expose the Gemini API key in frontend code.
- Chat message creation requires authentication and applies server-side rate limiting and moderation.

## Demo notes

The application starts the `demo-live` match simulator when the backend successfully connects to MongoDB. The simulator is intended for demonstrations and is not a source of official live cricket scores. Match outcomes and generated deliveries are simulated.

---

Built for the Open India Hackathon. Every ball. Every moment. Every insight.
