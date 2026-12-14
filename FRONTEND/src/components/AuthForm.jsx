import { useState } from "react";

// One form, two modes: "login" or "register".
// Register just shows one extra box (name). Less code than two separate forms!
//
// Props:
//   onSubmit(mode, { name, email, password }) → returns true if it worked
//   onCancel()  → close the form
//   loading     → disable the button while waiting
export default function AuthForm({ onSubmit, onCancel, loading }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const isRegister = mode === "register";

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = await onSubmit(mode, { name, email, password });
    if (ok) setPassword(""); // never keep a password in memory longer than needed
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
      {/* type="password" hides the text with dots.
          autoComplete helps the browser's password manager save/fill it. */}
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
