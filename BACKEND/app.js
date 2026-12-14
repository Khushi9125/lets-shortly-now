import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import CONNECTDB from "./src/config/mongo.config.js";
import short_url from "./src/routes/shorturl.route.js";
import auth_routes from "./src/routes/auth.route.js";
import { redirectToOriginalUrl } from "./src/controller/shorturl.controller.js";
import { notFound, errorHandler } from "./src/utils/errorHandler.js";
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000; // hosting platforms tell us which port to use

// When hosted, requests reach us through the platform's proxy, so req.ip would be
// the proxy's address for everyone (and the rate limiter would lump all users together).
// TRUST_PROXY=1 tells Express to read the real visitor IP from X-Forwarded-For.
// Leave it unset locally, otherwise anyone could fake their IP with that header.
if (process.env.TRUST_PROXY) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY));
}

// Lets the frontend (e.g. localhost:5173) call this API from a different origin.
// Set FRONTEND_URL in .env to lock it down; without it any origin is allowed, which is fine for local dev.
app.use(cors({ origin: process.env.FRONTEND_URL || "*" }));

app.use(express.json());
app.use(express.urlencoded({extended: true}));

// Routes:
//   POST   /api/auth/register
//   POST   /api/auth/login
//   GET    /api/auth/me
//   POST   /api/create
//   GET    /api/stats/:id
//   GET    /api/links/me
//   GET    /api/links/:id/analytics
//   DELETE /api/links/:id   (owner login or X-Delete-Token header)
//   GET    /:id             redirect to the original URL
// Used by the host to check the server is up
app.get("/api/health", (req, res) => res.json({ success: true, status: "ok" }));

app.use("/api/auth", auth_routes);
app.use("/api", short_url);

app.get("/:id", redirectToOriginalUrl);

// These two have to stay after all the routes: Express runs middleware in order,
// so they only get hit when nothing above handled the request.
app.use(notFound);
app.use(errorHandler);

// Don't accept requests until the DB is connected
await CONNECTDB();
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
