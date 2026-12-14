import {
  AppError,
  BadRequestError,
  NotFoundError,
  ConflictError,
  ServiceUnavailableError,
} from "./errors.js";

// Runs when no route matched. It doesn't respond itself, it just passes a 404
// to errorHandler so all errors are formatted in one place.
export const notFound = (req, res, next) => {
  next(new NotFoundError("Sorry, this page doesn't exist. Please check the address and try again."));
};

// Maps whatever was thrown to one of our AppErrors with a user-friendly message.
// Express, Mongoose and MongoDB errors are written for developers (e.g.
// "E11000 duplicate key error ..."), so we recognise the common ones and
// replace them with something readable. Always returns an AppError.
const toHumanError = (err) => {
  // Our own errors already have a friendly message
  if (err instanceof AppError) return err;

  // The DAO wraps DB errors with { cause }, so check the original error if there is one
  const original = err.cause || err;

  // Body parser (express.json) errors
  if (err.type === "entity.parse.failed") {
    return new BadRequestError(
      "We couldn't read your request. Please send it as valid JSON, like: { \"url\": \"https://example.com\" }"
    );
  }
  if (err.type === "entity.too.large") {
    // 413 is rare enough that it doesn't get its own class
    return new AppError("That request is too big. Please send a shorter link.", 413);
  }

  // Mongoose / MongoDB errors
  if (original.code === 11000) {
    // Duplicate key on short_url, e.g. a random id collision (very rare)
    return new ConflictError("That short link is already taken. Please try again.");
  }
  if (original.name === "ValidationError") {
    // Mongoose gives one message per invalid field
    const details = Object.values(original.errors).map((e) => e.message).join(" ");
    return new BadRequestError(`Some information is missing or wrong. ${details}`);
  }
  if (original.name === "CastError") {
    return new BadRequestError("That ID doesn't look right. Please check it and try again.");
  }
  if (
    /Mongo(ose)?(Network|ServerSelection|NotConnected)Error/.test(original.name) ||
    /buffering timed out/i.test(original.message) // Mongoose gave up waiting for a lost connection
  ) {
    return new ServiceUnavailableError(
      "We're having trouble connecting to our database right now. Please try again in a minute."
    );
  }

  // Anything else is unexpected. Don't send the real message to the client,
  // it can leak internals like DB names or file paths.
  return new AppError("Oops! Something went wrong on our side. Please try again later.", 500);
};

// Every error ends up here. Express only treats a middleware as an error handler
// if it takes four arguments, so `next` has to stay even though it's unused.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const { statusCode, message } = toHumanError(err);

  // The client gets the friendly message; the console gets the real one for debugging
  const technical = err.cause ? `${err.message} ← ${err.cause.message}` : err.message;
  console.error(`[${req.method} ${req.originalUrl}] ${statusCode} - ${technical}`);

  res.status(statusCode).json({
    success: false,
    message,
  });
};
