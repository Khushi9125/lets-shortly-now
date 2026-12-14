# Lets Shortly Now!

A full-stack URL shortener. Paste a long link and get a short one you can share. You can also give it a custom name, download a QR code for it, set it to expire, and see who's clicking.

Built with **Express + MongoDB** on the backend and **React + Vite** on the frontend.

**Live demo:** https://lets-shortly-now.onrender.com
(It's on a free plan, so the first request after a quiet period can take about 50 seconds while the server wakes up.)

## Features

- **Short links**: random 7-character ids, or your own custom name (`/my-insta`)
- **QR codes**: shown for every new link, downloadable as PNG
- **Link expiry**: 1 hour, 1 day, 7 days, 30 days or never (expired links return 410 and MongoDB cleans them up)
- **Accounts**: register and log in with JWT, with passwords hashed with bcrypt
- **My links**: every link you've made, on any device, with click counts
- **Click analytics**: clicks per day (7 or 30 days), devices, and top referring sites
- **Delete links**: owners can delete their links; guests get a one-time delete key
- **Rate limiting**: on login, signup and link creation
- **Friendly errors**: every error comes back as `{ success: false, message }` with a readable message

## Tech stack

| Part | Tools |
|---|---|
| Backend | Node.js, Express 5, Mongoose, JWT, bcryptjs, nanoid |
| Database | MongoDB (local or Atlas) |
| Frontend | React 19, Vite, qrcode.react |

## Project structure

```
BACKEND/
  app.js                 entry point: middleware, routes, error handling
  src/
    routes/              URL paths, mapped to controllers
    controller/          reads the request, validates input, sends the response
    service/             business rules (unique names, expiry, ownership)
    dao/                 all database queries
    models/              Mongoose schemas (ShortUrl, User, Click)
    middleware/          auth (JWT) and rate limiting
    utils/               error classes, error handler, helpers
FRONTEND/
  src/
    api/                 the only place that calls the backend
    components/          ShortenForm, ResultCard, MyLinks, AnalyticsPanel, ...
    App.jsx              app state and layout
```

## Running it locally

You need **Node.js 20+** and a **MongoDB** database (local, or a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster).

### 1. Backend

```bash
cd BACKEND
npm install
cp .env.example .env     # then fill in your values
npm run dev              # runs on http://localhost:3000 and restarts on changes
```

`.env` values:

| Variable | What it's for |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `APP_URL` | Base URL for short links, with a trailing slash (e.g. `http://localhost:3000/`) |
| `JWT_SECRET` | Long random string used to sign login tokens |
| `FRONTEND_URL` | Frontend address allowed by CORS (any origin if empty) |
| `TRUST_PROXY` | Set to `1` when hosted behind a proxy, leave empty locally |
| `PORT` | Server port (defaults to 3000) |

To generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 2. Frontend

```bash
cd FRONTEND
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:3000
npm run dev              # opens on http://localhost:5173
```

## API

All responses are JSON with a `success` field.

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account, returns `{ user, token }` |
| POST | `/api/auth/login` | Log in, returns `{ user, token }` |
| GET | `/api/auth/me` | Current user (needs login) |
| POST | `/api/create` | Create a short link: `{ url, customName?, expiresIn? }` |
| GET | `/api/stats/:id` | Click count and expiry for a link |
| GET | `/api/links/me` | All links of the logged-in user |
| GET | `/api/links/:id/analytics?days=7&tz=Asia/Kolkata` | Clicks per day, devices, referrers (owner only) |
| DELETE | `/api/links/:id` | Delete a link (owner login, or `X-Delete-Token` header) |
| GET | `/api/health` | Health check |
| GET | `/:id` | Redirects to the original URL and records the click |

Logged-in requests send `Authorization: Bearer <token>`.

### Rate limits

| Route | Limit |
|---|---|
| Login | 10 per 15 minutes per IP |
| Register | 5 per hour per IP |
| Create link | 20 per minute per IP |

## Notes

- Passwords and delete keys are never stored as plain text: passwords use bcrypt, and delete keys use SHA-256.
- Click records store no IP addresses, only the time, device type (mobile or desktop) and referring site. They're deleted automatically after a year.
- `.env` files are git-ignored. Never commit real credentials.
