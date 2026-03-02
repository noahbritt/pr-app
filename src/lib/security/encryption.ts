/**
 * Encryption wrapper with key versioning support.
 *
 * Delegates to token-encryption.ts for the actual AES-256-GCM operations.
 * Adds a `key_version` concept so that we can rotate keys in the future
 * without invalidating every token at once.
 */

import { encryptToken, decryptToken } from "./token-encryption";

/** Current key version — bump this when rotating TOKEN_ENCRYPTION_KEY. */
export const CURRENT_KEY_VERSION = 1;

export { encryptToken, decryptToken };

/** Returns true if the stored version is older than CURRENT_KEY_VERSION. */
export function needsReEncryption(storedKeyVersion: number | null): boolean {
  return (storedKeyVersion ?? 0) < CURRENT_KEY_VERSION;
}
