import { Schema, model } from "mongoose";

/**
 * Access tokens revoked by logout, identified by their `jti` claim.
 * Each record expires with its token: the TTL index deletes it once the token would
 * have stopped working anyway, so the collection only holds still-live revoked tokens.
 */
const revokedTokenSchema = new Schema({
  jti: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});

revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RevokedToken = model("RevokedToken", revokedTokenSchema);
