import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createServerLifecycle } from "../../src/serverLifecycle.js";

const createDeferred = () => {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
};

const createManualShutdownDeadline = () => {
  const timers = new Map();

  return {
    schedule(callback, timeoutMs) {
      const timer = { callback, timeoutMs };
      timers.set(timer, callback);
      return timer;
    },
    cancel(timer) {
      timers.delete(timer);
    },
    fire(timer) {
      const callback = timers.get(timer);
      assert.ok(callback, "expected a pending shutdown deadline");
      timers.delete(timer);
      callback();
    },
    pending() {
      return [...timers.keys()];
    },
  };
};

const createLogger = () => ({
  log() {},
  warn() {},
  error() {},
});

const createMockServer = () => {
  const server = new EventEmitter();

  server.listening = true;
  server.closeCallback = null;
  server.forceCloseCalls = 0;

  server.close = (callback) => {
    server.closeCallback = callback;
  };

  server.closeAllConnections = () => {
    server.forceCloseCalls++;
    server.listening = false;
    server.closeCallback?.();
  };

  return server;
};

test("server starts after a successful database connection", async () => {
  let listenCalls = 0;

  const app = {
    listen(port, callback) {
      listenCalls++;
      callback();

      return new EventEmitter();
    },
  };

  const lifecycle = createServerLifecycle({
    app,
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: async () => {},
    processRef: new EventEmitter(),
    logger: createLogger(),
  });

  await lifecycle.start();

  assert.equal(listenCalls, 1);
});

test("server does not log startup success when listen reports an error", async () => {
  const listenError = new Error("Port is unavailable");
  const logMessages = [];

  const lifecycle = createServerLifecycle({
    app: {
      listen(port, callback) {
        callback(listenError);
        return createMockServer();
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: async () => {},
    processRef: new EventEmitter(),
    logger: {
      log(message) {
        logMessages.push(message);
      },
      warn() {},
      error() {},
    },
  });

  await lifecycle.start();

  assert.equal(
    logMessages.includes(
      "TutorLink backend running in test mode on port 5000",
    ),
    false,
  );
});

test("shutdown waits for a pending database connection before disconnecting", async () => {
  const databaseConnection = createDeferred();
  const readinessState = { isShuttingDown: false };

  let listenCalls = 0;
  let disconnectCalls = 0;

  const app = {
    listen() {
      listenCalls++;
      return createMockServer();
    },
  };

  const lifecycle = createServerLifecycle({
    app,
    port: 5000,
    nodeEnv: "test",
    connectDatabase: () => databaseConnection.promise,
    disconnectDatabase: async () => {
      disconnectCalls++;
    },
    readinessState,
    processRef: new EventEmitter(),
    logger: createLogger(),
  });

  const startupPromise = lifecycle.start();

  // Allow the connection attempt to begin.
  await Promise.resolve();

  const shutdownPromise = lifecycle.shutdown("SIGTERM");

  assert.equal(readinessState.isShuttingDown, true);
  assert.equal(disconnectCalls, 0);

  // Complete the pending connection.
  databaseConnection.resolve();

  await Promise.all([startupPromise, shutdownPromise]);

  assert.equal(disconnectCalls, 1);
  assert.equal(listenCalls, 0);
});

test("shutdown requested as the database connection resolves prevents server startup", async () => {
  const databaseConnection = createDeferred();
  let listenCalls = 0;
  let disconnectCalls = 0;

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        listenCalls++;
        return createMockServer();
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: () => databaseConnection.promise,
    disconnectDatabase: async () => {
      disconnectCalls++;
    },
    processRef: new EventEmitter(),
    logger: createLogger(),
  });

  const startupPromise = lifecycle.start();
  await Promise.resolve();

  databaseConnection.resolve();
  const shutdownPromise = lifecycle.shutdown("SIGTERM");

  await Promise.all([startupPromise, shutdownPromise]);

  assert.equal(listenCalls, 0);
  assert.equal(disconnectCalls, 1);
});

test("shutdown closes the HTTP server before disconnecting the database", async () => {
  const server = createMockServer();
  const shutdownDeadline = createManualShutdownDeadline();
  const events = [];

  const app = {
    listen() {
      return server;
    },
  };

  const lifecycle = createServerLifecycle({
    app,
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: async () => {
      events.push("database-disconnected");
    },
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: shutdownDeadline.cancel,
    processRef: new EventEmitter(),
    logger: createLogger(),
  });

  await lifecycle.start();

  server.close = (callback) => {
    events.push("http-server-closed");
    server.listening = false;
    callback();
  };

  await lifecycle.shutdown("SIGTERM");

  assert.deepEqual(events, [
    "http-server-closed",
    "database-disconnected",
  ]);
  assert.deepEqual(shutdownDeadline.pending(), []);
});

