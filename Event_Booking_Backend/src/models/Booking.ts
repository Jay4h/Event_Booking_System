import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

export const BOOKING_STATUSES = ["confirmed", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Event details copied at booking time, so a booking still reads correctly if the event changes later. */
const eventSnapshotSchema = new Schema(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    venue: { type: String, required: true },
    category: { type: String, required: true },
    startsAt: { type: Date, required: true },
    image: { type: String, default: null },
  },
  { _id: false },
);

/** One booking record: who booked which event, how many tickets, what they paid, when, and its status. */
const bookingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    tickets: { type: Number, required: true, min: 1 },
    /** Ticket price at the time of booking. */
    unitPrice: { type: Number, required: true, min: 0 },
    /** unitPrice × tickets, to two decimal places. */
    totalPrice: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BOOKING_STATUSES, required: true, default: "confirmed" },
    bookedAt: { type: Date, required: true, default: () => new Date() },
    cancelledAt: { type: Date, default: null },
    event: { type: eventSnapshotSchema, required: true },
  },
  { timestamps: true },
);

export type BookingAttributes = InferSchemaType<typeof bookingSchema>;
export type BookingDocument = HydratedDocument<BookingAttributes>;

export const Booking = model("Booking", bookingSchema);
