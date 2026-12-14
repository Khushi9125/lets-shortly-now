import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createUser, findUserByEmail, findUserById } from "../dao/user.dao.js";
import { ConflictError, UnauthorizedError } from "../utils/errors.js";

// ─────────────────────────────────────────────────────────────
// PASSWORDS: we never store them. We store a bcrypt HASH.
//   bcrypt.hash("secret123", 10) → "$2b$10$Xk9...". This only works ONE way.
//   bcrypt.compare("secret123", hash) → true/false
// The 10 is the "cost": how slow hashing is. Slow is GOOD here, because it
// makes guessing millions of passwords take forever for an attacker.
// ─────────────────────────────────────────────────────────────
const SALT_ROUNDS = 10;

// ─────────────────────────────────────────────────────────────
// JWT (JSON Web Token) = a signed "ID card" the server gives you at login.
//   It contains { id: "<user id>" } plus a signature made with JWT_SECRET.
//   The browser sends it back on every request:  Authorization: Bearer <token>
//   The server checks the signature, so nobody can fake or edit a token
//   without knowing JWT_SECRET. That's why JWT_SECRET must stay secret.
// ─────────────────────────────────────────────────────────────
const TOKEN_LIFETIME = "7d"; // after this, the user must log in again

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is missing in .env");
  return secret;
};

const signToken = (userId) =>
  jwt.sign({ id: userId.toString() }, getSecret(), { expiresIn: TOKEN_LIFETIME });

// Only send safe fields to the frontend (never the password hash)
const publicUser = (user) => ({ id: user._id.toString(), name: user.name, email: user.email });

export const registerUser = async (name, email, password) => {
  const existing = await findUserByEmail(email);
  if (existing) {
    throw new ConflictError("An account with this email already exists. Try logging in instead.");
  }
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await createUser(name, email, passwordHash);
  return { user: publicUser(user), token: signToken(user._id) };
};

export const loginUser = async (email, password) => {
  const user = await findUserByEmail(email, true);

  // Same message whether the email OR the password is wrong. Saying
  // "no account with this email" would tell attackers which emails exist.
  const ok = user && (await bcrypt.compare(password, user.password));
  if (!ok) {
    throw new UnauthorizedError("Wrong email or password.");
  }
  return { user: publicUser(user), token: signToken(user._id) };
};

// Checks a token and returns the user's id, or throws.
export const verifyToken = (token) => {
  try {
    const payload = jwt.verify(token, getSecret()); // throws if fake, edited or expired
    return payload.id;
  } catch {
    throw new UnauthorizedError("Your login has expired. Please log in again.");
  }
};

export const getUserById = async (id) => {
  const user = await findUserById(id);
  return user ? publicUser(user) : null;
};
