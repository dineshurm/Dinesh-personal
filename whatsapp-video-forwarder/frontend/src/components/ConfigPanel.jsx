import { useState } from 'react';

export default function ConfigPanel({ isReady, groups, contacts, config, onSave, onRefresh }) {
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sourceGroupId, setSourceGroupId] = useState(config.sourceGroupId || '');
  const [targetContactId, setTargetContactId] = useState(config.targetContactId || '');

  // Keep local state in sync when config changes from socket
  const syncedSource = config.sourceGroupId || '';
  const syncedTarget = config.targetContactId || '';

  const handleSave = async () => {
    setSaving(true);
    const selectedGroup = groups.find((g) => g.id === sourceGroupId);
    const selectedContact = contacts.find((c) => c.id === targetContactId);
    await onSave({
      sourceGroupId: sourceGroupId || null,
      sourceGroupName: selectedGroup?.name || null,
      targetContactId: targetContactId || null,
      targetContactName: selectedContact?.name || null,
    });
    setSaving(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setTimeout(() => setRefreshing(false), 2000);
  };

  const hasChanges = sourceGroupId !== syncedSource || targetContactId !== syncedTarget;

  return (
    <div className="config-panel">
      {!isReady && (
        <div className="notice warning">
          WhatsApp is not connected. Connect first to load your groups and contacts.
        </div>
      )}

      {isReady && config.sourceGroupId && config.targetContactId && (
        <div className="notice success">
          Forwarding is active. Videos from <strong>{config.sourceGroupName || config.sourceGroupId}</strong> will be
          sent to <strong>{config.targetContactName || config.targetContactId}</strong>.
        </div>
      )}

      <div className="form-section">
        <div className="form-row">
          <label className="form-label">Source Group</label>
          <p className="form-hint">Videos posted in this group will be forwarded.</p>
          <select
            className="form-select"
            value={sourceGroupId}
            onChange={(e) => setSourceGroupId(e.target.value)}
            disabled={!isReady}
          >
            <option value="">— Select a group —</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <label className="form-label">Forward To</label>
          <p className="form-hint">The contact who will receive the forwarded videos.</p>
          <select
            className="form-select"
            value={targetContactId}
            onChange={(e) => setTargetContactId(e.target.value)}
            disabled={!isReady}
          >
            <option value="">— Select a contact —</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-actions">
        <button
          className="btn btn-secondary"
          onClick={handleRefresh}
          disabled={!isReady || refreshing}
        >
          {refreshing ? 'Refreshing…' : 'Refresh Lists'}
        </button>
        <button
          className="btn btn-primary"
          onClick={handleSave}
          disabled={!isReady || saving || !hasChanges}
        >
          {saving ? 'Saving…' : 'Save Configuration'}
        </button>
      </div>

      <div className="info-box">
        <h3 className="info-title">How it works</h3>
        <ol className="info-list">
          <li>This app runs on your PC and stays connected to WhatsApp Web.</li>
          <li>Every video posted in the selected group is automatically forwarded to your chosen contact.</li>
          <li>Keep the backend running (or use a startup script) for continuous forwarding.</li>
        </ol>
      </div>
    </div>
  );
}
