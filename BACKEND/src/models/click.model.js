import mongoose from "mongoose";

// One document per click. The `clicks` counter on a link only says how many,
// but for clicks-per-day charts we need to know when each one happened.
//
// For privacy we don't store IP addresses or the full user agent, just the
// time, a rough device type and the referring site.
const clickSchema = new mongoose.Schema({
  // The short id that was clicked, e.g. "my-insta"
  shortId: {
    type: String,
    required: true,
  },
  clickedAt: {
    type: Date,
    default: Date.now,
    // TTL index: MongoDB removes clicks older than a year so this collection doesn't grow forever
    index: { expires: 60 * 60 * 24 * 365 },
  },
  device: {
    type: String,
    enum: ["mobile", "desktop"],
    default: "desktop",
  },
  // Hostname the visitor came from, e.g. "instagram.com". "Direct" covers typed
  // URLs, QR codes and apps that don't send a referrer.
  referrer: {
    type: String,
    default: "Direct",
  },
});

// The analytics query always filters by shortId and a date range, so an index
// on both lets MongoDB go straight to those clicks instead of scanning them all.
clickSchema.index({ shortId: 1, clickedAt: -1 });

const Click = mongoose.model("Click", clickSchema);
export default Click;
