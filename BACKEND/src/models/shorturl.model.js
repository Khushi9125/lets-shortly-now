import mongoose from "mongoose";

const shortUrlSchema = new mongoose.Schema({
  full_url: {
    type: String,
    required: true,
  },
  short_url: {
    type: String,
    required: true,
    index: true,
    unique: true,
  },
  clicks: {
    type: Number,
    required: true,
    default: 0,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    //required: true,
  },

  // When the link stops working. null means it never expires.
  expiresAt: {
    type: Date,
    default: null,
    // TTL index: MongoDB deletes the document once expiresAt has passed.
    // The cleanup job only runs about once a minute, so the service also checks
    // the date on each visit. Docs with expiresAt = null are never deleted.
    index: { expires: 0 },
  },

  // Hash of the delete token that only the link's creator gets.
  // select: false so it's never returned unless we ask for it, e.g. it can't
  // leak through the stats endpoint.
  deleteToken: {
    type: String,
    select: false,
  },
}, {
  timestamps: true, // adds createdAt and updatedAt
});

const ShortUrl = mongoose.model("shortUrl", shortUrlSchema);

export default ShortUrl;   