import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const mongoOptions = {
  maxPoolSize: 10,
  minPoolSize: 2,
  maxIdleTimeMS: 30000,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  retryWrites: true,
  retryReads: true,
  tls: true,
  tlsAllowInvalidCertificates: false,
  tlsAllowInvalidHostnames: false,
};

const isLocalDev = false //process.env.NODE_ENV !== 'production' && !process.env.MONGO_ENABLE_LOCAL;

export const mongoClient = (process.env.MONGODB_URI && !isLocalDev)
  ? new MongoClient(process.env.MONGODB_URI, mongoOptions)
  : null;

/**
 * Shared collection references — populated by connectMongo().
 * All routes import and use these directly.
 */
export const db = {
  usersCollection: null,
  statsCollection: null,
  presentationsCollection: null,
};

export async function connectMongo() {
  if (!mongoClient) return;

  try {
    await mongoClient.connect();
    const database = mongoClient.db('preza');
    db.usersCollection       = database.collection('users');
    db.statsCollection       = database.collection('daily_stats');
    db.presentationsCollection = database.collection('presentations');

    // Indexes
    await db.usersCollection.createIndex({ installationId: 1 }, { unique: true });
    await db.statsCollection.createIndex({ date: 1 }, { unique: true });
    await db.presentationsCollection.createIndex(
      { createdAt: 1 },
      { expireAfterSeconds: 60 * 24 * 60 * 60 } // 60-day TTL
    );

    await database.admin().ping();
    console.log('✅ Connected to MongoDB with secure options');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    console.log('⚠️  Continuing without MongoDB - analytics disabled');
  }
}
