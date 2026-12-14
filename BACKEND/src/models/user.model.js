import mongoose from "mongoose";

// Has to be named "User" because shorturl.model.js references it with ref: "User".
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
      unique: true,     // one account per email (creates a unique index)
      lowercase: true,  // so "Ana@Mail.com" and "ana@mail.com" are the same account
      trim: true,
    },
    // Stores the bcrypt hash, not the actual password.
    // select: false keeps it out of normal queries so it can't leak by accident.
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
