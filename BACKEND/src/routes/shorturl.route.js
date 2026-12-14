import express from 'express';
import {
  createShortUrl,
  getShortUrlStats,
  deleteShortUrlController,
  getMyLinks,
  getLinkAnalyticsController,
} from '../controller/shorturl.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';
import { createLinkLimiter } from '../middleware/rateLimit.middleware.js';
const router = express.Router();

// This router is mounted at "/api" in app.js, so the full paths are:
router.post("/create", createLinkLimiter, optionalAuth, createShortUrl); // POST /api/create → make a short link (max 20/min; saved to your account if logged in)
router.get("/stats/:id", getShortUrlStats);            // GET    /api/stats/:id   → click count for a link
router.get("/links/me", requireAuth, getMyLinks);     // GET    /api/links/me    → all MY links (needs login)
router.get("/links/:id/analytics", requireAuth, getLinkAnalyticsController); // GET /api/links/:id/analytics → clicks per day (owner only)
router.delete("/links/:id", optionalAuth, deleteShortUrlController); // DELETE /api/links/:id → delete (owner login OR X-Delete-Token)

export default router;
