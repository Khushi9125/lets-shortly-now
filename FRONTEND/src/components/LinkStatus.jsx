// Click count and expiry status, shared by RecentLinks and MyLinks so both
// lists look the same.

// Turns an expiry date into "6d left", "5h left" or "12m left".
function timeLeft(expiresAt) {
  const ms = new Date(expiresAt) - Date.now();
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)}m left`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h left`;
  return `${Math.round(hours / 24)}d left`;
}

// Renders the click count and time left, "Expired", or a dash when stats
// haven't loaded or the link is gone. stats is { clicks, expired, expiresAt }
// from the backend; fallbackExpiresAt is used when stats has no expiry.
export default function LinkStatus({ stats, fallbackExpiresAt }) {
  if (!stats) return <span className="status muted">–</span>;
  if (stats.expired) return <span className="status expired">Expired</span>;

  const clickText = `👆 ${stats.clicks} ${stats.clicks === 1 ? "click" : "clicks"}`;
  const expiresAt = stats.expiresAt ?? fallbackExpiresAt;
  return (
    <span className="status">
      {clickText}
      {expiresAt && (
        <span className="expiry" title={`Expires ${new Date(expiresAt).toLocaleString()}`}>
          {" · ⏳ "}
          {timeLeft(expiresAt)}
        </span>
      )}
    </span>
  );
}
