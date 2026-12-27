const test = require("node:test");
const assert = require("node:assert/strict");
const WebSocket = require("ws");

const {
  addClient,
  broadcastBall,
  broadcastCommentary,
  completeReplay,
} = require("../src/modules/matches/websocket/wsManager");

function createFakeSocket() {
  return {
    readyState: WebSocket.OPEN,
    messages: [],
    send(message) {
      this.messages.push(JSON.parse(message));
    },
    on() {},
  };
}

function createBall(seq) {
  return {
    matchId: "demo",
    seq,
    innings: 1,
    over: 0,
    ballInOver: seq,
    runs: { total: 1 },
  };
}

test("replay sends historical balls before balls generated during replay", () => {
  const socket = createFakeSocket();
  const subscription = addClient("test-replay-order", socket);

  broadcastBall("test-replay-order", createBall(3));
  broadcastBall("test-replay-order", createBall(2));

  completeReplay(subscription, [createBall(1)], 0);

  assert.deepEqual(
    socket.messages.map((message) => message.seq),
    [1, 2, 3],
  );

  assert.ok(socket.messages.every((message) => message.type === "ball"));
});

test("commentary generated during replay is delivered after replayed balls", () => {
  const socket = createFakeSocket();
  const subscription = addClient("test-commentary-replay", socket);

  broadcastBall("test-commentary-replay", createBall(2));

  const commentary = {
    matchId: "test-commentary-replay",
    seq: 2,
    commentary: "A brilliant shot through the covers!",
  };

  broadcastCommentary("test-commentary-replay", commentary);

  completeReplay(subscription, [createBall(1)], 0);

  assert.deepEqual(
    socket.messages.map((message) => message.type),
    ["ball", "ball", "commentary"],
  );

  assert.equal(
    socket.messages[2].data.commentary,
    "A brilliant shot through the covers!",
  );
});

test("commentary is delivered immediately after replay completes", () => {
  const socket = createFakeSocket();
  const subscription = addClient("test-live-commentary", socket);

  completeReplay(subscription, [createBall(1)], 0);

  broadcastCommentary("test-live-commentary", {
    matchId: "test-live-commentary",
    seq: 1,
    commentary: "Live commentary",
  });

  assert.equal(socket.messages.length, 2);
  assert.equal(socket.messages[1].type, "commentary");
  assert.equal(socket.messages[1].data.commentary, "Live commentary");
});
