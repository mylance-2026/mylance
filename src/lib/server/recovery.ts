import { createHash, randomInt } from "node:crypto";

/** Recovery codes for two-step login: made here, shown once, and stored only as fingerprints. */
export const CODE_COUNT = 8;
// No 0/O, 1/I/L: people copy these by hand from paper.
const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export const makeCodes = () => Array.from({ length: CODE_COUNT }, () =>
  Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join("").replace(/(.{4})(?=.)/g, "$1-"));

/** Spaces, dashes and small letters make no difference. The person's id is part of the fingerprint. */
export const hashCode = (userId: string, code: string) =>
  createHash("sha256").update(`${userId}:${code.toUpperCase().replace(/[^A-Z0-9]/g, "")}`).digest("hex");
