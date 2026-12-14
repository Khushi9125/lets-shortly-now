import { useEffect, useRef, useState } from "react";

// Copy-to-clipboard button used in ResultCard, RecentLinks and MyLinks.
// text is what gets copied. small switches to the compact icon version used
// in the lists; otherwise it's a full button with a text label.
export default function CopyButton({ text, small = false }) {
  // "idle", "copied" or "failed"
  const [state, setState] = useState("idle");
  const timerRef = useRef(null); // kept in a ref so it survives re-renders and can be cleared

  // Clear the reset timer on unmount (e.g. the link was deleted) so it
  // doesn't try to update a component that's gone.
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      // The browser can block clipboard access, e.g. on a non-HTTPS page.
      setState("failed");
    }
    clearTimeout(timerRef.current);                        // restart the timer on repeat clicks
    timerRef.current = setTimeout(() => setState("idle"), 2000); // reset the label after 2s
  };

  const labels = small
    ? { idle: "📋", copied: "✓", failed: "✗" }
    : { idle: "Copy", copied: "Copied ✓", failed: "Copy failed" };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`${small ? "icon-button copy-icon" : ""} ${state === "copied" ? "copied" : ""}`.trim()}
      title={state === "copied" ? "Copied!" : "Copy short link"}
      aria-label={`Copy ${text}`}
    >
      {labels[state]}
    </button>
  );
}
