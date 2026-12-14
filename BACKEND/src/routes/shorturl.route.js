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

// Mounted at /api in app.js
router.post("/create", createLinkLimiter, optionalAuth, createShortUrl); // max 20/min, saved to the account if logged in
router.get("/stats/:id", getShortUrlStats);
router.get("/links/me", requireAuth, getMyLinks);
router.get("/links/:id/analytics", requireAuth, getLinkAnalyticsController); // owner only
router.delete("/links/:id", optionalAuth, deleteShortUrlController); // owner login or X-Delete-Token

export default router;
