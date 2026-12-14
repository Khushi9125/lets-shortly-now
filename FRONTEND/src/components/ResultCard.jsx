import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import CopyButton from "./CopyButton.jsx";

// ─────────────────────────────────────────────────────────────
// Shows the newly created short link with Copy, a QR code,
// and a button to download the QR code as an image.
//
// PROPS:
//   shortUrl    → "http://localhost:3000/abc1234"
//   originalUrl → "https://example.com/..."
//   expiresAt   → ISO date string, or null if it never expires
// ─────────────────────────────────────────────────────────────
export default function ResultCard({ shortUrl, originalUrl, expiresAt }) {
  // useRef = a "box" that holds a value WITHOUT causing re-renders.
  // Here it holds the actual <canvas> HTML element, so we can read its pixels.
  const qrRef = useRef(null);

  const handleDownloadQr = () => {
    const canvas = qrRef.current;                  // the real <canvas> element
    const link = document.createElement("a");      // make an invisible <a>…
    link.href = canvas.toDataURL("image/png");     // …pointing at the image data…
    link.download = `qr-${shortUrl.split("/").pop()}.png`; // …with a file name…
    link.click();                                  // …and "click" it to download
  };

  return (
    <div className="result-card">
      <div className="result-main">
        <p className="result-label">Your short link is ready</p>
        <div className="result-row">
          {/* target="_blank" opens a new tab; rel="noopener" is a security habit for that */}
          <a href={shortUrl} target="_blank" rel="noopener noreferrer" className="short-link">
            {shortUrl}
          </a>
          <CopyButton text={shortUrl} />
        </div>
        <p className="original" title={originalUrl}>→ {originalUrl}</p>
        <p className="expiry-note">
          {expiresAt ? `⏳ Expires ${new Date(expiresAt).toLocaleString()}` : "♾️ Never expires"}
        </p>
      </div>

      <div className="qr">
        {/* The QR code just ENCODES the short URL as a picture.
            Scanning it opens the link → which counts a click like any visit. */}
        <QRCodeCanvas
          value={shortUrl}
          size={112}
          marginSize={1}
          ref={qrRef}
          title={`QR code for ${shortUrl}`}
        />
        <button type="button" className="link-button" onClick={handleDownloadQr}>
          ⬇ Download QR
        </button>
      </div>
    </div>
  );
}
