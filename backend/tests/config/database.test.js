import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import ParentProfile from "../../src/modules/parents/infrastructure/models/ParentProfile.js";
import TutorProfile from "../../src/modules/tutors/infrastructure/models/TutorProfile.js";
import ProfileRevision from "../../src/modules/tutors/infrastructure/models/ProfileRevision.js";
import VerificationDocument from "../../src/modules/tutor-verification/infrastructure/models/VerificationDocument.js";
import StorageCleanupJob from "../../src/modules/tutor-verification/infrastructure/models/StorageCleanupJob.js";
import Notification from "../../src/modules/notifications/infrastructure/models/Notification.js";
import TutoringRequest from "../../src/modules/tutoring-requests/infrastructure/models/TutoringRequest.js";
import Review from "../../src/modules/reviews/infrastructure/models/Review.js";
import Report from "../../src/modules/administration/infrastructure/models/Report.js";
import ServiceAddressRetentionFence from "../../src/modules/administration/infrastructure/models/ServiceAddressRetentionFence.js";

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
  const originalNotificationCreateIndexes = Notification.createIndexes;
  const originalRequestCreateIndexes = TutoringRequest.createIndexes;
  const originalReviewCreateIndexes = Review.createIndexes;
  const originalReportCreateIndexes = Report.createIndexes;
  const originalFenceCreateIndexes = ServiceAddressRetentionFence.createIndexes;
  const originalFenceUpdateOne = ServiceAddressRetentionFence.updateOne;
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
  Notification.createIndexes = async () => {
    createdIndexes.push("Notification");
  };
  TutoringRequest.createIndexes = async () => {
    createdIndexes.push("TutoringRequest");
  };
  Review.createIndexes = async () => {
    createdIndexes.push("Review");
  };
  Report.createIndexes = async () => {
    createdIndexes.push("Report");
  };
  ServiceAddressRetentionFence.createIndexes = async () => {
    createdIndexes.push("ServiceAddressRetentionFence");
  };
  ServiceAddressRetentionFence.updateOne = () => ({ exec: async () => ({ matchedCount: 1 }) });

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
    Notification.createIndexes = originalNotificationCreateIndexes;
    TutoringRequest.createIndexes = originalRequestCreateIndexes;
    Review.createIndexes = originalReviewCreateIndexes;
    Report.createIndexes = originalReportCreateIndexes;
    ServiceAddressRetentionFence.createIndexes = originalFenceCreateIndexes;
    ServiceAddressRetentionFence.updateOne = originalFenceUpdateOne;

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
    "Notification",
    "TutoringRequest",
    "Review",
    "Report",
    "ServiceAddressRetentionFence",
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
  const originalNotificationCreateIndexes = Notification.createIndexes;
  const originalRequestCreateIndexes = TutoringRequest.createIndexes;
  const originalReviewCreateIndexes = Review.createIndexes;
  const originalReportCreateIndexes = Report.createIndexes;
  const originalFenceCreateIndexes = ServiceAddressRetentionFence.createIndexes;
  const originalFenceUpdateOne = ServiceAddressRetentionFence.updateOne;
  let releaseParentIndexes;
  let releaseTutorIndexes;
  let releaseRevisionIndexes;
  let releaseDocumentIndexes;
  let releaseCleanupIndexes;
  let releaseNotificationIndexes;
  let releaseRequestIndexes;
  let releaseReviewIndexes;
  let releaseReportIndexes;
  let releaseFenceIndexes;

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
  Notification.createIndexes = () => new Promise((resolve) => {
    releaseNotificationIndexes = resolve;
  });
  TutoringRequest.createIndexes = () => new Promise((resolve) => {
    releaseRequestIndexes = resolve;
  });
  Review.createIndexes = () => new Promise((resolve) => {
    releaseReviewIndexes = resolve;
  });
  Report.createIndexes = () => new Promise((resolve) => {
    releaseReportIndexes = resolve;
  });
  ServiceAddressRetentionFence.createIndexes = () => new Promise((resolve) => {
    releaseFenceIndexes = resolve;
  });
  ServiceAddressRetentionFence.updateOne = () => ({ exec: async () => ({ matchedCount: 1 }) });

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
    releaseNotificationIndexes();
    releaseRequestIndexes();
    releaseReviewIndexes();
    releaseReportIndexes();
    releaseFenceIndexes();
    await connection;
    assert.equal(connectionSettled, true);
  } finally {
    mongoose.connect = originalMongooseConnect;
    ParentProfile.createIndexes = originalParentCreateIndexes;
    TutorProfile.createIndexes = originalTutorCreateIndexes;
    ProfileRevision.createIndexes = originalRevisionCreateIndexes;
    VerificationDocument.createIndexes = originalDocumentCreateIndexes;
    StorageCleanupJob.createIndexes = originalCleanupCreateIndexes;
    Notification.createIndexes = originalNotificationCreateIndexes;
    TutoringRequest.createIndexes = originalRequestCreateIndexes;
    Review.createIndexes = originalReviewCreateIndexes;
    Report.createIndexes = originalReportCreateIndexes;
    ServiceAddressRetentionFence.createIndexes = originalFenceCreateIndexes;
    ServiceAddressRetentionFence.updateOne = originalFenceUpdateOne;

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

test("database connection rejects startup when request, review, or notification indexes fail", async () => {
  const originalMongoUri = process.env.MONGODB_URI;
  const originalServerSelectionTimeout = process.env.SERVER_SELECTION_TIMEOUT_MS;
  const originalHttpDrainTimeout = process.env.HTTP_DRAIN_TIMEOUT_MS;
  const originalShutdownTimeout = process.env.SHUTDOWN_TIMEOUT_MS;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalMongooseConnect = mongoose.connect;
  const models = [
    ParentProfile,
    TutorProfile,
    ProfileRevision,
    VerificationDocument,
    StorageCleanupJob,
    Notification,
    TutoringRequest,
    Review,
    Report,
    ServiceAddressRetentionFence,
  ];
  const originalCreateIndexes = models.map((model) => model.createIndexes);
  const originalConsoleError = console.error;

  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/tutorlink-test";
  process.env.SERVER_SELECTION_TIMEOUT_MS = "12345";
  process.env.HTTP_DRAIN_TIMEOUT_MS = "5000";
  process.env.SHUTDOWN_TIMEOUT_MS = "20000";
  process.env.NODE_ENV = "test";
  mongoose.connect = async () => {};
  console.error = () => {};
  try {
    for (const [model, modelName] of [
      [Notification, "notification"],
      [TutoringRequest, "request"],
      [Review, "review"],
    ]) {
      for (const candidate of models) candidate.createIndexes = async () => {};
      model.createIndexes = async () => {
        throw new Error(`${modelName} index build failed`);
      };
      const { connectDatabase } = await import(
        `../../src/config/database.js?database-index-failure-test=${modelName}-${Date.now()}`
      );
      await assert.rejects(connectDatabase(), new RegExp(`${modelName} index build failed`));
    }
  } finally {
    mongoose.connect = originalMongooseConnect;
    console.error = originalConsoleError;
    models.forEach((model, index) => {
      model.createIndexes = originalCreateIndexes[index];
    });
    if (originalMongoUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = originalMongoUri;
    if (originalServerSelectionTimeout === undefined) delete process.env.SERVER_SELECTION_TIMEOUT_MS;
    else process.env.SERVER_SELECTION_TIMEOUT_MS = originalServerSelectionTimeout;
    if (originalHttpDrainTimeout === undefined) delete process.env.HTTP_DRAIN_TIMEOUT_MS;
    else process.env.HTTP_DRAIN_TIMEOUT_MS = originalHttpDrainTimeout;
    if (originalShutdownTimeout === undefined) delete process.env.SHUTDOWN_TIMEOUT_MS;
    else process.env.SHUTDOWN_TIMEOUT_MS = originalShutdownTimeout;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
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
