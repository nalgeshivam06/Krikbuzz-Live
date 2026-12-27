
const WebSocket = require("ws");

const {
  addClient,
  removeClient,
  completeReplay,
  initializeRedisEvents,
} = require("./wsManager");

const { getBalls } = require("../services/ballService");
const { getMatchById } = require("../services/matchService");

function initializeWebSocket(server) {
  initializeRedisEvents();
  initializeRedisEvents();
  const wss = new WebSocket.Server({
    server,
    path: "/ws",
  });

  wss.on("connection", async (socket, req) => {
    const url = new URL(req.url, "http://localhost");

    const matchId = url.searchParams.get("matchId");
    const since = Number(url.searchParams.get("since") ?? 0);

    if (
      !matchId ||
      !Number.isSafeInteger(since) ||
      since < 0
    ) {
      socket.close(1008, "Invalid connection parameters");
      return;
    }

    // Register before fetching history to avoid missing live balls.
    const subscription = addClient(matchId, socket);

    try {
      const match = await getMatchById(matchId);

      if (!match) {
        removeClient(matchId, subscription);
        socket.close(1008, "Match not found");
        return;
      }

      let historicalBalls = [];
      let cursor = since;

      while (true) {
        const result = await getBalls(matchId, {
          since: cursor,
          limit: 100,
        });

        historicalBalls.push(...result.balls);

        if (!result.hasMore || result.balls.length === 0) {
          break;
        }

        cursor = result.balls[result.balls.length - 1].seq;
      }

      if (socket.readyState !== WebSocket.OPEN) {
        removeClient(matchId, subscription);
        return;
      }

      completeReplay(subscription, historicalBalls, since);

        
    } catch (error) {
      console.error("WebSocket connection error:", error.message);

      removeClient(matchId, subscription);
      socket.close(1011, "Unable to load match history");
    }
  });

  console.log("WebSocket server initialized at /ws");

  return wss;
}

module.exports = initializeWebSocket;
