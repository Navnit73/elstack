import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let mongo: MongoMemoryServer;

export async function startDb() {
  mongo = await MongoMemoryServer.create({ binary: { version: process.env.MONGOMS_VERSION ?? "8.2.6" } });
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

export async function stopDb() {
  await mongoose.disconnect();
  await mongo?.stop();
}

/** Puts a business on the paid Team plan, for tests of paid features. */
export const onTeamPlan = async (orgId: unknown) => {
  const { Organization } = await import("@/models/Organization");
  await Organization.updateOne({ _id: orgId }, { $set: { "subscription.plan": "team", "subscription.status": "active" } });
};
