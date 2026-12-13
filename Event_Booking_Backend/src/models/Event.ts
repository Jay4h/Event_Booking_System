import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

const eventSchema = new Schema(
  {
    /** Business identifier shown to admins. Unique across all events. */
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    venue: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    /** Date and time the event starts. Stored as a Date so range queries work. */
    startsAt: { type: Date, required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    seatsAvailable: { type: Number, required: true, min: 0 },
    image: { type: String, trim: true, default: null },
  },
  { timestamps: true },
);

export type EventAttributes = InferSchemaType<typeof eventSchema>;
export type EventDocument = HydratedDocument<EventAttributes>;

export const Event = model("Event", eventSchema);
