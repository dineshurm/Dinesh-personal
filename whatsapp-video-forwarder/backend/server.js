const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

const CONFIG_FILE = path.join(__dirname, 'config.json');
const LOG_FILE = path.join(__dirname, 'forward_log.json');

let config = { sourceGroupId: null, sourceGroupName: null, targetContactId: null, targetContactName: null };
let forwardLog = [];
let clientStatus = 'disconnected';
let cachedGroups = [];
let cachedContacts = [];

if (fs.existsSync(CONFIG_FILE)) {
  try { config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch (_) {}
}
if (fs.existsSync(LOG_FILE)) {
  try { forwardLog = JSON.parse(fs.readFileSync(LOG_FILE, 'utf8')); } catch (_) {}
}

function saveConfig() {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

function saveLog() {
  fs.writeFileSync(LOG_FILE, JSON.stringify(forwardLog.slice(0, 500), null, 2));
}

function isVideoMimetype(mimetype) {
  return mimetype && mimetype.startsWith('video/');
}

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: path.join(__dirname, '.wwebjs_auth') }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  },
});

client.on('qr', async (qr) => {
  clientStatus = 'qr';
  try {
    const qrDataUrl = await qrcode.toDataURL(qr, { width: 300 });
    io.emit('qr', qrDataUrl);
    io.emit('status', { state: 'qr' });
  } catch (err) {
    console.error('QR generation error:', err.message);
  }
});

client.on('loading_screen', (percent) => {
  clientStatus = 'loading';
  io.emit('status', { state: 'loading', percent });
});

client.on('authenticated', () => {
  clientStatus = 'authenticated';
  io.emit('status', { state: 'authenticated' });
});

client.on('auth_failure', (msg) => {
  clientStatus = 'auth_failure';
  io.emit('status', { state: 'auth_failure', message: msg });
});

client.on('ready', async () => {
  clientStatus = 'ready';
  io.emit('status', { state: 'ready' });
  await refreshGroupsAndContacts();
});

client.on('disconnected', (reason) => {
  clientStatus = 'disconnected';
  io.emit('status', { state: 'disconnected', reason });
  cachedGroups = [];
  cachedContacts = [];
});

client.on('message_create', async (msg) => {
  // Only process messages received (not sent by us)
  if (msg.fromMe) return;
  await handleMessage(msg);
});

client.on('message', async (msg) => {
  await handleMessage(msg);
});

// Track processed message IDs to avoid double-forwarding
const processedIds = new Set();

async function handleMessage(msg) {
  if (!config.sourceGroupId || !config.targetContactId) return;
  if (msg.from !== config.sourceGroupId) return;
  if (processedIds.has(msg.id._serialized)) return;
  processedIds.add(msg.id._serialized);
  // Keep set from growing unbounded
  if (processedIds.size > 1000) {
    const first = processedIds.values().next().value;
    processedIds.delete(first);
  }

  if (!msg.hasMedia) return;
  if (!['video', 'document'].includes(msg.type)) return;

  let media;
  try {
    media = await msg.downloadMedia();
  } catch (err) {
    console.error('Failed to download media:', err.message);
    return;
  }

  if (!media || !isVideoMimetype(media.mimetype)) return;

  const entry = {
    id: msg.id._serialized,
    timestamp: Date.now(),
    caption: msg.body || '',
    sender: msg.author || msg.from,
    status: 'forwarding',
    mimetype: media.mimetype,
  };

  forwardLog.unshift(entry);
  io.emit('forwarded', entry);

  try {
    await msg.forward(config.targetContactId);
    entry.status = 'success';
  } catch (forwardErr) {
    // Fallback: re-send downloaded media
    try {
      await client.sendMessage(config.targetContactId, media, { caption: msg.body || '' });
      entry.status = 'success';
    } catch (sendErr) {
      entry.status = 'error';
      entry.error = sendErr.message;
      console.error('Failed to forward video:', sendErr.message);
    }
  }

  io.emit('forwarded_update', entry);
  if (forwardLog.length > 500) forwardLog.length = 500;
  saveLog();
}

async function refreshGroupsAndContacts() {
  try {
    const chats = await client.getChats();
    cachedGroups = chats
      .filter((c) => c.isGroup)
      .map((c) => ({ id: c.id._serialized, name: c.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
    io.emit('groups', cachedGroups);
  } catch (err) {
    console.error('Failed to fetch groups:', err.message);
  }

  try {
    const contacts = await client.getContacts();
    cachedContacts = contacts
      .filter((c) => c.isMyContact && !c.isGroup && !c.isMe)
      .map((c) => ({
        id: c.id._serialized,
        name: c.name || c.pushname || c.number,
      }))
      .filter((c) => c.name)
      .sort((a, b) => a.name.localeCompare(b.name));
    io.emit('contacts', cachedContacts);
  } catch (err) {
    console.error('Failed to fetch contacts:', err.message);
  }
}

// REST API
app.get('/api/status', (req, res) => {
  res.json({ state: clientStatus, config });
});

app.get('/api/log', (req, res) => {
  res.json(forwardLog);
});

app.get('/api/groups', (req, res) => {
  res.json(cachedGroups);
});

app.get('/api/contacts', (req, res) => {
  res.json(cachedContacts);
});

app.post('/api/config', (req, res) => {
  const { sourceGroupId, sourceGroupName, targetContactId, targetContactName } = req.body;
  if (sourceGroupId !== undefined) {
    config.sourceGroupId = sourceGroupId;
    config.sourceGroupName = sourceGroupName || null;
  }
  if (targetContactId !== undefined) {
    config.targetContactId = targetContactId;
    config.targetContactName = targetContactName || null;
  }
  saveConfig();
  io.emit('config', config);
  res.json({ ok: true, config });
});

app.post('/api/refresh', async (req, res) => {
  await refreshGroupsAndContacts();
  res.json({ ok: true });
});

app.delete('/api/log', (req, res) => {
  forwardLog.length = 0;
  saveLog();
  io.emit('log_cleared');
  res.json({ ok: true });
});

// Socket.IO: send current state on connect
io.on('connection', (socket) => {
  socket.emit('status', { state: clientStatus });
  socket.emit('config', config);
  socket.emit('log', forwardLog);
  if (cachedGroups.length) socket.emit('groups', cachedGroups);
  if (cachedContacts.length) socket.emit('contacts', cachedContacts);
});

// Serve built frontend in production
const FRONTEND_DIST = process.env.FRONTEND_DIST;
if (FRONTEND_DIST && fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/socket.io')) {
      res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
    }
  });
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`WhatsApp Video Forwarder backend running on port ${PORT}`);
  if (FRONTEND_DIST) console.log(`Frontend served from ${FRONTEND_DIST}`);
  console.log('Initializing WhatsApp client...');
  client.initialize();
});
