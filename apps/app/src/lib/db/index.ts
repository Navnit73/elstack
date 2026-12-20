import mongoose from "mongoose";

// Cache the connection across hot reloads and serverless invocations.
const g = globalThis as unknown as { _mongoose?: Promise<typeof mongoose> };

export function connectDb(uri = process.env.MONGODB_URI): Promise<typeof mongoose> {
  if (!uri) throw new Error("MONGODB_URI is not set");
  // One app process serves every request, and a page runs 3-6 queries in parallel: 20 connections avoid queueing under load.
  // minPoolSize keeps warm connections so the first request after a quiet spell skips the TLS handshake to Atlas;
  // a 5s server-selection timeout makes an unreachable database fail fast (and the health check notice) instead of hanging 30s.
  g._mongoose ??= mongoose.connect(uri, { bufferCommands: false, maxPoolSize: 20, minPoolSize: 2, serverSelectionTimeoutMS: 5_000 }).catch((e) => {
    g._mongoose = undefined; // allow a retry on the next request
    throw e;
  });
  return g._mongoose;
}
