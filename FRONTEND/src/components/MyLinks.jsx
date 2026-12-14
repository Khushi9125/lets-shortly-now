import { Fragment, useEffect, useState } from "react";
import { getMyLinks } from "../api/shorturl.js";
import LinkStatus from "./LinkStatus.jsx";
import CopyButton from "./CopyButton.jsx";
import AnalyticsPanel from "./AnalyticsPanel.jsx";

// ─────────────────────────────────────────────────────────────
// Every link YOU made, loaded from your account (not from this browser).
// Log in on your phone → the same list shows up there.
//
// Difference from RecentLinks:
//   RecentLinks → list lives in localStorage, 1 stats request PER link
//   MyLinks     → list lives in the database, 1 request for EVERYTHING
//
// PROPS:
//   reloadKey → a number App increases after creating/deleting a link.
//               When it changes, the effect below runs again → fresh list.
//   onDelete  → function(link) from App, called when 🗑 is clicked
// ─────────────────────────────────────────────────────────────
export default function MyLinks({ reloadKey, onDelete }) {
  const [links, setLinks] = useState(null); // null = still loading
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [openId, setOpenId] = useState(null); // which link's chart is open (only one at a time)

  useEffect(() => {
    let ignore = false;
    const load = () =>
      getMyLinks()
        .then((data) => {
          if (!ignore) {
            setLinks(data.links);
            setError("");
          }
        })
        .catch((err) => {
          if (!ignore) setError(err.message);
        });

    load();
    window.addEventListener("focus", load); // come back to the tab → fresh click counts
    return () => {
      ignore = true;
      window.removeEventListener("focus", load);
    };
  }, [reloadKey]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      setLinks((await getMyLinks()).links);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section className="recent">
      <div className="recent-header">
        <h2>My links{links ? ` (${links.length})` : ""}</h2>
        <button type="button" className="link-button" onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? "Refreshing…" : "↻ Refresh"}
        </button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {links === null && !error && <p className="muted">Loading your links…</p>}
      {links?.length === 0 && <p className="muted">You haven't made any links yet. Shorten one above!</p>}

      {links?.length > 0 && (
        <ul>
          {/* Fragment = a wrapper that adds NO HTML, so each link can render
              TWO <li>s (the row + its chart) while still having one `key`. */}
          {links.map((link) => (
            <Fragment key={link.shortId}>
              <li className={link.expired ? "is-expired" : ""}>
                <a href={link.shortUrl} target="_blank" rel="noopener noreferrer">
                  {link.shortUrl.replace(/^https?:\/\//, "")}
                </a>
                <span className="original-small" title={link.originalUrl}>
                  {link.originalUrl}
                </span>
                {/* The link object already has clicks/expired/expiresAt, so it IS the stats */}
                <LinkStatus stats={link} />
                <button
                  type="button"
                  className={`icon-button stats-icon ${openId === link.shortId ? "active" : ""}`}
                  onClick={() => setOpenId(openId === link.shortId ? null : link.shortId)}
                  title="Show click analytics"
                  aria-label={`Analytics for ${link.shortUrl}`}
                  aria-expanded={openId === link.shortId}
                >
                  📊
                </button>
                <CopyButton text={link.shortUrl} small />
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => onDelete(link)}
                  title="Delete this link"
                  aria-label={`Delete ${link.shortUrl}`}
                >
                  🗑
                </button>
              </li>
              {openId === link.shortId && (
                <li className="analytics-row">
                  {/* reloadKey in the key → the chart reloads after you make/delete links */}
                  <AnalyticsPanel key={reloadKey} shortId={link.shortId} />
                </li>
              )}
            </Fragment>
          ))}
        </ul>
      )}
    </section>
  );
}
