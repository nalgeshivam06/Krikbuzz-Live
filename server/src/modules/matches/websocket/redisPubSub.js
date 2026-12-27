const net = require("node:net");
const tls = require("node:tls");
const { randomUUID } = require("node:crypto");

const CHANNEL = "krikbuzz:match-events";
const INSTANCE_ID = randomUUID();
let publisher = null;
let subscriber = null;
let reconnectTimer = null;
let started = false;
let messageHandler = null;

function encodeCommand(parts) {
  const chunks = [Buffer.from(`*${parts.length}\r\n`)];
  for (const part of parts) {
    const value = Buffer.from(String(part));
    chunks.push(Buffer.from(`$${value.length}\r\n`), value, Buffer.from("\r\n"));
  }
  return Buffer.concat(chunks);
}

function parseResp(buffer, offset = 0) {
  if (offset >= buffer.length) return null;
  const type = String.fromCharCode(buffer[offset]);
  const lineEnd = buffer.indexOf("\r\n", offset);
  if (lineEnd < 0) return null;
  const header = buffer.toString("utf8", offset + 1, lineEnd);

  if (type === "+" || type === "-" || type === ":") {
    return { value: type === ":" ? Number(header) : header, offset: lineEnd + 2 };
  }

  if (type === "$") {
    const length = Number(header);
    if (length === -1) return { value: null, offset: lineEnd + 2 };
    const end = lineEnd + 2 + length;
    if (buffer.length < end + 2) return null;
    return { value: buffer.toString("utf8", lineEnd + 2, end), offset: end + 2 };
  }

  if (type === "*") {
    const count = Number(header);
    if (count === -1) return { value: null, offset: lineEnd + 2 };
    let cursor = lineEnd + 2;
    const values = [];
    for (let index = 0; index < count; index += 1) {
      const item = parseResp(buffer, cursor);
      if (!item) return null;
      values.push(item.value);
      cursor = item.offset;
    }
    return { value: values, offset: cursor };
  }

  return { value: null, offset: lineEnd + 2 };
}

function openRedisSocket(url) {
  const secure = url.protocol === "rediss:";
  const port = Number(url.port || 6379);
  const options = { host: url.hostname, port };
  return secure ? tls.connect(options) : net.createConnection(options);
}

function connectionCommands(socket, url, subscribe) {
  if (url.password) {
    const auth = url.username
      ? ["AUTH", decodeURIComponent(url.username), decodeURIComponent(url.password)]
      : ["AUTH", decodeURIComponent(url.password)];
    socket.write(encodeCommand(auth));
  }
  const database = url.pathname.replace(/^\//, "");
  if (database && database !== "0") {
    socket.write(encodeCommand(["SELECT", database]));
  }
  if (subscribe) socket.write(encodeCommand(["SUBSCRIBE", CHANNEL]));
}

function scheduleReconnect() {
  if (!started || reconnectTimer) return;
  const oldPublisher = publisher;
  const oldSubscriber = subscriber;
  publisher = null;
  subscriber = null;
  oldPublisher?.destroy();
  oldSubscriber?.destroy();
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectRedis();
  }, 3000);
  reconnectTimer.unref?.();
}

function connectRedis() {
  if (!started || !process.env.REDIS_URL) return;
  let url;
  try {
    url = new URL(process.env.REDIS_URL);
  } catch {
    console.error("REDIS_URL is invalid; Redis Pub/Sub is disabled.");
    started = false;
    return;
  }

  try {
    publisher = openRedisSocket(url);
    publisher.on(url.protocol === "rediss:" ? "secureConnect" : "connect", () => connectionCommands(publisher, url, false));
    publisher.on("data", () => {});
    publisher.on("error", (error) => console.error("Redis publisher:", error.message));
    publisher.on("close", () => {
      publisher = null;
      scheduleReconnect();
    });

    subscriber = openRedisSocket(url);
    let pending = Buffer.alloc(0);
    subscriber.on(url.protocol === "rediss:" ? "secureConnect" : "connect", () => connectionCommands(subscriber, url, true));
    subscriber.on("data", (chunk) => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length) {
        const parsed = parseResp(pending);
        if (!parsed) break;
        pending = pending.subarray(parsed.offset);
        const message = parsed.value;
        if (Array.isArray(message) && message[0] === "message") {
          try {
            const event = JSON.parse(message[2]);
            if (event.origin !== INSTANCE_ID) messageHandler?.(event);
          } catch (error) {
            console.error("Invalid Redis match event:", error.message);
          }
        }
      }
    });
    subscriber.on("error", (error) => console.error("Redis subscriber:", error.message));
    subscriber.on("close", () => {
      subscriber = null;
      scheduleReconnect();
    });
  } catch (error) {
    console.error("Redis connection failed:", error.message);
    scheduleReconnect();
  }
}

function startRedisPubSub(onMessage) {
  messageHandler = onMessage;
  if (!process.env.REDIS_URL) {
    console.log("REDIS_URL not set; WebSocket events use single-instance mode.");
    return false;
  }
  if (started) return true;
  started = true;
  connectRedis();
  return true;
}

function publishMatchEvent(event) {
  if (publisher && !publisher.destroyed && publisher.writable) {
    publisher.write(encodeCommand(["PUBLISH", CHANNEL, JSON.stringify({ ...event, origin: INSTANCE_ID })]));
  }
}

function stopRedisPubSub() {
  started = false;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
  publisher?.destroy();
  subscriber?.destroy();
  publisher = null;
  subscriber = null;
}

module.exports = { startRedisPubSub, publishMatchEvent, stopRedisPubSub };
