import { useEffect, useState } from "react";
import { getShortId, getStats } from "../api/shorturl.js";
import LinkStatus from "./LinkStatus.jsx";
import CopyButton from "./CopyButton.jsx";

// Fetches stats for all links in parallel and returns them keyed by short id,
// e.g. { "my-insta": { clicks: 12, expired: false, ... } }.
// Each request catches its own error so one missing link doesn't fail the rest.
// Lives outside the component since it doesn't touch any state.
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

// Links created in this browser (guest mode), with click counts, expiry and
// a delete button. links is the array saved in localStorage
// ([{ shortUrl, originalUrl, expiresAt, deleteToken }]); onDelete(link) is App's handler.
export default function RecentLinks({ links, onDelete }) {
  const [stats, setStats] = useState({});
  const [refreshing, setRefreshing] = useState(false);

  // Load stats when the list changes, and again whenever the tab regains focus
  // (e.g. after opening a link in a new tab) so the counts stay fresh.
  useEffect(() => {
    if (links.length === 0) return;

    // If links changes while a request is still pending, ignore lets us drop
    // that stale response instead of overwriting newer stats.
    let ignore = false;
    const load = () =>
      fetchAllStats(links).then((result) => {
        if (!ignore) setStats(result);
      });

    load();
    window.addEventListener("focus", load);

    // Cleanup runs before the next effect and on unmount, so focus listeners
    // don't pile up.
    return () => {
      ignore = true;
      window.removeEventListener("focus", load);
    };
  }, [links]);

  // refreshing is set here in the click handler rather than in the effect,
  // since setting state at the start of an effect causes an extra render.
  const handleRefresh = async () => {
    setRefreshing(true);
    setStats(await fetchAllStats(links));
    setRefreshing(false);
  };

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
