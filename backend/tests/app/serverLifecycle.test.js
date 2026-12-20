
import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createServerLifecycle } from "../../src/serverLifecycle.js";

const createDeferred = () => {
  let resolve;

  const promise = new Promise((res) => {
    resolve = res;
  });

  return { promise, resolve };
};

const createLogger = () => ({
  log() {},
  error() {},
});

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

test("server does not start if shutdown begins during database connection", async () => {
  const databaseConnection = createDeferred();

  let listenCalls = 0;
  let disconnectCalls = 0;

  const app = {
    listen() {
      listenCalls++;
      return new EventEmitter();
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
    processRef: new EventEmitter(),
    logger: createLogger(),
  });

  // Begin startup while the database connection is still pending.
  const startupPromise = lifecycle.start();

  // Simulate SIGTERM arriving during the connection.
  await lifecycle.shutdown("SIGTERM");

  // Allow the database connection to finish.
  databaseConnection.resolve();
  await startupPromise;

  assert.equal(disconnectCalls, 1);
  assert.equal(listenCalls, 0);
});
