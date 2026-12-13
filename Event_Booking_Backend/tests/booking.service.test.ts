import { Types } from "mongoose";
import { describe, expect, it } from "vitest";
import type { BookingDocument } from "../src/models/Booking.js";
import { resolveTicketCount, toPublicBooking } from "../src/services/booking.service.js";

function makeLegacyBooking(overrides: Partial<Record<string, unknown>> = {}): BookingDocument {
  return {
    id: "6b1e7f91a0a784e50e4df232",
    userId: new Types.ObjectId("6b1e5efba09e2edbfd11ab48"),
    eventId: new Types.ObjectId("6b1e78aa0f852f487387f80e"),
    tickets: undefined,
    unitPrice: 0.07,
    totalPrice: 0.77,
    status: "confirmed",
    bookedAt: new Date("2026-12-13T12:57:48.884Z"),
    cancelledAt: null,
    event: {
      code: "12",
      name: "24r3r44444",
      venue: "fwef",
      category: "fewrb",
      startsAt: new Date("2026-12-22T15:56:00.000Z"),
      image: null,
    },
    ...overrides,
  } as unknown as BookingDocument;
}

describe("booking.service legacy ticket recovery", () => {
  it("preserves explicit positive tickets", () => {
    expect(resolveTicketCount({ tickets: 1, unitPrice: 0.07, totalPrice: 0.07 })).toBe(1);
    expect(resolveTicketCount({ tickets: 3, unitPrice: 0, totalPrice: 0 })).toBe(3);
  });

  it("infers ticket count from totalPrice / unitPrice when tickets is omitted (including float division)", () => {
    expect(resolveTicketCount({ tickets: undefined as unknown as number, unitPrice: 0.07, totalPrice: 0.77 })).toBe(11);
    expect(resolveTicketCount({ tickets: undefined as unknown as number, unitPrice: 0.07, totalPrice: 0.28 })).toBe(4);
  });

  it("falls back to 1 when tickets is omitted on a free event", () => {
    expect(resolveTicketCount({ tickets: undefined as unknown as number, unitPrice: 0, totalPrice: 0 })).toBe(1);
  });

  it("serializes legacy bookings in toPublicBooking with recovered tickets and nullable image", () => {
    const publicBooking = toPublicBooking(makeLegacyBooking());
    expect(publicBooking).toEqual({
      id: "6b1e7f91a0a784e50e4df232",
      userId: "6b1e5efba09e2edbfd11ab48",
      tickets: 11,
      unitPrice: 0.07,
      totalPrice: 0.77,
      status: "confirmed",
      bookedAt: "2026-12-13T12:57:48.884Z",
      cancelledAt: null,
      event: {
        id: "6b1e78aa0f852f487387f80e",
        code: "12",
        name: "24r3r44444",
        venue: "fwef",
        category: "fewrb",
        startsAt: "2026-12-22T15:56:00.000Z",
        image: null,
      },
    });
  });
});
