export const createServerLifecycle = ({
  app,
  port,
  nodeEnv,
  connectDatabase,
  disconnectDatabase,
  httpDrainTimeoutMs = 10000,
  shutdownTimeoutMs = 60000,
  readinessState = { isShuttingDown: false },
  processRef = process,
  forceTerminate = (exitCode) => processRef.exit(exitCode),
  scheduleShutdownDeadline = (callback, timeoutMs) =>
    setTimeout(callback, timeoutMs),
  cancelShutdownDeadline = (timer) => clearTimeout(timer),
  logger = console,
}) => {
  let server;
  let isShuttingDown = false;
  let terminationRequested = false;
  let shutdownError;
  let startupError;
  let databaseConnectionPromise;
  let shutdownPromise;
  let shutdownDeadlineTimer;
  let resolveShutdownDeadline;
  let shutdownSignalReceived = false;

  const isShutdownSignal = (signal) =>
    signal === "SIGINT" || signal === "SIGTERM";

  const forceCloseConnections = () => {
    if (!server) return;

    logger.warn("Forcing remaining HTTP connections to close.");
    server.closeAllConnections?.();
  };

  const closeHttpServer = async () => {
    if (!server?.listening) return;

    await new Promise((resolve, reject) => {
      let drainTimer;

      const cleanup = () => {
        if (drainTimer) {
          clearTimeout(drainTimer);
        }
      };

      drainTimer = setTimeout(() => {
        logger.warn(
          `HTTP connection drain exceeded ${httpDrainTimeoutMs}ms.`,
        );
        forceCloseConnections();
      }, httpDrainTimeoutMs);

      server.close((error) => {
        cleanup();

        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  };

  const forceTerminateProcess = (reason) => {
    if (terminationRequested) return;

    terminationRequested = true;
    processRef.exitCode = 1;

    const terminationErrors = [];

    try {
      logger.error(reason);
    } catch (error) {
      terminationErrors.push(error);
    }

    const timer = shutdownDeadlineTimer;
    shutdownDeadlineTimer = undefined;

    if (timer !== undefined) {
      try {
        cancelShutdownDeadline(timer);
      } catch (error) {
        terminationErrors.push(error);
      }
    }

    const outcome = { status: "failed" };

    if (shutdownError !== undefined) {
      outcome.error = shutdownError;
    }

    if (terminationErrors.length > 0) {
      outcome.terminationErrors = terminationErrors;
    }

    resolveShutdownDeadline?.(outcome);
    forceTerminate(1);
  };

  const shutdown = (signal, exitCode = 0) => {
    if (
      isShuttingDown &&
      isShutdownSignal(signal) &&
      shutdownSignalReceived
    ) {
      forceTerminateProcess(
        `Repeated ${signal} received. Forcing process termination.`,
      );
      return shutdownPromise;
    }

    if (isShuttingDown) {
      if (isShutdownSignal(signal)) {
        shutdownSignalReceived = true;
      }
      return shutdownPromise;
    }

    isShuttingDown = true;
    readinessState.isShuttingDown = true;
    if (isShutdownSignal(signal)) {
      shutdownSignalReceived = true;
    }

    const shutdownDeadlinePromise = new Promise((resolve) => {
      resolveShutdownDeadline = resolve;
    });

    shutdownDeadlineTimer = scheduleShutdownDeadline(() => {
      forceTerminateProcess(
        `Shutdown exceeded ${shutdownTimeoutMs}ms. Forcing process termination.`,
      );
    }, shutdownTimeoutMs);

    try {
      logger.log(`${signal} received. Shutting down gracefully...`);
    } catch (error) {
      shutdownError ??= error;
    }

    const cleanupPromise = (async () => {
      if (databaseConnectionPromise) {
        try {
          await databaseConnectionPromise;
        } catch {
          // Startup records and reports connection failures.
        }
      }

      if (terminationRequested) return { status: "terminated" };

      try {
        await closeHttpServer();
      } catch (error) {
        shutdownError ??= error;
        try {
          logger.error("HTTP server shutdown failed:", error.message);
        } catch {
          // Logging must not prevent database cleanup.
        }
      }

      if (terminationRequested) return { status: "terminated" };

      try {
        await disconnectDatabase();
      } catch (error) {
        shutdownError ??= error;
        try {
          logger.error("Database shutdown failed:", error.message);
        } catch {
          // Logging must not change the database shutdown result.
        }
      }

      if (terminationRequested) return { status: "terminated" };

      if (shutdownError) {
        processRef.exitCode = 1;
        return { status: "failed", error: shutdownError };
      }

      if (startupError || exitCode !== 0) {
        processRef.exitCode = startupError ? 1 : exitCode;
        if (shutdownDeadlineTimer !== undefined) {
          cancelShutdownDeadline(shutdownDeadlineTimer);
          shutdownDeadlineTimer = undefined;
        }
        return { status: "failed" };
      }

      if (shutdownDeadlineTimer !== undefined) {
        cancelShutdownDeadline(shutdownDeadlineTimer);
        shutdownDeadlineTimer = undefined;
      }

      processRef.exitCode = exitCode;
      try {
        logger.log("TutorLink backend shut down successfully.");
      } catch {
        // Logging must not change the completed cleanup result.
      }
      return { status: "completed" };
    })();

    shutdownPromise = Promise.race([
      cleanupPromise,
      shutdownDeadlinePromise,
    ]);

    return shutdownPromise;
  };

  const start = async () => {
    if (isShuttingDown) return;

    try {
      databaseConnectionPromise = Promise.resolve()
        .then(connectDatabase)
        .catch((error) => {
          startupError = error;
          throw error;
        });

      await databaseConnectionPromise;

      // Do not accept requests if shutdown started during connection.
      if (isShuttingDown) return;

      server = app.listen(port, (error) => {
        if (error) return;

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

      if (isShuttingDown) {
        processRef.exitCode = 1;
      } else {
        processRef.exit(1);
      }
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
