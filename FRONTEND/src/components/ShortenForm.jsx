import { useState } from "react";
import { API_URL } from "../api/shorturl.js";

// "http://localhost:3000" → "localhost:3000/" (shown in front of the custom name box)
const PREFIX = API_URL.replace(/^https?:\/\//, "") + "/";

// ─────────────────────────────────────────────────────────────
// The text boxes + button.
//
// PROPS (inputs from the parent, App.jsx):
//   onShorten(url, customName, expiresIn) → function to call when the user submits
//   loading                    → true while waiting for the backend
//
// This component doesn't know HOW links are shortened.
// It just collects the text and hands it to the parent.
// ─────────────────────────────────────────────────────────────
export default function ShortenForm({ onShorten, loading }) {
  // STATE: what's typed in each box. Changing it re-renders the component.
  const [url, setUrl] = useState("");
  const [customName, setCustomName] = useState("");
  const [expiresIn, setExpiresIn] = useState(""); // "" = never

  const handleSubmit = async (e) => {
    e.preventDefault();          // stop the browser reloading the page (default form behaviour)
    const ok = await onShorten(url, customName, expiresIn);
    if (ok) {                    // clear the boxes only if it worked
      setUrl("");
      setCustomName("");
      setExpiresIn("");
    }
  };

  return (
    <form className="shorten-form" onSubmit={handleSubmit}>
      <div className="form-row">
        <input
          type="text"
          placeholder="Paste a long link, e.g. https://example.com/very/long/page"
          value={url}                              // input shows the state…
          onChange={(e) => setUrl(e.target.value)} // …and typing updates the state
          disabled={loading}
          autoFocus
          aria-label="Link to shorten"
        />
        <button type="submit" disabled={loading}>
          {loading ? "Shortening…" : "Shorten"}
        </button>
      </div>

      <div className="form-row">
        {/* Optional custom name, shown as "localhost:3000/ [my-insta]" */}
        <label className="custom-name">
          <span className="prefix">{PREFIX}</span>
          <input
            type="text"
            placeholder="custom-name (optional)"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            disabled={loading}
            maxLength={30}
            aria-label="Custom short name (optional)"
          />
        </label>

        {/* A <select> is "controlled" the same way as an <input>: value + onChange.
            The option VALUES must match the backend's EXPIRY_OPTIONS keys. */}
        <select
          value={expiresIn}
          onChange={(e) => setExpiresIn(e.target.value)}
          disabled={loading}
          aria-label="When the link expires"
        >
          <option value="">Never expires</option>
          <option value="1h">Expires in 1 hour</option>
          <option value="1d">Expires in 1 day</option>
          <option value="7d">Expires in 7 days</option>
          <option value="30d">Expires in 30 days</option>
        </select>
      </div>
    </form>
  );
}
