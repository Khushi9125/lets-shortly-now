// Shared by RecentLinks and MyLinks, so the status looks the same in both lists.
// (Write it once, use it twice. If you change it here, both lists update.)

// "2026-12-21T..." → "6d left" / "5h left" / "12m left"
function timeLeft(expiresAt) {
  const ms = new Date(expiresAt) - Date.now();
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)}m left`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h left`;
  return `${Math.round(hours / 24)}d left`;
}

// Shows "👆 3 clicks · ⏳ 2d left", "Expired", or "–" (not loaded / gone).
// Props:
//   stats             → { clicks, expired, expiresAt } from the backend, or undefined
//   fallbackExpiresAt → expiry we already know (used if stats has none)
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
