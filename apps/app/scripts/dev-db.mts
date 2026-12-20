// Local MongoDB for development without Atlas or Docker. Data persists in .mongo-data/.
import { MongoMemoryServer } from "mongodb-memory-server";
import fs from "node:fs";

const dbPath = ".mongo-data";
fs.mkdirSync(dbPath, { recursive: true });
const port = Number(process.env.DEV_DB_PORT ?? 27017);
const server = await MongoMemoryServer.create({
  instance: { port, dbPath, storageEngine: "wiredTiger" },
  binary: { version: process.env.MONGOMS_VERSION ?? "8.2.6" },
});
console.log(`MongoDB ready: ${server.getUri()}quoteeasily  (Ctrl+C to stop)`);
const stop = async () => { await server.stop({ doCleanup: false }); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
