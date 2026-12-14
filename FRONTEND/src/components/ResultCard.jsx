import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import CopyButton from "./CopyButton.jsx";

// Shows the link that was just created, with a copy button, a QR code and
// a QR download. expiresAt is an ISO date string, or null if it never expires.
export default function ResultCard({ shortUrl, originalUrl, expiresAt }) {
  // Ref to the QR code's <canvas> element so we can export it as a PNG.
  const qrRef = useRef(null);

  const handleDownloadQr = () => {
    // Trigger the download through a temporary <a> that points at the image data.
    const canvas = qrRef.current;
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `qr-${shortUrl.split("/").pop()}.png`;
    link.click();
  };

  return (
    <div className="result-card">
      <div className="result-main">
        <p className="result-label">Your short link is ready</p>
        <div className="result-row">
          {/* noopener stops the new tab from getting access to this page via window.opener */}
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
        {/* Encodes the short URL, so a scan goes through the redirect and counts as a click. */}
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
