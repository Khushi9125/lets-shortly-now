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
app.use("/api/auth", auth_routes);
app.use("/api", short_url);

app.get("/:id", redirectToOriginalUrl);

// These two have to stay after all the routes: Express runs middleware in order,
// so they only get hit when nothing above handled the request.
app.use(notFound);
app.use(errorHandler);

// Don't accept requests until the DB is connected
await CONNECTDB();
app.listen(3000, () => {
  console.log("Server is running on port http://localhost:3000");
});
