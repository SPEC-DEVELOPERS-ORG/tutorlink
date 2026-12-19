import app from "./app.js";
import config from "./config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";

let server;
let isShuttingDown = false;

const startServer = async () => {
  try {
    // Connect to MongoDB before accepting requests.
    await connectDatabase();

    server = app.listen(config.port, () => {
      console.log(
        `TutorLink backend running in ${config.nodeEnv} mode on port ${config.port}`,
      );
    });

    // Handle server startup errors.
    server.on("error", async (error) => {
      console.error("Failed to start TutorLink backend:", error.message);
      await shutdown("SERVER_ERROR", 1);
    });
  } catch (error) {
    console.error("Failed to start TutorLink backend:", error.message);
    process.exit(1);
  }
};

// Graceful shutdown.
const shutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;

  isShuttingDown = true;
  console.log(`${signal} received. Shutting down gracefully...`);

  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    await disconnectDatabase();

    console.log("TutorLink backend shut down successfully.");
    process.exitCode = exitCode;
  } catch (error) {
    console.error("Error during shutdown:", error.message);
    process.exitCode = 1;
  }
};

// Listen for termination signals.
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
