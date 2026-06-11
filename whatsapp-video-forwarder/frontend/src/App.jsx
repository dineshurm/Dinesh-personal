import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import StatusBar from './components/StatusBar.jsx';
import QRPanel from './components/QRPanel.jsx';
import ConfigPanel from './components/ConfigPanel.jsx';
import ForwardLog from './components/ForwardLog.jsx';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || '';

export default function App() {
  const [status, setStatus] = useState({ state: 'connecting' });
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [groups, setGroups] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [config, setConfig] = useState({ sourceGroupId: null, sourceGroupName: null, targetContactId: null, targetContactName: null });
  const [log, setLog] = useState([]);
  const [activeTab, setActiveTab] = useState('setup');
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = io(BACKEND_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => setStatus((s) => s.state === 'connecting' ? { state: 'connected_waiting' } : s));
    socket.on('disconnect', () => setStatus({ state: 'disconnected' }));
    socket.on('status', (s) => {
      setStatus(s);
      if (s.state === 'ready') setQrDataUrl(null);
    });
    socket.on('qr', (url) => setQrDataUrl(url));
    socket.on('groups', (g) => setGroups(g));
    socket.on('contacts', (c) => setContacts(c));
    socket.on('config', (c) => setConfig(c));
    socket.on('log', (entries) => setLog(entries));
    socket.on('forwarded', (entry) => {
      setLog((prev) => [entry, ...prev].slice(0, 500));
    });
    socket.on('forwarded_update', (entry) => {
      setLog((prev) => prev.map((e) => (e.id === entry.id ? entry : e)));
    });
    socket.on('log_cleared', () => setLog([]));

    return () => socket.disconnect();
  }, []);

  const saveConfig = async (patch) => {
    const next = { ...config, ...patch };
    setConfig(next);
    await fetch(`${BACKEND_URL}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  };

  const clearLog = async () => {
    await fetch(`${BACKEND_URL}/api/log`, { method: 'DELETE' });
  };

  const refreshChats = async () => {
    await fetch(`${BACKEND_URL}/api/refresh`, { method: 'POST' });
  };

  const isReady = status.state === 'ready';
  const needsQR = status.state === 'qr';
  const isConfigured = config.sourceGroupId && config.targetContactId;

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-title">
          <span className="app-icon">📹</span>
          <span>WA Video Forwarder</span>
        </div>
        <StatusBar status={status} />
      </header>

      {needsQR && <QRPanel qrDataUrl={qrDataUrl} />}

      {!needsQR && (
        <>
          <nav className="tabs">
            <button className={activeTab === 'setup' ? 'tab active' : 'tab'} onClick={() => setActiveTab('setup')}>
              Setup
            </button>
            <button className={activeTab === 'log' ? 'tab active' : 'tab'} onClick={() => setActiveTab('log')}>
              Log {log.length > 0 && <span className="badge">{log.length}</span>}
            </button>
          </nav>

          {activeTab === 'setup' && (
            <ConfigPanel
              isReady={isReady}
              groups={groups}
              contacts={contacts}
              config={config}
              onSave={saveConfig}
              onRefresh={refreshChats}
            />
          )}

          {activeTab === 'log' && (
            <ForwardLog log={log} onClear={clearLog} config={config} />
          )}
        </>
      )}
    </div>
  );
}
