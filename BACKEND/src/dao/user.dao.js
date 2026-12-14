import User from "../models/user.model.js";

// DAO = the only place that talks to the "users" collection.

export const createUser = async (name, email, passwordHash) => {
  return User.create({ name, email, password: passwordHash });
};

// withPassword = true only during LOGIN, where we need the hash to compare.
// "+password" overrides the select: false in the model.
export const findUserByEmail = async (email, withPassword = false) => {
  const query = User.findOne({ email: email.toLowerCase() });
  return withPassword ? query.select("+password") : query;
};

export const findUserById = async (id) => {
  return User.findById(id);
};
