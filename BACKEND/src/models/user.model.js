import mongoose from "mongoose";

// Model name "User" → MongoDB collection "users".
// It MUST be called "User" because shorturl.model.js points to it with ref: "User".
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,     // one account per email (MongoDB creates a unique index)
      lowercase: true,  // "Ana@Mail.com" and "ana@mail.com" are the same person
      trim: true,
    },
    // ⚠️ This is the bcrypt HASH, never the real password.
    // select: false → it's NOT returned by normal queries, so it can't leak by accident.
    password: {
      type: String,
      required: true,
      select: false,
    },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
export default User;
