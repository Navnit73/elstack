// Creates/updates every index declared on the schemas. Run once per deploy: pnpm db:indexes
import mongoose from "mongoose";
import "../src/models/User";
import "../src/models/Organization";
import "../src/models/Membership";
import "../src/models/Customer";
import "../src/models/PriceBookItem";
import "../src/models/Assembly";
import "../src/models/Quote";
import "../src/models/QuoteTemplate";
import "../src/models/Invoice";
import "../src/models/ActivityLog";

await mongoose.connect(process.env.MONGODB_URI!);
for (const m of Object.values(mongoose.models)) {
  await m.syncIndexes();
  console.log(`indexes ok: ${m.modelName}`);
}
await mongoose.disconnect();
