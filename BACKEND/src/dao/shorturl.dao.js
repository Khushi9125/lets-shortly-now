import urlSchema from "../models/shorturl.model.js";


// extras = { expiresAt, deleteTokenHash } (both optional)
export const saveShortUrl = async (shortUrl , longUrl, userId, extras = {}) => {
  try {
    const newUrl = new urlSchema({
        short_url: shortUrl,
        full_url: longUrl,
        expiresAt: extras.expiresAt ?? null,
        deleteToken: extras.deleteTokenHash, // the HASH, never the real secret
    });
    if (userId) {
      newUrl.user = userId; // Associate the short URL with the user (field name must match the model)
    }
    await newUrl.save();
    return newUrl;
  } catch (error) {
    console.error("Failed to save shortened URL:", error.message);
    // { cause } keeps the ORIGINAL error attached, so the errorHandler can
    // still tell WHY it failed (DB down? duplicate id?) and pick the right message.
    throw new Error("Failed to create short URL.", { cause: error });
  }
}

// Returns the URL document, or null if the short URL doesn't exist
export const findUrlfromShortUrl = async (shortUrl) => {
  return urlSchema.findOne({ short_url: shortUrl });
}

// Same as above, but ALSO loads the deleteToken hash
// (it's hidden by default because of `select: false` in the model)
export const findUrlWithDeleteToken = async (shortUrl) => {
  return urlSchema.findOne({ short_url: shortUrl }).select("+deleteToken");
}

// All links made by one user, newest first.
// Sorting by _id works because a MongoDB ObjectId starts with the time it was
// created, so it also sorts old links that were saved before createdAt existed.
// .limit() stops one huge account from loading thousands of rows at once.
export const findUrlsByUser = async (userId, limit = 100) => {
  return urlSchema.find({ user: userId }).sort({ _id: -1 }).limit(limit);
}

export const incrementClicks = async (shortUrl) => {
  await urlSchema.updateOne({ short_url: shortUrl }, { $inc: { clicks: 1 } });
}

export const deleteShortUrl = async (shortUrl) => {
  await urlSchema.deleteOne({ short_url: shortUrl });
}
