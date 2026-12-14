import express from "express";
import { register, login, me } from "../controller/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { loginLimiter, registerLimiter } from "../middleware/rateLimit.middleware.js";

const router = express.Router();

// Mounted at "/api/auth" in app.js, so the full paths are:
router.post("/register", registerLimiter, register); // POST /api/auth/register → create account (max 5/hour)
router.post("/login", loginLimiter, login);          // POST /api/auth/login    → get token (max 10 per 15 min)
router.get("/me", requireAuth, me);   // GET  /api/auth/me       → who am I? (needs token)

export default router;
