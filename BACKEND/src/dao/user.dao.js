import User from "../models/user.model.js";

export const createUser = async (name, email, passwordHash) => {
  return User.create({ name, email, password: passwordHash });
};

// Pass withPassword = true only for login, where we need the hash to compare.
// "+password" overrides select: false on the model.
export const findUserByEmail = async (email, withPassword = false) => {
  const query = User.findOne({ email: email.toLowerCase() });
  return withPassword ? query.select("+password") : query;
};

export const findUserById = async (id) => {
  return User.findById(id);
};
