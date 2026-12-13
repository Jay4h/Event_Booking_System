import { RevokedToken } from "../models/RevokedToken.js";
import type { AuthContext } from "../types/auth.js";
import { isDuplicateKeyError } from "../utils/mongoErrors.js";

/**
 * Revokes one access token (this session only). Safe to call twice for the same token:
 * the unique index keeps a single record, and a duplicate is treated as already revoked.
 */
export async function revokeToken({ tokenId, expiresAt }: Pick<AuthContext, "tokenId" | "expiresAt">): Promise<void> {
  try {
    await RevokedToken.create({ jti: tokenId, expiresAt });
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;
  }
}

export async function isTokenRevoked(tokenId: string): Promise<boolean> {
  return (await RevokedToken.exists({ jti: tokenId })) !== null;
}
