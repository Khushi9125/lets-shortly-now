import { useEffect, useState } from "react";
import { getAnalytics } from "../api/shorturl.js";

// "2026-12-14" becomes "14 Dec". Adding T00:00 makes it parse as a local date
// rather than UTC midnight, which could shift it to the previous day.
const shortDate = (date) =>
  new Date(date + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });

// Click analytics for a single link (shortId): clicks per day as a bar chart,
// plus device and referrer breakdowns. The chart is plain divs and CSS, with
// each bar's height set as a percentage of the busiest day.
export default function AnalyticsPanel({ shortId }) {
  const [days, setDays] = useState(7);
  // The result is tagged with the request it came from ("my-link|7"). If that
  // doesn't match the current key we're still loading, so there's no need for a
  // separate loading state that would have to be set at the start of the effect.
  const [result, setResult] = useState({ key: null, data: null, error: "" });

  const key = `${shortId}|${days}`;
  const loading = result.key !== key;

  useEffect(() => {
    let ignore = false;
    // Send the user's timezone (e.g. "Asia/Kolkata") so days line up with their local dates.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    getAnalytics(shortId, days, tz)
      .then((data) => !ignore && setResult({ key: `${shortId}|${days}`, data, error: "" }))
      .catch((err) => !ignore && setResult({ key: `${shortId}|${days}`, data: null, error: err.message }));
    return () => {
      ignore = true;
    };
  }, [shortId, days]);

  const { data, error } = result;

  return (
    <div className="analytics">
      <div className="analytics-header">
        <strong>📊 Clicks</strong>
        {/* aria-pressed tells screen readers which range is selected */}
        <div className="range-toggle">
          {[7, 30].map((d) => (
            <button
              key={d}
              type="button"
              className={days === d ? "active" : ""}
              aria-pressed={days === d}
              onClick={() => setDays(d)}
            >
              {d} days
            </button>
          ))}
        </div>
      </div>

      {loading && <p className="muted">Loading…</p>}
      {!loading && error && <p className="error" role="alert">{error}</p>}
      {!loading && data && <AnalyticsBody data={data} />}
    </div>
  );
}

// Chart and breakdown lists, split out to keep the main component short.
function AnalyticsBody({ data }) {
  // At least 1 so we never divide by zero when there are no clicks.
  const max = Math.max(...data.perDay.map((d) => d.count), 1);
  const many = data.perDay.length > 7; // with 30 bars, only some get labels

  return (
    <>
      <p className="analytics-total">
        <strong>{data.totalInRange}</strong> clicks in the last {data.days} days ·{" "}
        {data.totalAllTime} all time
      </p>

      {data.totalInRange === 0 ? (
        <p className="muted">No clicks in this period yet. Share your link!</p>
      ) : (
        <div className="chart" role="img" aria-label={`Clicks per day for the last ${data.days} days`}>
          {data.perDay.map((d, i) => (
            <div key={d.date} className="bar-col" title={`${shortDate(d.date)}: ${d.count} clicks`}>
              {!many && d.count > 0 && <span className="bar-value">{d.count}</span>}
              {/* Bar height as a percentage of the busiest day */}
              <div className="bar" style={{ height: `${(d.count / max) * 100}%` }} />
              <span className="bar-label">
                {/* For 30 days, label every 5th day plus today so labels don't overlap */}
                {!many || i % 5 === 0 || i === data.perDay.length - 1 ? shortDate(d.date) : ""}
              </span>
            </div>
          ))}
        </div>
      )}

      {data.totalInRange > 0 && (
        <div className="breakdowns">
          <div>
            <h4>Devices</h4>
            <ul>
              {data.devices.map((d) => (
                <li key={d.device}>
                  {d.device === "mobile" ? "📱 Mobile" : "💻 Desktop"} <span>{d.count}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>Top sources</h4>
            <ul>
              {data.referrers.map((r) => (
                <li key={r.site}>
                  {r.site === "Direct" ? "🔗 Direct / QR" : r.site} <span>{r.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
