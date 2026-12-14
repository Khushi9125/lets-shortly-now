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

// CORS: lets a frontend on a DIFFERENT address (e.g. localhost:5173) call this API.
// Set FRONTEND_URL in .env to allow only your frontend; if it's not set, any site is allowed (fine for development).
app.use(cors({ origin: process.env.FRONTEND_URL || "*" }));

app.use(express.json());
app.use(express.urlencoded({extended: true}));

// All API endpoints (see src/routes/shorturl.route.js):
//   POST /api/create      - create a short URL (optionally with a custom name)
//   GET  /api/stats/:id   - get the click count for a short URL
//   DELETE /api/links/:id - delete a short URL (needs the X-Delete-Token header)
app.use("/api/auth", auth_routes); // POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
app.use("/api", short_url);

//GET - Redirect to the original URL when the shortened URL is accessed
app.get("/:id", redirectToOriginalUrl);

// ⚠️ ORDER MATTERS: these two must come AFTER all routes.
// Express runs middleware top to bottom, so they only run if nothing above handled the request.
app.use(notFound);      // no route matched → create a 404 error
app.use(errorHandler);  // every error ends here → send a clean JSON response

// Connect to MongoDB first, then start accepting requests
await CONNECTDB();
app.listen(3000, () => {
  console.log("Server is running on port http://localhost:3000");
});
