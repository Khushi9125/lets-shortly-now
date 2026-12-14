import { registerUser, loginUser, getUserById } from "../service/auth.service.js";
import { BadRequestError, UnauthorizedError } from "../utils/errors.js";

// Simple email check: something@something.something
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;

// POST /api/auth/register   body: { name, email, password }
export const register = async (req, res) => {
  const { name, email, password } = req.body ?? {};

  if (typeof name !== "string" || !name.trim()) {
    throw new BadRequestError("Please enter your name.");
  }
  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    throw new BadRequestError("Please enter a valid email address, like you@example.com");
  }
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    throw new BadRequestError(`Your password must be at least ${MIN_PASSWORD} characters long.`);
  }

  const { user, token } = await registerUser(name.trim(), email.trim(), password);
  res.status(201).json({ success: true, user, token });
};

// POST /api/auth/login   body: { email, password }
export const login = async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    throw new BadRequestError("Please enter your email and password.");
  }

  const { user, token } = await loginUser(email.trim(), password);
  res.json({ success: true, user, token });
};

// GET /api/auth/me   (needs Authorization header)
// The frontend calls this on page load to check "is my saved token still OK?"
export const me = async (req, res) => {
  const user = await getUserById(req.user.id);
  if (!user) {
    // Token is valid but the account was deleted
    throw new UnauthorizedError("Your account no longer exists. Please register again.");
  }
  res.json({ success: true, user });
};
