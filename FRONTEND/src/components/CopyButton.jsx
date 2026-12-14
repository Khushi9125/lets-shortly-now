import { useEffect, useRef, useState } from "react";

// ─────────────────────────────────────────────────────────────
// A reusable "Copy" button. Used in ResultCard, RecentLinks and MyLinks.
//
// PROPS:
//   text  → what to copy (the short URL)
//   small → true = compact icon style for the lists (📋 / ✓)
//           false = big button with a label ("Copy" / "Copied ✓")
// ─────────────────────────────────────────────────────────────
export default function CopyButton({ text, small = false }) {
  // "idle" | "copied" | "failed"
  const [state, setState] = useState("idle");
  const timerRef = useRef(null); // remembers the timer so we can cancel it

  // Cleanup: if the button disappears (e.g. link deleted) before the
  // 2 seconds are over, cancel the timer so it doesn't update a removed component.
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text); // browser's built-in clipboard API
      setState("copied");
    } catch {
      // Happens if the browser blocks clipboard access (e.g. a non-https site)
      setState("failed");
    }
    clearTimeout(timerRef.current);                        // clicked twice? restart the 2s
    timerRef.current = setTimeout(() => setState("idle"), 2000); // back to normal after 2s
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
