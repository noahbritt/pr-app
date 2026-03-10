/**
 * Encryption wrapper with key versioning support.
 *
 * Delegates to token-encryption.ts for the actual AES-256-GCM operations.
 * Adds a `key_version` concept so that we can rotate keys in the future
 * without invalidating every token at once.
 */

import { encryptToken, decryptToken } from "./token-encryption";

/**
 * Current token-encryption scheme version.
 * v2 introduces provider-based encryption with Google Cloud KMS support.
 */
export const CURRENT_KEY_VERSION = 2;

export { encryptToken, decryptToken };
