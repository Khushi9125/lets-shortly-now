// Custom error classes. Each one carries an HTTP status code so errorHandler
// knows what to send back.
//
//   AppError (any status)
//     BadRequestError          400  missing or invalid input
//     UnauthorizedError        401  not logged in
//     ForbiddenError           403  logged in but not allowed
//     NotFoundError            404
//     ConflictError            409  clashes with existing data
//     GoneError                410  expired link
//     TooManyRequestsError     429  rate limited
//     ServiceUnavailableError  503  something we depend on is down
//
// Usage: throw new NotFoundError("This short link doesn't exist.");
// or leave out the message to use the default.

export class AppError extends Error {
  constructor(message = "Something went wrong.", statusCode = 500) {
    super(message);
    this.name = this.constructor.name; // e.g. "NotFoundError", nicer in logs
    this.statusCode = statusCode;
    this.isOperational = true;        // expected error, safe to show the user
  }
}

// Subclasses just set the status code and a default message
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

// 410 Gone: the link existed but has expired. 404 would mean it was never there.
export class GoneError extends AppError {
  constructor(message = "This link has expired and no longer works.") {
    super(message, 410);
  }
}