test("successful shutdown remains completed when the success logger throws", async () => {
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const server = createMockServer();
  let disconnectCalls = 0;

  processRef.exitCode = 0;
  server.close = (callback) => {
    server.listening = false;
    callback();
  };

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        return server;
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: async () => {
      disconnectCalls++;
    },
    processRef,
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: shutdownDeadline.cancel,
    logger: {
      log(message) {
        if (message === "TutorLink backend shut down successfully.") {
          throw new Error("Success log failed");
        }
      },
      warn() {},
      error() {},
    },
  });

  await lifecycle.start();
  const shutdownOutcome = await lifecycle.shutdown("SIGTERM", 0);

  assert.equal(disconnectCalls, 1);
  assert.equal(shutdownOutcome.status, "completed");
  assert.equal(processRef.exitCode, 0);
  assert.deepEqual(shutdownDeadline.pending(), []);
});

test("HTTP close logger failure does not prevent database disconnection", async () => {
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const httpCloseError = new Error("HTTP close failed");
  const server = createMockServer();
  let disconnectCalls = 0;

  processRef.exitCode = 0;
  server.close = (callback) => {
    server.listening = false;
    callback(httpCloseError);
  };

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        return server;
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: async () => {
      disconnectCalls++;
    },
    processRef,
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: shutdownDeadline.cancel,
    logger: {
      log() {},
      warn() {},
      error() {
        throw new Error("HTTP shutdown log failed");
      },
    },
  });

  await lifecycle.start();
  const shutdownOutcome = await lifecycle.shutdown("SIGTERM");

  assert.equal(disconnectCalls, 1);
  assert.equal(shutdownOutcome.status, "failed");
  assert.equal(shutdownOutcome.error, httpCloseError);
  assert.equal(processRef.exitCode, 1);
});

test("one signal after server-error shutdown does not immediately force termination", async () => {
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const terminationCodes = [];
  const databaseDisconnection = createDeferred();
  const server = createMockServer();
  let disconnectCalls = 0;

  processRef.exitCode = 0;
  server.close = (callback) => {
    server.listening = false;
    callback();
  };
  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        return server;
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: () => {
      disconnectCalls++;
      return databaseDisconnection.promise;
    },
    processRef,
    forceTerminate: (code) => terminationCodes.push(code),
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: shutdownDeadline.cancel,
    logger: createLogger(),
  });

  await lifecycle.start();
  const serverErrorShutdown = lifecycle.shutdown("SERVER_ERROR", 1);
  const operatorShutdown = lifecycle.shutdown("SIGTERM");

  assert.deepEqual(terminationCodes, []);
  assert.strictEqual(operatorShutdown, serverErrorShutdown);

  databaseDisconnection.resolve();
  assert.equal((await serverErrorShutdown).status, "failed");
  assert.deepEqual(terminationCodes, []);
});

test("a shutdown-start logger error does not prevent deadline arming or cleanup", async () => {
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const loggerError = new Error("Shutdown log failed");
  const events = [];
  const server = createMockServer();

  processRef.exitCode = 0;
  server.close = (callback) => {
    events.push("http-closed");
    server.listening = false;
    callback();
  };

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        return server;
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: async () => {
      events.push("database-disconnected");
    },
    processRef,
    scheduleShutdownDeadline(callback, timeoutMs) {
      events.push("deadline-armed");
      return shutdownDeadline.schedule(callback, timeoutMs);
    },
    cancelShutdownDeadline: shutdownDeadline.cancel,
    logger: {
      log(message) {
        if (message.startsWith("SIGTERM received")) {
          events.push("shutdown-log");
          throw loggerError;
        }
      },
      warn() {},
      error() {},
    },
  });

  await lifecycle.start();
  const shutdownOutcome = await lifecycle.shutdown("SIGTERM");

  assert.deepEqual(events, [
    "deadline-armed",
    "shutdown-log",
    "http-closed",
    "database-disconnected",
  ]);
  assert.equal(shutdownOutcome.status, "failed");
  assert.equal(shutdownOutcome.error, loggerError);
  assert.equal(processRef.exitCode, 1);
});

