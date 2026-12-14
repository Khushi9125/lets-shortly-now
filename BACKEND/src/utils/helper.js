import { nanoid } from "nanoid";
import crypto from "node:crypto";

export const generateNanoId = (length) => {
  return nanoid(length);
};

// SHA-256 of a token. It's one-way, so we can store the hash and still check
// a token later without keeping the token itself.
export const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

// Checks a token against a stored hash. timingSafeEqual takes the same time no
// matter where the bytes differ, so the secret can't be guessed from response times.
export const tokenMatchesHash = (token, storedHash) => {
  if (typeof token !== "string" || typeof storedHash !== "string") return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
