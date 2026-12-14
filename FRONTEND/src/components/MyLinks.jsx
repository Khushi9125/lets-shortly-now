import { Fragment, useEffect, useState } from "react";
import { getMyLinks } from "../api/shorturl.js";
import LinkStatus from "./LinkStatus.jsx";
import CopyButton from "./CopyButton.jsx";
import AnalyticsPanel from "./AnalyticsPanel.jsx";

// The logged-in user's links, loaded from their account rather than this
// browser, so the same list shows up on any device. Unlike RecentLinks (one
// stats request per link from localStorage), this is a single request.
//
// reloadKey is a counter App bumps after a create or delete; it's in the
// effect's dependencies so a change triggers a refetch.
// onDelete(link) is App's delete handler.
export default function MyLinks({ reloadKey, onDelete }) {
  const [links, setLinks] = useState(null); // null while the first load is pending
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [openId, setOpenId] = useState(null); // link whose analytics are open, one at a time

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
    // Refetch when the tab regains focus so click counts stay current.
    // The cleanup removes the listener again when reloadKey changes or on unmount.
    window.addEventListener("focus", load);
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
          {/* Fragment adds no DOM element, so each link can render two <li>s
              (the row and its chart) under a single key. */}
          {links.map((link) => (
            <Fragment key={link.shortId}>
              <li className={link.expired ? "is-expired" : ""}>
                <a href={link.shortUrl} target="_blank" rel="noopener noreferrer">
                  {link.shortUrl.replace(/^https?:\/\//, "")}
                </a>
                <span className="original-small" title={link.originalUrl}>
                  {link.originalUrl}
                </span>
                {/* The link already has clicks, expired and expiresAt, so it works as stats */}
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
                  {/* Using reloadKey as the key remounts the panel, so it refetches after a create or delete */}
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
