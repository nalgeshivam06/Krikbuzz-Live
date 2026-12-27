const WebSocket = require("ws");
const { startRedisPubSub, publishMatchEvent } = require("./redisPubSub");

const matchClients = new Map();

function deliverLocalEvent(event) {
  const clients = matchClients.get(event.matchId);
  if (!clients) return;

  const message = JSON.stringify({ type: event.type, data: event.data, ...(event.seq != null ? { seq: event.seq } : {}) });
  for (const subscription of clients) {
    if (event.type === "ball" && subscription.replaying) {
      subscription.buffer.push(event.data);
      continue;
    }
    if (event.type === "commentary" && subscription.replaying) {
      subscription.commentaryBuffer.push(event.data);
      continue;
    }
    if (!subscription.replaying && subscription.socket.readyState === WebSocket.OPEN) {
      subscription.socket.send(message);
    }
  }
}

function publishEvent(event) {
  deliverLocalEvent(event);
  publishMatchEvent(event);
}

function initializeRedisEvents() {
  return startRedisPubSub((event) => {
    if (!event || typeof event.matchId !== "string" || typeof event.type !== "string") return;
    deliverLocalEvent(event);
  });
}

function addClient(matchId, socket) {
  if (!matchClients.has(matchId)) matchClients.set(matchId, new Set());
  const subscription = { socket, replaying: true, buffer: [], commentaryBuffer: [] };
  matchClients.get(matchId).add(subscription);
  socket.on("close", () => removeClient(matchId, subscription));
  return subscription;
}

function removeClient(matchId, subscription) {
  const clients = matchClients.get(matchId);
  if (!clients) return;
  clients.delete(subscription);
  if (clients.size === 0) matchClients.delete(matchId);
}

function sendBall(socket, ball) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: "ball", seq: ball.seq, data: ball }));
  }
}

function completeReplay(subscription, historicalBalls, since) {
  let lastSeq = since;
  for (const ball of historicalBalls) {
    sendBall(subscription.socket, ball);
    lastSeq = Math.max(lastSeq, ball.seq);
  }
  subscription.buffer.sort((a, b) => a.seq - b.seq);
  for (const ball of subscription.buffer) {
    if (ball.seq > lastSeq) {
      sendBall(subscription.socket, ball);
      lastSeq = ball.seq;
    }
  }
  subscription.buffer = [];
  for (const data of subscription.commentaryBuffer) {
    if (subscription.socket.readyState === WebSocket.OPEN) {
      subscription.socket.send(JSON.stringify({ type: "commentary", data }));
    }
  }
  subscription.commentaryBuffer = [];
  subscription.replaying = false;
}

function broadcastCommentary(matchId, data) {
  publishEvent({ matchId, type: "commentary", data });
}

function broadcastBall(matchId, ball) {
  publishEvent({ matchId, type: "ball", seq: ball.seq, data: ball });
}

function broadcastPrediction(matchId, prediction) {
  publishEvent({ matchId, type: "prediction", data: prediction });
}

function broadcastChatMessage(matchId, chatMessage) {
  publishEvent({ matchId, type: "chat", data: chatMessage });
}

function broadcastInningsSummary(matchId, summary) {
  publishEvent({ matchId, type: "innings-summary", data: summary });
}

module.exports = {
  addClient,
  removeClient,
  completeReplay,
  broadcastCommentary,
  broadcastBall,
  broadcastPrediction,
  broadcastChatMessage,
  broadcastInningsSummary,
  initializeRedisEvents,
};
