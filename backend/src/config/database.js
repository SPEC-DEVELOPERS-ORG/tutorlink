import mongoose from "mongoose";
import config from "./env.js";

export const isDatabaseConnected = () => {
  return mongoose.connection.readyState === 1;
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
