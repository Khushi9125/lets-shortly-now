import { useState } from "react";
import { API_URL } from "../api/shorturl.js";

// e.g. "localhost:3000/", shown in front of the custom name input
const PREFIX = API_URL.replace(/^https?:\/\//, "") + "/";

// The URL form. It only collects input and passes it to onShorten(url,
// customName, expiresIn) from App; the actual request happens there.
// loading disables the inputs while a request is in flight.
export default function ShortenForm({ onShorten, loading }) {
  const [url, setUrl] = useState("");
  const [customName, setCustomName] = useState("");
  const [expiresIn, setExpiresIn] = useState(""); // "" means never

  const handleSubmit = async (e) => {
    e.preventDefault();          // stop the default full-page form submit
    const ok = await onShorten(url, customName, expiresIn);
    if (ok) {                    // only clear the inputs if it worked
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
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={loading}
          autoFocus
          aria-label="Link to shorten"
        />
        <button type="submit" disabled={loading}>
          {loading ? "Shortening…" : "Shorten"}
        </button>
      </div>

      <div className="form-row">
        {/* Optional custom name, displayed after the host prefix */}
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

        {/* Controlled the same way as the inputs. Option values have to match
            the keys of EXPIRY_OPTIONS on the backend. */}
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
