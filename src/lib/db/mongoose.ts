import mongoose from "mongoose";

import { getEnv } from "@/lib/env";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as typeof globalThis & {
  mongooseCache?: MongooseCache;
};

const cache: MongooseCache = globalForMongoose.mongooseCache ?? {
  conn: null,
  promise: null,
};

globalForMongoose.mongooseCache = cache;

const CONNECT_OPTIONS = {
  bufferCommands: false,
  serverSelectionTimeoutMS: 3000,
} as const;

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = mongoose.connect(getEnv().MONGODB_URI, CONNECT_OPTIONS);
  }

  try {
    cache.conn = await cache.promise;
    return cache.conn;
  } catch (error) {
    cache.promise = null;
    cache.conn = null;
    throw error;
  }
}

export async function getDatabaseConnectivity(): Promise<
  "connected" | "disconnected"
> {
  try {
    await connectToDatabase();

    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      return "disconnected";
    }

    await mongoose.connection.db.admin().command({ ping: 1 });
    return "connected";
  } catch {
    return "disconnected";
  }
}