test("shutdown does not report success when the database connection fails", async () => {
  const databaseConnection = createDeferred();
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const logMessages = [];
  let disconnectCalls = 0;
  let listenCalls = 0;

  processRef.exitCode = 0;

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        listenCalls++;
        return createMockServer();
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: () => databaseConnection.promise,
    disconnectDatabase: async () => {
      disconnectCalls++;
    },
    processRef,
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: shutdownDeadline.cancel,
    logger: {
      log(message) {
        logMessages.push(message);
      },
      warn() {},
      error() {},
    },
  });

  const startupPromise = lifecycle.start();
  await Promise.resolve();
  const shutdownPromise = lifecycle.shutdown("SIGTERM");

  databaseConnection.reject(new Error("Database connection failed"));

  const [shutdownResult] = await Promise.all([
    shutdownPromise,
    startupPromise,
  ]);

  assert.deepEqual(shutdownResult, { status: "failed" });
  assert.equal(processRef.exitCode, 1);
  assert.equal(disconnectCalls, 1);
  assert.equal(listenCalls, 0);
  assert.equal(
    logMessages.includes("TutorLink backend shut down successfully."),
    false,
  );
  assert.deepEqual(shutdownDeadline.pending(), []);
});

test("shutdown forces remaining HTTP connections closed after the deadline", async () => {
  const server = createMockServer();

  const app = {
    listen() {
      return server;
    },
  };

  const lifecycle = createServerLifecycle({
    app,
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: async () => {},
    httpDrainTimeoutMs: 20,
    processRef: new EventEmitter(),
    logger: createLogger(),
  });

  await lifecycle.start();
  await lifecycle.shutdown("SIGTERM");

  assert.equal(server.forceCloseCalls, 1);
});

test("the overall deadline fails when the database connection never settles", async () => {
  const databaseConnection = createDeferred();
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const terminationCodes = [];
  let listenCalls = 0;
  let disconnectCalls = 0;

  processRef.exitCode = 0;
  processRef.exit = (code) => terminationCodes.push(code);

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        listenCalls++;
        return createMockServer();
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: () => databaseConnection.promise,
    disconnectDatabase: async () => {
      disconnectCalls++;
    },
    shutdownTimeoutMs: 2000,
    processRef,
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: shutdownDeadline.cancel,
    logger: createLogger(),
  });

  const startupPromise = lifecycle.start();
  await Promise.resolve();

  const shutdownPromise = lifecycle.shutdown("SIGTERM");
  const [deadlineTimer] = shutdownDeadline.pending();
  assert.equal(deadlineTimer.timeoutMs, 2000);

  shutdownDeadline.fire(deadlineTimer);

  assert.deepEqual(await shutdownPromise, { status: "failed" });
  assert.deepEqual(terminationCodes, [1]);
  assert.equal(processRef.exitCode, 1);
  assert.equal(listenCalls, 0);
  assert.equal(disconnectCalls, 0);

  databaseConnection.resolve();
  await startupPromise;
});

test("the overall deadline terminates when HTTP draining never settles", async () => {
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const terminationCodes = [];
  const server = createMockServer();
  let resolveHttpCloseStarted;
  const httpCloseStarted = new Promise((resolve) => {
    resolveHttpCloseStarted = resolve;
  });
  let disconnectCalls = 0;

  processRef.exitCode = 0;
  server.close = (callback) => {
    server.closeCallback = callback;
    resolveHttpCloseStarted();
  };

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        return server;
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: async () => {
      disconnectCalls++;
    },
    httpDrainTimeoutMs: 5000,
    shutdownTimeoutMs: 2000,
    processRef,
    forceTerminate: (code) => terminationCodes.push(code),
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: shutdownDeadline.cancel,
    logger: createLogger(),
  });

  await lifecycle.start();
  const shutdownPromise = lifecycle.shutdown("SIGTERM");
  await httpCloseStarted;

  const [deadlineTimer] = shutdownDeadline.pending();
  shutdownDeadline.fire(deadlineTimer);

  assert.deepEqual(await shutdownPromise, { status: "failed" });
  assert.deepEqual(terminationCodes, [1]);
  assert.equal(processRef.exitCode, 1);
  assert.equal(disconnectCalls, 0);

  server.closeCallback();
});

