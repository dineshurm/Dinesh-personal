const STATE_LABELS = {
  connecting: { label: 'Connecting…', color: '#8696a0', dot: '#8696a0' },
  connected_waiting: { label: 'Waiting for WhatsApp…', color: '#8696a0', dot: '#8696a0' },
  qr: { label: 'Scan QR Code', color: '#ffd700', dot: '#ffd700' },
  loading: { label: 'Loading…', color: '#8696a0', dot: '#8696a0' },
  authenticated: { label: 'Authenticated', color: '#25d366', dot: '#25d366' },
  ready: { label: 'Connected', color: '#25d366', dot: '#25d366' },
  disconnected: { label: 'Disconnected', color: '#f56565', dot: '#f56565' },
  auth_failure: { label: 'Auth Failed', color: '#f56565', dot: '#f56565' },
};

export default function StatusBar({ status }) {
  const info = STATE_LABELS[status.state] || STATE_LABELS.connecting;
  return (
    <div className="status-bar" style={{ color: info.color }}>
      <span className="status-dot" style={{ background: info.dot }} />
      <span className="status-label">{info.label}</span>
      {status.percent != null && <span className="status-percent"> {status.percent}%</span>}
    </div>
  );
}
