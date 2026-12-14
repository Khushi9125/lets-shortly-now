import { useEffect, useState } from "react";
import { getShortId, getStats } from "../api/shorturl.js";
import LinkStatus from "./LinkStatus.jsx";
import CopyButton from "./CopyButton.jsx";

// Ask the backend for every link's stats AT THE SAME TIME.
// Promise.all waits for all of them; .catch(() => null) means one
// failed link (e.g. deleted) doesn't break the whole list.
// Returns { "my-insta": { clicks: 12, expired: false, ... }, ... }
//
// It's OUTSIDE the component because it doesn't use any state:
// it just takes links in and gives stats back (a "pure" helper).
async function fetchAllStats(links) {
  const results = await Promise.all(
    links.map((link) => getStats(getShortId(link.shortUrl)).catch(() => null))
  );
  const byId = {};
  results.forEach((stats) => {
    if (stats) byId[stats.shortId] = stats;
  });
  return byId;
}

// ─────────────────────────────────────────────────────────────
// A list of links created in this browser, with click counts,
// expiry, and a delete button.
//
// PROPS:
//   links    → array like [{ shortUrl, originalUrl, expiresAt, deleteToken }, ...]
//   onDelete → function(link) from App, called when 🗑 is clicked
//
// STATE:
//   stats      → { "my-insta": { clicks, expired, ... }, ... } from the backend
//   refreshing → true while the Refresh button is loading
// ─────────────────────────────────────────────────────────────
export default function RecentLinks({ links, onDelete }) {
  const [stats, setStats] = useState({});
  const [refreshing, setRefreshing] = useState(false);

  // Load stats when the list appears or changes, AND whenever you come
  // back to this tab (click a link → new tab opens → return → fresh count).
  useEffect(() => {
    if (links.length === 0) return;

    // `ignore` protects against a RACE: if `links` changes while an old
    // request is still loading, the old (out-of-date) answer is thrown away.
    let ignore = false;
    const load = () =>
      fetchAllStats(links).then((result) => {
        if (!ignore) setStats(result);
      });

    load();
    window.addEventListener("focus", load);

    // CLEANUP: runs before the effect runs again, or when the component
    // disappears. Without it, old listeners would pile up.
    return () => {
      ignore = true;
      window.removeEventListener("focus", load);
    };
  }, [links]); // re-run only when the list of links changes

  // The Refresh button. We set `refreshing` here, in the click EVENT,
  // not inside the effect (setting state at the start of an effect causes extra renders).
  const handleRefresh = async () => {
    setRefreshing(true);
    setStats(await fetchAllStats(links));
    setRefreshing(false);
  };

  // Nothing to show? Render nothing (null = "no HTML").
  if (links.length === 0) return null;

  return (
    <section className="recent">
      <div className="recent-header">
        <h2>Recent links</h2>
        <button type="button" className="link-button" onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? "Refreshing…" : "↻ Refresh"}
        </button>
      </div>
      <ul>
        {/* .map() turns each item into a <li>.
            `key` must be unique: React uses it to track which item is which. */}
        {links.map((link) => {
          const linkStats = stats[getShortId(link.shortUrl)];
          return (
            <li key={link.shortUrl} className={linkStats?.expired ? "is-expired" : ""}>
              <a href={link.shortUrl} target="_blank" rel="noopener noreferrer">
                {link.shortUrl.replace(/^https?:\/\//, "")}
              </a>
              <span className="original-small" title={link.originalUrl}>
                {link.originalUrl}
              </span>
              <LinkStatus stats={linkStats} fallbackExpiresAt={link.expiresAt} />
              <CopyButton text={link.shortUrl} small />
              <button
                type="button"
                className="icon-button"
                onClick={() => onDelete(link)}
                title={link.deleteToken ? "Delete this link" : "Remove from this list"}
                aria-label={`Delete ${link.shortUrl}`}
              >
                🗑
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
