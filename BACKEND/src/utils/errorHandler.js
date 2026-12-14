import {
  AppError,
  BadRequestError,
  NotFoundError,
  ConflictError,
  ServiceUnavailableError,
} from "./errors.js";

// ─────────────────────────────────────────────────────────────
// 1) notFound: runs when NO route matched the request.
//    It doesn't respond itself; it creates a 404 error and passes
//    it on with next(err), so the errorHandler below formats it.
// ─────────────────────────────────────────────────────────────
export const notFound = (req, res, next) => {
  next(new NotFoundError("Sorry, this page doesn't exist. Please check the address and try again."));
};

// ─────────────────────────────────────────────────────────────
// 2) turns TECHNICAL errors into one of OUR error
//    classes, with a message a normal person can understand.
//
//    Libraries (Express, Mongoose, MongoDB) throw errors written
//    for developers, e.g.:
//      Unexpected token 'o', "{"url": oops" is not valid JSON
//      E11000 duplicate key error collection: ...
//    We recognise each one and replace it with a plain sentence.
//
//    Always returns an AppError (or subclass).
// ─────────────────────────────────────────────────────────────
const toHumanError = (err) => {
  // Errors we threw ourselves (NotFoundError, etc.) are already friendly
  if (err instanceof AppError) return err;

  // Our DAO wraps DB errors as: new Error("...", { cause: originalError })
  // so look at the original error underneath, if there is one.
  const original = err.cause || err;

  // ── Errors from Express's body parser (express.json) ──
  if (err.type === "entity.parse.failed") {
    return new BadRequestError(
      "We couldn't read your request. Please send it as valid JSON, like: { \"url\": \"https://example.com\" }"
    );
  }
  if (err.type === "entity.too.large") {
    // 413 is rare, so no dedicated class: use the base AppError with a code
    return new AppError("That request is too big. Please send a shorter link.", 413);
  }

  // ── Errors from Mongoose / MongoDB ──
  if (original.code === 11000) {
    // Unique index clash: the random short id already exists (very rare)
    return new ConflictError("That short link is already taken. Please try again.");
  }
  if (original.name === "ValidationError") {
    // A required field was missing, etc. Mongoose lists each problem.
    const details = Object.values(original.errors).map((e) => e.message).join(" ");
    return new BadRequestError(`Some information is missing or wrong. ${details}`);
  }
  if (original.name === "CastError") {
    return new BadRequestError("That ID doesn't look right. Please check it and try again.");
  }
  if (
    /Mongo(ose)?(Network|ServerSelection|NotConnected)Error/.test(original.name) ||
    /buffering timed out/i.test(original.message) // Mongoose waited for a lost connection and gave up
  ) {
    return new ServiceUnavailableError(
      "We're having trouble connecting to our database right now. Please try again in a minute."
    );
  }

  // ── Anything else: a bug or something we didn't expect ──
  // Never show the real message: it can leak internals (DB names, file paths).
  return new AppError("Oops! Something went wrong on our side. Please try again later.", 500);
};

// ─────────────────────────────────────────────────────────────
// 3) errorHandler: the ONE place every error ends up.
//
//    Express knows this is an error handler because it has
//    FOUR parameters (err, req, res, next). Keep all four,
//    even if you don't use `next`.
// ─────────────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const { statusCode, message } = toHumanError(err);

  // The USER sees the friendly message. YOU (in the server console)
  // see the real technical one, so you can still debug it.
  const technical = err.cause ? `${err.message} ← ${err.cause.message}` : err.message;
  console.error(`[${req.method} ${req.originalUrl}] ${statusCode} - ${technical}`);

  res.status(statusCode).json({
    success: false,
    message,
  });
};
