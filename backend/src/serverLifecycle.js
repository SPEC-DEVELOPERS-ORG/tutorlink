export const createServerLifecycle = ({
  app,
  port,
  nodeEnv,
  connectDatabase,
  disconnectDatabase,
  processRef = process,
  logger = console,
}) => {
  let server;
  let isShuttingDown = false;

  const shutdown = async (signal, exitCode = 0) => {
    if (isShuttingDown) return;

    isShuttingDown = true;
    logger.log(`${signal} received. Shutting down gracefully...`);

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

      logger.log("TutorLink backend shut down successfully.");
      processRef.exitCode = exitCode;
    } catch (error) {
      logger.error("Error during shutdown:", error.message);
      processRef.exitCode = 1;
    }
  };

  const start = async () => {
    try {
      // Connect to MongoDB before accepting requests.
      await connectDatabase();

      // Do not start the HTTP server if shutdown began during database connection.
      if (isShuttingDown) return;

      server = app.listen(port, () => {
        logger.log(
          `TutorLink backend running in ${nodeEnv} mode on port ${port}`,
        );
      });

      server.on("error", async (error) => {
        logger.error("Failed to start TutorLink backend:", error.message);
        await shutdown("SERVER_ERROR", 1);
      });
    } catch (error) {
      logger.error("Failed to start TutorLink backend:", error.message);
      processRef.exit(1);
    }
  };

  const registerShutdownHandlers = () => {
    processRef.on("SIGINT", () => shutdown("SIGINT"));
    processRef.on("SIGTERM", () => shutdown("SIGTERM"));
  };

  return {
    start,
    shutdown,
    registerShutdownHandlers,
  };
};
