import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { SectionSchema } from "./Quote";
import { TRADES, orgRef } from "./shared";

const QuoteTemplateSchema = new Schema(
  {
    organizationId: orgRef,
    name: { type: String, required: true },
    trade: { type: String, enum: TRADES },
    sections: [SectionSchema],
    intro: String,
    terms: String,
    exclusions: String,
    warranty: String,
    layout: { type: String, enum: ["classic", "modern", "compact"], default: "classic" },
  },
  { timestamps: true },
);

export type QuoteTemplateDoc = InferSchemaType<typeof QuoteTemplateSchema>;
export const QuoteTemplate: Model<QuoteTemplateDoc> = models.QuoteTemplate ?? model("QuoteTemplate", QuoteTemplateSchema);
