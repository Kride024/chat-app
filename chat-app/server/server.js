// server.js
// Simple Node.js chat backend using Express (REST) + Socket.io (real-time).

const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const { randomUUID } = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' } // relaxed for local/dev use
});

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;

function normalizeRoom(room) {
  const value = String(room || 'general').trim();
  return value || 'general';
}

function usersInRoom(room) {
  const targetRoom = normalizeRoom(room);
  return Array.from(onlineUsers.values())
    .filter((entry) => entry.room === targetRoom)
    .map((entry) => entry.username);
}

function emitPresence(room) {
  const targetRoom = normalizeRoom(room);
  io.to(targetRoom).emit('presence', Array.from(new Set(usersInRoom(targetRoom))));
}

// ---------- In-memory "database" ----------
// Dummy users. In a real app this would be a hashed-password DB table.
const USERS = [
  { username: 'alice', password: 'alice123' },
  { username: 'bob', password: 'bob123' },
];

// Message history, kept in memory (resets on server restart).
let messages = [];

// Track which socket belongs to which username, for presence.
const onlineUsers = new Map(); // socket.id -> username

// ---------- REST API ----------

// Dummy login: checks username/password against the in-memory list.
// Returns a fake token (just the username, base64-encoded) — good enough
// for this demo, NOT secure enough for production.
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = USERS.find(
    (u) => u.username === username && u.password === password
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = Buffer.from(username).toString('base64');
  res.json({ token, username });
});

// Minimal registration endpoint for the demo app.
// Adds a new in-memory user so they can log in immediately.
app.post('/api/register', (req, res) => {
  const { username, password } = req.body || {};
  const cleanUsername = String(username || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanUsername || !cleanPassword) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  if (cleanUsername.length < 3) {
    return res.status(400).json({ error: 'Username must be at least 3 characters' });
  }

  if (cleanPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const exists = USERS.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase());
  if (exists) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  USERS.push({ username: cleanUsername, password: cleanPassword });

  const token = Buffer.from(cleanUsername).toString('base64');
  res.status(201).json({ token, username: cleanUsername });
});

// Fetch message history (so a client joining late can catch up).
app.get('/api/messages', (req, res) => {
  const room = normalizeRoom(req.query.room);
  res.json(messages.filter((message) => message.room === room));
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// ---------- Socket.io real-time chat ----------

io.on('connection', (socket) => {
  console.log(`[socket] connected: ${socket.id}`);

  // Client announces who they are right after connecting.
  socket.on('join', (payload) => {
    const username = String(typeof payload === 'string' ? payload : payload?.username || 'Anonymous').trim() || 'Anonymous';
    const room = normalizeRoom(typeof payload === 'string' ? 'general' : payload?.room);

    const previous = onlineUsers.get(socket.id);
    if (previous?.room && previous.room !== room) {
      socket.leave(previous.room);
      emitPresence(previous.room);
    }

    socket.join(room);
    onlineUsers.set(socket.id, { username, room });
    socket.data.username = username;
    socket.data.room = room;

    emitPresence(room);
    console.log(`[socket] ${username} joined ${room}`);
  });

  // Client sends a chat message.
  socket.on('message:send', (payload, ack) => {
    const username = socket.data.username || 'Anonymous';
    const text = (payload?.text || '').trim();
    const room = normalizeRoom(payload?.room || socket.data.room);

    if (!text) {
      if (ack) ack({ ok: false, error: 'Empty message' });
      return;
    }

    const message = {
      id: randomUUID(),
      username,
      room,
      text,
      timestamp: new Date().toISOString(),
    };

    messages.push(message);
    // Keep memory bounded for a demo app.
    if (messages.length > 500) messages = messages.slice(-500);

    io.to(room).emit('message:new', message); // broadcast only to the current room
    if (ack) ack({ ok: true, message });
  });

  // Basic "typing…" indicator (bonus, small and cheap to add).
  socket.on('typing', (isTyping) => {
    const room = normalizeRoom(socket.data.room);
    socket.to(room).emit('typing', {
      username: socket.data.username,
      isTyping,
    });
  });

  socket.on('disconnect', () => {
    const entry = onlineUsers.get(socket.id);
    onlineUsers.delete(socket.id);
    if (entry?.room) {
      emitPresence(entry.room);
    }
    console.log(`[socket] disconnected: ${entry?.username || socket.id}`);
  });
});

server.listen(PORT, () => {
  console.log(`Chat server listening on http://localhost:${PORT}`);
  console.log(`Seeded users: ${USERS.map((u) => u.username).join(', ')} (password = "<username>123")`);
});
