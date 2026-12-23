import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import ParentProfile from "../../src/modules/parents/infrastructure/models/ParentProfile.js";
import TutorProfile from "../../src/modules/tutors/infrastructure/models/TutorProfile.js";
import ProfileRevision from "../../src/modules/tutors/infrastructure/models/ProfileRevision.js";
import VerificationDocument from "../../src/modules/tutor-verification/infrastructure/models/VerificationDocument.js";
import StorageCleanupJob from "../../src/modules/tutor-verification/infrastructure/models/StorageCleanupJob.js";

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
  const originalParentCreateIndexes = ParentProfile.createIndexes;
  const originalTutorCreateIndexes = TutorProfile.createIndexes;
  const originalRevisionCreateIndexes = ProfileRevision.createIndexes;
  const originalDocumentCreateIndexes = VerificationDocument.createIndexes;
  const originalCleanupCreateIndexes = StorageCleanupJob.createIndexes;
  const fakeMongoUri = "mongodb://127.0.0.1:27017/tutorlink-test";
  const configuredTimeout = 12345;
  let connectionArguments;
  const createdIndexes = [];

  process.env.MONGODB_URI = fakeMongoUri;
  process.env.SERVER_SELECTION_TIMEOUT_MS = String(configuredTimeout);
  process.env.HTTP_DRAIN_TIMEOUT_MS = "5000";
  process.env.SHUTDOWN_TIMEOUT_MS = "20000";
  process.env.NODE_ENV = "test";
  mongoose.connect = async (...args) => {
    connectionArguments = args;
  };
  ParentProfile.createIndexes = async () => {
    createdIndexes.push("ParentProfile");
  };
  TutorProfile.createIndexes = async () => {
    createdIndexes.push("TutorProfile");
  };
  ProfileRevision.createIndexes = async () => {
    createdIndexes.push("ProfileRevision");
  };
  VerificationDocument.createIndexes = async () => {
    createdIndexes.push("VerificationDocument");
  };
  StorageCleanupJob.createIndexes = async () => {
    createdIndexes.push("StorageCleanupJob");
  };

  try {
    const { connectDatabase } = await import(
      `../../src/config/database.js?database-test=${Date.now()}`
    );

    await connectDatabase();
  } finally {
    mongoose.connect = originalMongooseConnect;
    ParentProfile.createIndexes = originalParentCreateIndexes;
    TutorProfile.createIndexes = originalTutorCreateIndexes;
    ProfileRevision.createIndexes = originalRevisionCreateIndexes;
    VerificationDocument.createIndexes = originalDocumentCreateIndexes;
    StorageCleanupJob.createIndexes = originalCleanupCreateIndexes;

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
  assert.deepEqual(createdIndexes, [
    "ParentProfile",
    "TutorProfile",
    "ProfileRevision",
    "VerificationDocument",
    "StorageCleanupJob",
  ]);
});

test("database connection does not complete until profile indexes are ensured", async () => {
  const originalMongoUri = process.env.MONGODB_URI;
  const originalServerSelectionTimeout =
    process.env.SERVER_SELECTION_TIMEOUT_MS;
  const originalHttpDrainTimeout =
    process.env.HTTP_DRAIN_TIMEOUT_MS;
  const originalShutdownTimeout =
    process.env.SHUTDOWN_TIMEOUT_MS;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalMongooseConnect = mongoose.connect;
  const originalParentCreateIndexes = ParentProfile.createIndexes;
  const originalTutorCreateIndexes = TutorProfile.createIndexes;
  const originalRevisionCreateIndexes = ProfileRevision.createIndexes;
  const originalDocumentCreateIndexes = VerificationDocument.createIndexes;
  const originalCleanupCreateIndexes = StorageCleanupJob.createIndexes;
  let releaseParentIndexes;
  let releaseTutorIndexes;
  let releaseRevisionIndexes;
  let releaseDocumentIndexes;
  let releaseCleanupIndexes;

  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/tutorlink-test";
  process.env.SERVER_SELECTION_TIMEOUT_MS = "12345";
  process.env.HTTP_DRAIN_TIMEOUT_MS = "5000";
  process.env.SHUTDOWN_TIMEOUT_MS = "20000";
  process.env.NODE_ENV = "test";
  mongoose.connect = async () => {};
  ParentProfile.createIndexes = () => new Promise((resolve) => {
    releaseParentIndexes = resolve;
  });
  TutorProfile.createIndexes = () => new Promise((resolve) => {
    releaseTutorIndexes = resolve;
  });
  ProfileRevision.createIndexes = () => new Promise((resolve) => {
    releaseRevisionIndexes = resolve;
  });
  VerificationDocument.createIndexes = () => new Promise((resolve) => {
    releaseDocumentIndexes = resolve;
  });
  StorageCleanupJob.createIndexes = () => new Promise((resolve) => {
    releaseCleanupIndexes = resolve;
  });

  let connectionSettled = false;
  try {
    const { connectDatabase } = await import(
      `../../src/config/database.js?database-index-readiness-test=${Date.now()}`
    );
    const connection = connectDatabase().then(() => {
      connectionSettled = true;
    });

    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(connectionSettled, false);

    releaseParentIndexes();
    releaseTutorIndexes();
    releaseRevisionIndexes();
    releaseDocumentIndexes();
    releaseCleanupIndexes();
    await connection;
    assert.equal(connectionSettled, true);
  } finally {
    mongoose.connect = originalMongooseConnect;
    ParentProfile.createIndexes = originalParentCreateIndexes;
    TutorProfile.createIndexes = originalTutorCreateIndexes;
    ProfileRevision.createIndexes = originalRevisionCreateIndexes;
    VerificationDocument.createIndexes = originalDocumentCreateIndexes;
    StorageCleanupJob.createIndexes = originalCleanupCreateIndexes;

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
