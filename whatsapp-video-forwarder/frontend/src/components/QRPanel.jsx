export default function QRPanel({ qrDataUrl }) {
  return (
    <div className="qr-panel">
      <div className="qr-card">
        <h2 className="qr-title">Scan with WhatsApp</h2>
        <p className="qr-subtitle">
          Open WhatsApp on your phone → Menu → Linked Devices → Link a Device
        </p>
        {qrDataUrl ? (
          <img className="qr-image" src={qrDataUrl} alt="WhatsApp QR Code" />
        ) : (
          <div className="qr-placeholder">
            <div className="spinner" />
            <p>Generating QR code…</p>
          </div>
        )}
        <p className="qr-note">The QR code refreshes automatically if it expires.</p>
      </div>
    </div>
  );
}
