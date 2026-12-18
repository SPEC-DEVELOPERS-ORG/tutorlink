import 'dotenv/config';
import mongoose from 'mongoose';

async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('MongoDB connection failed: MONGODB_URI is not set.');
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exitCode = 1;
    await mongoose.disconnect();
  }
}

await connectDatabase();
