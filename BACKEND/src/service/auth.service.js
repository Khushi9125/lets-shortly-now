import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createUser, findUserByEmail, findUserById } from "../dao/user.dao.js";
import { ConflictError, UnauthorizedError } from "../utils/errors.js";

// Passwords are stored as bcrypt hashes, never as plain text. Hashing is one-way;
// at login bcrypt.compare() hashes the attempt and checks it against the stored hash.
// SALT_ROUNDS is the cost factor. bcrypt is deliberately slow so that if the
// database ever leaks, brute-forcing the hashes is impractical.
const SALT_ROUNDS = 10;

// Login gives the client a JWT containing { id }, signed with JWT_SECRET.
// The client sends it back as "Authorization: Bearer <token>". Since we check the
// signature, a token can't be forged or edited without the secret.
const TOKEN_LIFETIME = "7d";

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is missing in .env");
  return secret;
};

const signToken = (userId) =>
  jwt.sign({ id: userId.toString() }, getSecret(), { expiresIn: TOKEN_LIFETIME });

// What we send to the frontend about a user (never the password hash)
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

  // Same error for a wrong email or a wrong password, so the response doesn't
  // reveal which emails have accounts.
  const ok = user && (await bcrypt.compare(password, user.password));
  if (!ok) {
    throw new UnauthorizedError("Wrong email or password.");
  }
  return { user: publicUser(user), token: signToken(user._id) };
};

// Returns the user id from a valid token, otherwise throws a 401
export const verifyToken = (token) => {
  try {
    const payload = jwt.verify(token, getSecret()); // throws if the signature is wrong or it's expired
    return payload.id;
  } catch {
    throw new UnauthorizedError("Your login has expired. Please log in again.");
  }
};

export const getUserById = async (id) => {
  const user = await findUserById(id);
  return user ? publicUser(user) : null;
};
