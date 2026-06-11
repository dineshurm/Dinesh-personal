function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
}

function StatusChip({ status }) {
  const map = {
    forwarding: { label: 'Forwarding…', cls: 'chip-pending' },
    success: { label: 'Sent', cls: 'chip-success' },
    error: { label: 'Failed', cls: 'chip-error' },
  };
  const s = map[status] || map.forwarding;
  return <span className={`chip ${s.cls}`}>{s.label}</span>;
}

export default function ForwardLog({ log, onClear, config }) {
  return (
    <div className="log-panel">
      <div className="log-header">
        <div className="log-header-text">
          {log.length === 0 ? (
            <p className="log-empty">No videos forwarded yet.</p>
          ) : (
            <p className="log-count">{log.length} video{log.length !== 1 ? 's' : ''} forwarded</p>
          )}
          {config.sourceGroupName && (
            <p className="log-route">
              {config.sourceGroupName} → {config.targetContactName || config.targetContactId}
            </p>
          )}
        </div>
        {log.length > 0 && (
          <button className="btn btn-danger-sm" onClick={onClear}>Clear</button>
        )}
      </div>

      <div className="log-list">
        {log.map((entry) => (
          <div key={entry.id || entry.timestamp} className="log-entry">
            <div className="log-entry-top">
              <span className="log-time">{formatTime(entry.timestamp)}</span>
              <StatusChip status={entry.status} />
            </div>
            {entry.caption && <p className="log-caption">{entry.caption}</p>}
            {entry.error && <p className="log-error">{entry.error}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
