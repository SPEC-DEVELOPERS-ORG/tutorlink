import app from "./app.js";
import config from "./config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";
import { createServerLifecycle } from "./serverLifecycle.js";

const serverLifecycle = createServerLifecycle({
  app,
  port: config.port,
  nodeEnv: config.nodeEnv,
  connectDatabase,
  disconnectDatabase,
});

// Register shutdown handlers before starting the server.
serverLifecycle.registerShutdownHandlers();

// Start the application.
serverLifecycle.start();
