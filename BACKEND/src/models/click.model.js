import mongoose from "mongoose";

// ─────────────────────────────────────────────────────────────
// ONE document per click (collection "clicks").
//
// Why not just the `clicks: 12` number on the link?
//   A number only tells you HOW MANY. To draw "clicks per day" we need
//   WHEN each click happened → so we save every click as its own record.
//
// Privacy: we do NOT store the visitor's IP address or full browser details.
// Only the time, a rough device type, and the referring website's name.
// ─────────────────────────────────────────────────────────────
const clickSchema = new mongoose.Schema({
  // Which short link was clicked (e.g. "my-insta")
  shortId: {
    type: String,
    required: true,
  },
  clickedAt: {
    type: Date,
    default: Date.now,
    // TTL: MongoDB deletes clicks older than 1 year, so this collection can't grow forever
    index: { expires: 60 * 60 * 24 * 365 },
  },
  device: {
    type: String,
    enum: ["mobile", "desktop"], // only these two values are allowed
    default: "desktop",
  },
  // Website the visitor came from, e.g. "instagram.com". "Direct" = typed,
  // scanned a QR code, or an app that doesn't tell us.
  referrer: {
    type: String,
    default: "Direct",
  },
});

// COMPOUND INDEX: our analytics query is always
//   "clicks for THIS shortId, AFTER this date"
// so an index on BOTH fields lets MongoDB jump straight to them
// instead of reading every click ever saved.
clickSchema.index({ shortId: 1, clickedAt: -1 });

const Click = mongoose.model("Click", clickSchema);
export default Click;
