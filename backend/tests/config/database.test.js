import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";

test("database connection uses the configured server selection timeout", async () => {
  const originalMongoUri = process.env.MONGODB_URI;
  const originalServerSelectionTimeout =
    process.env.SERVER_SELECTION_TIMEOUT_MS;
  const originalHttpDrainTimeout =
    process.env.HTTP_DRAIN_TIMEOUT_MS;
  const originalShutdownTimeout =
    process.env.SHUTDOWN_TIMEOUT_MS;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalMongooseConnect = mongoose.connect;
  const fakeMongoUri = "mongodb://127.0.0.1:27017/tutorlink-test";
  const configuredTimeout = 12345;
  let connectionArguments;

  process.env.MONGODB_URI = fakeMongoUri;
  process.env.SERVER_SELECTION_TIMEOUT_MS = String(configuredTimeout);
  process.env.HTTP_DRAIN_TIMEOUT_MS = "5000";
  process.env.SHUTDOWN_TIMEOUT_MS = "20000";
  process.env.NODE_ENV = "test";
  mongoose.connect = async (...args) => {
    connectionArguments = args;
  };

  try {
    const { connectDatabase } = await import(
      `../../src/config/database.js?database-test=${Date.now()}`
    );

    await connectDatabase();
  } finally {
    mongoose.connect = originalMongooseConnect;

    if (originalMongoUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = originalMongoUri;
    }

    if (originalServerSelectionTimeout === undefined) {
      delete process.env.SERVER_SELECTION_TIMEOUT_MS;
    } else {
      process.env.SERVER_SELECTION_TIMEOUT_MS =
        originalServerSelectionTimeout;
    }

    if (originalHttpDrainTimeout === undefined) {
      delete process.env.HTTP_DRAIN_TIMEOUT_MS;
    } else {
      process.env.HTTP_DRAIN_TIMEOUT_MS = originalHttpDrainTimeout;
    }

    if (originalShutdownTimeout === undefined) {
      delete process.env.SHUTDOWN_TIMEOUT_MS;
    } else {
      process.env.SHUTDOWN_TIMEOUT_MS = originalShutdownTimeout;
    }

    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  }

  assert.deepEqual(connectionArguments, [
    fakeMongoUri,
    { serverSelectionTimeoutMS: configuredTimeout },
  ]);
});

test("database transaction wrapper commits and ends its client session", async () => {
  const originalStartSession = mongoose.startSession;
  const events = [];
  const transactionSession = { id: "transaction-1" };

  mongoose.startSession = async () => ({
    id: transactionSession.id,
    async withTransaction(work) {
      events.push("begin");
      await work();
      events.push("commit");
    },
    async endSession() {
      events.push("end");
    },
  });

  try {
    const { withDatabaseTransaction } = await import(
      `../../src/config/database.js?transaction-test=${Date.now()}`
    );
    const result = await withDatabaseTransaction(async (session) => {
      assert.equal(session.id, transactionSession.id);
      return "transaction-result";
    });

    assert.equal(result, "transaction-result");
    assert.deepEqual(events, ["begin", "commit", "end"]);
  } finally {
    mongoose.startSession = originalStartSession;
  }
});
