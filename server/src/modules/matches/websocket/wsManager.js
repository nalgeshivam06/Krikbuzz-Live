
const WebSocket = require("ws");

const matchClients = new Map();

function addClient(matchId, socket) {
  if (!matchClients.has(matchId)) {
    matchClients.set(matchId, new Set());
  }

  const subscription = {
    socket,
    replaying: true,
    buffer: [],
  };

  matchClients.get(matchId).add(subscription);

  socket.on("close", () => removeClient(matchId, subscription));

  return subscription;
}

function removeClient(matchId, subscription) {
  const clients = matchClients.get(matchId);

  if (!clients) return;

  clients.delete(subscription);

  if (clients.size === 0) {
    matchClients.delete(matchId);
  }
}

function sendBall(socket, ball) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({
      type: "ball",
      data: ball,
    }));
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
  subscription.replaying = false;
}

function broadcastBall(matchId, ball) {
  const clients = matchClients.get(matchId);

  if (!clients) return;

  for (const subscription of clients) {
    if (subscription.replaying) {
      subscription.buffer.push(ball);
    } else {
      sendBall(subscription.socket, ball);
    }
  }
}

function broadcastPrediction(matchId, prediction) {
  const clients = matchClients.get(matchId);

  if (!clients) return;

  const message = JSON.stringify({
    type: "prediction",
    data: prediction,
  });

  for (const subscription of clients) {
    if (
      !subscription.replaying &&
      subscription.socket.readyState === WebSocket.OPEN
    ) {
      subscription.socket.send(message);
    }
  }
}
function broadcastChatMessage(matchId, chatMessage) {
  const clients = matchClients.get(matchId);
  if (!clients) return;

  const message = JSON.stringify({
    type: "chat",
    data: chatMessage,
  });

  for (const subscription of clients) {
    if (subscription.socket.readyState === WebSocket.OPEN) {
      subscription.socket.send(message);
    }
  }
}

module.exports = {
  addClient,
  removeClient,
  completeReplay,
  broadcastBall,
  broadcastPrediction,
  broadcastChatMessage,
};
