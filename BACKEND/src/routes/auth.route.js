import express from "express";
import { register, login, me } from "../controller/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { loginLimiter, registerLimiter } from "../middleware/rateLimit.middleware.js";

const router = express.Router();

// Mounted at /api/auth in app.js
router.post("/register", registerLimiter, register); // max 5 per hour
router.post("/login", loginLimiter, login);          // max 10 per 15 min
router.get("/me", requireAuth, me);   // current user, needs a token

export default router;
