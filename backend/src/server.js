import createApp from "./app.js";
import config from "./config/env.js";

import {
  connectDatabase,
  disconnectDatabase,
  isDatabaseConnected,
} from "./config/database.js";

import { createServerLifecycle } from "./serverLifecycle.js";
const readinessState = {
  isShuttingDown: false,
};
const app = createApp({
  isDatabaseConnected,
  readinessState,
});

const serverLifecycle = createServerLifecycle({
  app,
  port: config.port,
  nodeEnv: config.nodeEnv,
  connectDatabase,
  disconnectDatabase,
  httpDrainTimeoutMs: config.httpDrainTimeoutMs,
  shutdownTimeoutMs: config.shutdownTimeoutMs,
  readinessState,
});

// Register shutdown handlers before starting the server.
serverLifecycle.registerShutdownHandlers();

// Start the application.
serverLifecycle.start();
