# Krikbuzz Live — Architecture

## 1. System overview

Krikbuzz Live is currently a modular monolith: one Node.js/Express process owns HTTP APIs, MongoDB access, the WebSocket server, and (when enabled) the demo simulator. The React/Vite client is deployed separately.

```mermaid
flowchart LR
    Browser["React + Vite client"]
    API["Express HTTP API"]
    WS["WebSocket server (/ws)"]
    Sim["Demo simulator (~3s interval)"]
    Services["Feature services\nscoring · predictions · AI · chat"]
    DB[("MongoDB / Mongoose")]
    Gemini["Google Gemini API"]
    Redis[("Optional Redis Pub/Sub")]

    Browser -->|"REST /api"| API
    Browser <-->|"live match events"| WS
    API --> Services
    Sim -->|"delivery input"| Services
    Services <--> DB
    Services <-->|"Q&A / commentary / recap / moderation"| Gemini
    WS <--> Redis
    Services -->|"publish match events"| WS
```

## 2. Main components

- **React + Vite client:** single-page UI for match centre, authentication, predictions, leaderboard, fan chat and Ask the Match.
- **Express API:** mounts feature routers for matches, predictions, AI, chat, auth and leaderboard under `/api`.
- **Match/scoring services:** validate and persist delivery data, update match score/innings state, and create the demo match.
- **WebSocket server:** serves `/ws`, subscribes clients by match ID, and sends live match updates. An optional Redis Pub/Sub channel supports fan-out between backend instances.
- **Demo simulator:** generates synthetic deliveries for match ID `demo` at an approximately three-second interval. It is started after MongoDB connects unless `SIMULATOR_ENABLED=false`.
- **AI service:** calls Gemini for match Q&A, ball commentary, innings recaps and chat moderation. Local deterministic fallbacks exist for provider quota/rate-limit unavailability.
- **MongoDB:** stores match state, deliveries, users, predictions, chat messages and innings summaries.

## 3. Data model

The following summarizes the Mongoose models currently present in the codebase.

| Model | Important fields | Role |
| --- | --- | --- |
| Match | `matchId`, `cycleId`, `title`, `format`, `status`, `teams`, `currentInnings`, `score`, `inningsScores`, `inningsSummaries`, `currentPlayers`, `currentSeq` | Current match state, score snapshot, players, cycle and recap metadata. |
| Ball | `matchId`, `cycleId`, `seq`, `innings`, `over`, `ballInOver`, `batter`, `bowler`, `runs`, `extras`, `wicket`, `isLegalDelivery`, `commentary` | Persisted delivery-by-delivery history. Unique index on `matchId + seq`. |
| User | `username`, `email`, `password`, `totalPoints`, `role` | Account identity, password hash, points and fan/admin role. Password field is excluded from normal query selection. |
| Prediction | `matchId`, `innings`, `seq`, `homeWinProbability`, `awayWinProbability`, `predictedWinner`, `projectedScore`, `modelVersion` | Historical match win-probability snapshots. |
| ChatMessage | `matchId`, `username`, `message`, `userId`, `isModerated` | Persisted match chat with chronological lookup index. |
 
Relationships are primarily expressed using the match ID string rather than a separate Match ObjectId reference. User references are used for chat's optional `userId` field. Delivery sequence uniqueness is enforced per match.

## 4. Main flows

### Delivery and live scoreboard

1. The simulator calls the match delivery-generation service for `demo`.
2. The scoring service computes delivery totals and updates match state.
3. The delivery is persisted with its sequence number; the match snapshot is updated.
4. The WebSocket layer publishes the resulting match event to clients subscribed to that match.
5. The frontend refreshes the scoreboard and ball feed from the received event.

### Authentication and fan actions

1. A user registers or logs in through the auth API.
2. Passwords are hashed with bcryptjs; successful login returns a JWT.
3. Protected routes validate the JWT before accepting fan predictions or chat messages.
4. Chat messages are rate-limited and moderated before being persisted/broadcast.

### AI assistance

1. The API obtains match context from server-side match data.
2. The AI service sends the bounded context and task to Gemini.
3. Responses are constrained to the supplied match facts where applicable.
4. For quota/rate-limit unavailability, local deterministic responses are used for supported tasks. Other provider errors are not silently represented as successful Gemini output.

## 5. API and realtime boundaries

- HTTP API base path: `/api`.
- Health endpoint: `GET /api/health`.
- WebSocket endpoint: `/ws?matchId=demo&since=0`.
- Protected HTTP endpoints use `Authorization: Bearer <JWT>`.
- Redis is optional and is used for cross-instance event fan-out; it is not required for a single backend instance.

See the API table and WebSocket section in [README.md](./README.md) for the current route list and connection example.

## 6. Architecture trade-offs

| Decision | Benefit | Trade-off |
| --- | --- | --- |
| Modular monolith instead of microservices | Faster development, simpler deployment and shared domain logic for a hackathon-sized team. | API, WebSocket and simulator share one process and scale together; a process failure affects all backend capabilities. |
| MongoDB document models | Flexible match and delivery records; natural fit for event history and changing cricket metadata. | Some relational reporting and multi-entity consistency require careful indexes and service-level coordination. |
| WebSockets for live updates | Low-latency server push without client polling every ball. | Requires a persistent WebSocket-capable backend; serverless request-only hosting is not a direct fit. |
| Optional Redis Pub/Sub | Allows multiple backend instances to fan out events to clients connected elsewhere. | Adds infrastructure and operational complexity; simulator must run on only one instance. |
| Simulator instead of a paid live-score feed | Reliable demo activity without an external cricket data dependency. | Generated scores and commentary are fictional demonstration data, not official match results. |
| Gemini plus local fallbacks | AI features can degrade gracefully when provider quotas are exhausted. | Local fallbacks are simpler and less conversational; Gemini availability and quality depend on external service limits. |
| Separate Vercel frontend and persistent backend hosting | Frontend CDN deployment with a backend process suitable for WebSockets and the simulator. | Requires correct API/WebSocket environment configuration and separate service monitoring. |

## 7. Operational constraints

- Start the simulator on exactly one backend instance.
- Keep MongoDB, JWT and Gemini credentials in environment variables; never commit real values.
- Configure `REDIS_URL` only when cross-instance WebSocket fan-out is needed.
- The demo simulator is not an official live-score integration.
- A sleeping/free backend host can pause the simulator and introduce cold-start delay; continuous demo availability depends on the hosting plan.

## 8. AI usage and limitations

Gemini is used for Ask the Match, delivery commentary, innings recaps and chat moderation. The AI service includes task-specific prompts and local fallbacks for quota/rate-limit unavailability. Score and delivery facts remain application/database data, not model-generated truth. See the AI usage log in [README.md](./README.md).
