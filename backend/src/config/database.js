import mongoose from "mongoose";
import config from "./env.js";
import ParentProfile from "../modules/parents/infrastructure/models/ParentProfile.js";
import TutorProfile from "../modules/tutors/infrastructure/models/TutorProfile.js";
import ProfileRevision from "../modules/tutors/infrastructure/models/ProfileRevision.js";
import VerificationDocument from "../modules/tutor-verification/infrastructure/models/VerificationDocument.js";
import StorageCleanupJob from "../modules/tutor-verification/infrastructure/models/StorageCleanupJob.js";
import Notification from "../modules/notifications/infrastructure/models/Notification.js";
import TutoringRequest from "../modules/tutoring-requests/infrastructure/models/TutoringRequest.js";
import Review from "../modules/reviews/infrastructure/models/Review.js";
import Report from "../modules/administration/infrastructure/models/Report.js";
import ServiceAddressRetentionFence from "../modules/administration/infrastructure/models/ServiceAddressRetentionFence.js";

export const isDatabaseConnected = () => {
  return mongoose.connection.readyState === 1;
};

export const withDatabaseTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

export const connectDatabase = async () => {
  const uri = config.database.uri;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: config.database.serverSelectionTimeoutMs,
    });

    await Promise.all([
      ParentProfile.createIndexes(),
      TutorProfile.createIndexes(),
      ProfileRevision.createIndexes(),
      VerificationDocument.createIndexes(),
      StorageCleanupJob.createIndexes(),
      Notification.createIndexes(),
      TutoringRequest.createIndexes(),
      Review.createIndexes(),
      Report.createIndexes(),
      ServiceAddressRetentionFence.createIndexes(),
    ]);
    try {
      await ServiceAddressRetentionFence.updateOne(
        { _id: 'service-address-retention' },
        { $setOnInsert: { revision: 0 } },
        { upsert: true },
      ).exec();
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }

    console.log("MongoDB connected successfully.");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
  }
};

export const disconnectDatabase = async () => {
  try {
    await mongoose.disconnect();

    console.log("MongoDB disconnected successfully.");
  } catch (error) {
    console.error("MongoDB disconnection failed:", error.message);
    throw error;
  }
};
