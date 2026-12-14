import { useState } from "react";

// Login and register share one form; register just adds a name field.
// onSubmit(mode, { name, email, password }) resolves to true on success,
// onCancel closes the form, and loading disables the submit button.
export default function AuthForm({ onSubmit, onCancel, loading }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const isRegister = mode === "register";

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = await onSubmit(mode, { name, email, password });
    if (ok) setPassword(""); // don't keep the password around after a successful login
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h2>{isRegister ? "Create an account" : "Log in"}</h2>

      {isRegister && (
        <input
          type="text"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          required
        />
      )}
      <input
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
        required
      />
      {/* autoComplete lets password managers save and fill this correctly */}
      <input
        type="password"
        placeholder={isRegister ? "Password (at least 6 characters)" : "Password"}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete={isRegister ? "new-password" : "current-password"}
        minLength={isRegister ? 6 : undefined}
        required
      />

      <div className="auth-actions">
        <button type="submit" disabled={loading}>
          {loading ? "Please wait…" : isRegister ? "Sign up" : "Log in"}
        </button>
        <button type="button" className="link-button" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <p className="auth-switch">
        {isRegister ? "Already have an account?" : "New here?"}{" "}
        <button
          type="button"
          className="link-button"
          onClick={() => setMode(isRegister ? "login" : "register")}
        >
          {isRegister ? "Log in" : "Create an account"}
        </button>
      </p>
    </form>
  );
}
