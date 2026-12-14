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

  // When the link stops working. null/missing = never expires.
  expiresAt: {
    type: Date,
    default: null,
    // TTL index: MongoDB itself DELETES the document once expiresAt has passed.
    // (A background job checks about once a minute, so it can be up to ~60s late.
    //  That's why the service ALSO checks the date when someone visits.)
    // Documents where expiresAt is null are never deleted.
    index: { expires: 0 },
  },

  // Secret key given ONLY to whoever created the link; needed to delete it.
  // select: false → never included in query results unless asked for explicitly,
  // so it can't leak by accident (e.g. through the stats endpoint).
  deleteToken: {
    type: String,
    select: false,
  },
}, {
  timestamps: true, // Mongoose adds createdAt and updatedAt automatically
});

const ShortUrl = mongoose.model("shortUrl", shortUrlSchema);

export default ShortUrl;   