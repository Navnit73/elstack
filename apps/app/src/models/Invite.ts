import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { orgRef } from "./shared";

/** Invitation to join an org. Only a hash of the emailed token is stored; the invite is bound to one email address. */
const InviteSchema = new Schema(
  {
    organizationId: orgRef,
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ["admin", "estimator", "viewer"], required: true },
    tokenHash: { type: String, required: true, unique: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User" },
    expiresAt: { type: Date, required: true },
    acceptedAt: Date,
    acceptedBy: { type: Schema.Types.ObjectId, ref: "User" },
    revokedAt: Date,
  },
  { timestamps: true },
);
InviteSchema.index({ organizationId: 1, email: 1 });

export type InviteDoc = InferSchemaType<typeof InviteSchema>;
export const Invite: Model<InviteDoc> = models.Invite ?? model("Invite", InviteSchema);