test("late disconnect failure preserves the timed-out shutdown outcome", async () => {
  const databaseDisconnection = createDeferred();
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const terminationCodes = [];
  let resolveDisconnectStarted;
  const disconnectStarted = new Promise((resolve) => {
    resolveDisconnectStarted = resolve;
  });
  const lateDisconnectHandled = createDeferred();
  const logMessages = [];
  const server = createMockServer();
  const httpCloseError = new Error("HTTP server close failed");
  const terminationLogError = new Error("Termination logging failed");
  const timerCancelError = new Error("Deadline timer cancellation failed");
  const lateDisconnectError = new Error("Late database disconnect failed");
  let serverCloseCalls = 0;
  let disconnectCalls = 0;

  processRef.exitCode = 0;

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        return server;
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: async () => {},
    disconnectDatabase: () => {
      disconnectCalls++;
      resolveDisconnectStarted();
      return databaseDisconnection.promise;
    },
    shutdownTimeoutMs: 2000,
    processRef,
    forceTerminate: (code) => terminationCodes.push(code),
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: () => {
      throw timerCancelError;
    },
    logger: {
      log(message) {
        logMessages.push(message);
      },
      warn() {},
      error(message) {
        if (message.startsWith("Shutdown exceeded")) {
          throw terminationLogError;
        }

        logMessages.push(message);

        if (message === "Database shutdown failed:") {
          lateDisconnectHandled.resolve();
        }
      },
    },
  });

  await lifecycle.start();
  server.close = (callback) => {
    serverCloseCalls++;
    server.listening = false;
    callback(httpCloseError);
  };

  const shutdownPromise = lifecycle.shutdown("SIGTERM");
  await disconnectStarted;

  const [deadlineTimer] = shutdownDeadline.pending();
  shutdownDeadline.fire(deadlineTimer);

  const shutdownOutcome = await shutdownPromise;
  assert.equal(shutdownOutcome.status, "failed");
  assert.equal(shutdownOutcome.error, httpCloseError);
  assert.deepEqual(shutdownOutcome.terminationErrors, [
    terminationLogError,
    timerCancelError,
  ]);
  assert.deepEqual(terminationCodes, [1]);
  assert.equal(processRef.exitCode, 1);
  assert.equal(serverCloseCalls, 1);
  assert.equal(disconnectCalls, 1);

  databaseDisconnection.reject(lateDisconnectError);
  await lateDisconnectHandled.promise;

  assert.strictEqual(await shutdownPromise, shutdownOutcome);
  assert.equal(shutdownOutcome.status, "failed");
  assert.equal(shutdownOutcome.error, httpCloseError);
  assert.equal(serverCloseCalls, 1);
  assert.equal(disconnectCalls, 1);
  assert.equal(
    logMessages.includes("TutorLink backend shut down successfully."),
    false,
  );
});

test("a repeated shutdown signal immediately forces termination", async () => {
  const databaseConnection = createDeferred();
  const shutdownDeadline = createManualShutdownDeadline();
  const processRef = new EventEmitter();
  const terminationCodes = [];
  let listenCalls = 0;
  let disconnectCalls = 0;
  processRef.exitCode = 0;

  const lifecycle = createServerLifecycle({
    app: {
      listen() {
        listenCalls++;
        return createMockServer();
      },
    },
    port: 5000,
    nodeEnv: "test",
    connectDatabase: () => databaseConnection.promise,
    disconnectDatabase: async () => {
      disconnectCalls++;
    },
    shutdownTimeoutMs: 60000,
    processRef,
    forceTerminate: (code) => terminationCodes.push(code),
    scheduleShutdownDeadline: shutdownDeadline.schedule,
    cancelShutdownDeadline: shutdownDeadline.cancel,
    logger: createLogger(),
  });

  const startupPromise = lifecycle.start();
  await Promise.resolve();

  const firstShutdown = lifecycle.shutdown("SIGTERM");
  const secondShutdown = lifecycle.shutdown("SIGINT");

  assert.deepEqual(terminationCodes, [1]);
  assert.equal(processRef.exitCode, 1);
  assert.equal(listenCalls, 0);
  assert.equal(disconnectCalls, 0);

  assert.deepEqual(await firstShutdown, { status: "failed" });
  assert.deepEqual(await secondShutdown, { status: "failed" });
  assert.deepEqual(shutdownDeadline.pending(), []);

  databaseConnection.resolve();
  await startupPromise;
  assert.equal(listenCalls, 0);
  assert.equal(disconnectCalls, 0);
});
