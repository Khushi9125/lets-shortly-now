import urlSchema from "../models/shorturl.model.js";


// extras: { expiresAt, deleteTokenHash }, both optional
export const saveShortUrl = async (shortUrl , longUrl, userId, extras = {}) => {
  try {
    const newUrl = new urlSchema({
        short_url: shortUrl,
        full_url: longUrl,
        expiresAt: extras.expiresAt ?? null,
        deleteToken: extras.deleteTokenHash, // only the hash is stored, never the token itself
    });
    if (userId) {
      newUrl.user = userId;
    }
    await newUrl.save();
    return newUrl;
  } catch (error) {
    console.error("Failed to save shortened URL:", error.message);
    // Keep the original error as `cause` so errorHandler can still tell what
    // actually went wrong (DB down, duplicate id, ...) and respond accordingly.
    throw new Error("Failed to create short URL.", { cause: error });
  }
}

// Returns null if the short URL doesn't exist
export const findUrlfromShortUrl = async (shortUrl) => {
  return urlSchema.findOne({ short_url: shortUrl });
}

// Same as above but also loads deleteToken, which is select: false in the model
export const findUrlWithDeleteToken = async (shortUrl) => {
  return urlSchema.findOne({ short_url: shortUrl }).select("+deleteToken");
}

// A user's links, newest first.
// Sorting by _id works because ObjectIds start with their creation time, so this
// also orders old links that were saved before we had createdAt.
// The limit keeps one big account from pulling thousands of rows at once.
export const findUrlsByUser = async (userId, limit = 100) => {
  return urlSchema.find({ user: userId }).sort({ _id: -1 }).limit(limit);
}

export const incrementClicks = async (shortUrl) => {
  await urlSchema.updateOne({ short_url: shortUrl }, { $inc: { clicks: 1 } });
}

export const deleteShortUrl = async (shortUrl) => {
  await urlSchema.deleteOne({ short_url: shortUrl });
}
