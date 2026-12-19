import app from "./app.js";
import config from "./config/env.js";

const server = app.listen(config.port, () => {
  console.log(
    `TutorLink backend running in ${config.nodeEnv} mode on port ${config.port}`,
  );
});

// Handle server startup errors
server.on("error", (error) => {
  console.error("Failed to start TutorLink backend:", error);
  process.exit(1);
});

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);

  server.close((error) => {
    if (error) {
      console.error("Error during server shutdown:", error);
      process.exit(1);
    }

    console.log("TutorLink backend shut down successfully.");
    process.exit(0);
  });
};

// Listen for termination signals
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
