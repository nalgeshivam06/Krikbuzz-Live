
require("dotenv").config();
const { createDemoMatch } = require("./modules/matches/services/matchService");

const initializeWebSocket = require("./modules/matches/websocket/wsServer");
const { startSimulator } = require("./modules/matches/simulator/matchSimulator");

const http = require("http");
const app = require("./app");
const connectDB = require("./config/database");

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

initializeWebSocket(server);

async function startServer() {
  try {
    await connectDB();

    await createDemoMatch();

    if (process.env.SIMULATOR_ENABLED !== "false") {\n      startSimulator("demo");\n    } else {\n      console.log("Demo simulator disabled on this instance");\n    }

    server.listen(PORT, () => {
      console.log(`Krikbuzz Live server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();

