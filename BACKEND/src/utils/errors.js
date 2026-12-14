// ─────────────────────────────────────────────────────────────
// All custom error classes live here.
//
//   AppError            ← base class (any status code)
//    ├─ BadRequestError          400  user sent wrong/missing input
//    ├─ UnauthorizedError        401  not logged in
//    ├─ ForbiddenError           403  logged in, but not allowed
//    ├─ NotFoundError            404  thing doesn't exist
//    ├─ ConflictError            409  clashes with existing data
//    └─ ServiceUnavailableError  503  a service we depend on is down
//
// Usage:
//   import { NotFoundError } from "../utils/errors.js";
//   throw new NotFoundError("This short link doesn't exist.");
//   throw new NotFoundError();   // uses the default message
// ─────────────────────────────────────────────────────────────

// Base class: an Error that also knows its HTTP status code.
export class AppError extends Error {
  constructor(message = "Something went wrong.", statusCode = 500) {
    super(message);                   // sets this.message
    this.name = this.constructor.name; // e.g. "NotFoundError" (nicer in logs)
    this.statusCode = statusCode;
    this.isOperational = true;        // "expected" error: safe to show the user
  }
}

// Each subclass just fixes the status code and gives a default message.
export class BadRequestError extends AppError {
  constructor(message = "Some information in your request is missing or wrong.") {
    super(message, 400);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Please log in to continue.") {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You don't have permission to do that.") {
    super(message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "We couldn't find what you were looking for.") {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message = "That already exists. Please try something else.") {
    super(message, 409);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "This service is temporarily unavailable. Please try again in a minute.") {
    super(message, 503);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = "Too many requests. Please slow down.") { super(message, 429); }
}

// 410 = "Gone": it existed, but on purpose isn't available anymore
// (different from 404, which means "never existed / can't find it").
export class GoneError extends AppError {
  constructor(message = "This link has expired and no longer works.") {
    super(message, 410);
  }
}
