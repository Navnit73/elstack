import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { orgRef } from "./shared";

// Audit trail: views, sends, acceptances, signatures (with IP and user agent).
const ActivityLogSchema = new Schema(
  {
    organizationId: orgRef,
    entity: { type: String, enum: ["quote", "customer", "invoice", "org"], required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
    action: { type: String, required: true }, // created, sent, viewed, accepted, declined, commented, ...
    actor: { type: String, enum: ["user", "customer", "system"], default: "user" },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    ip: String,
    ua: String,
    meta: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
// _id is in both because every read sorts by { createdAt: -1, _id: -1 }; without it MongoDB sorts the whole org log in memory
ActivityLogSchema.index({ organizationId: 1, createdAt: -1, _id: -1 });
ActivityLogSchema.index({ organizationId: 1, entityId: 1, createdAt: -1, _id: -1 });

export const ActivityLog: Model<InferSchemaType<typeof ActivityLogSchema>> = models.ActivityLog ?? model("ActivityLog", ActivityLogSchema);

const NotificationSchema = new Schema(
  {
    organizationId: orgRef,
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    kind: String,
    title: String,
    href: String,
    readAt: Date,
  },
  { timestamps: true },
);
export const Notification: Model<InferSchemaType<typeof NotificationSchema>> = models.Notification ?? model("Notification", NotificationSchema);

const UploadedFileSchema = new Schema(
  { organizationId: orgRef, key: { type: String, required: true }, url: String, contentType: String, size: Number, uploadedBy: Schema.Types.ObjectId },
  { timestamps: true },
);
export const UploadedFile: Model<InferSchemaType<typeof UploadedFileSchema>> = models.UploadedFile ?? model("UploadedFile", UploadedFileSchema);

// Atomic per-org sequences (quote numbers).
const CounterSchema = new Schema({ organizationId: orgRef, key: { type: String, required: true }, seq: { type: Number, default: 0 } });
CounterSchema.index({ organizationId: 1, key: 1 }, { unique: true });
export const Counter: Model<InferSchemaType<typeof CounterSchema>> = models.Counter ?? model("Counter", CounterSchema);
