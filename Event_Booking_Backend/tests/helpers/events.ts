import mongoose from "mongoose";

export interface SeedEvent {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
}

/** A complete event document with sensible defaults; override only what a test cares about. */
export function eventDoc(overrides: Partial<SeedEvent> & Pick<SeedEvent, "code">): SeedEvent {
  return {
    name: `Event ${overrides.code}`,
    venue: "City Arena",
    category: "Music",
    startsAt: new Date("2030-06-15T19:30:00.000Z"),
    price: 250,
    seatsAvailable: 100,
    ...overrides,
  };
}

/** Inserts events straight into the events collection and returns their ids, in order. */
export async function insertEvents(events: SeedEvent[]): Promise<string[]> {
  const result = await mongoose.connection.db!.collection("events").insertMany(events);
  return events.map((_, index) => result.insertedIds[index].toString());
}

export async function findEvent(id: string) {
  return mongoose.connection.db!.collection("events").findOne({ _id: new mongoose.Types.ObjectId(id) });
}

export async function eventCount(): Promise<number> {
  return mongoose.connection.db!.collection("events").countDocuments();
}

export function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}
