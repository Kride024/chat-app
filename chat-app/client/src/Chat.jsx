import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SERVER_URL } from './config.js';

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function initials(name = '?') {
  return name.trim().slice(0, 2).toUpperCase();
}

// Deterministic color per username so avatars stay consistent.
const PALETTE = ['#E8674C', '#3E7CB1', '#5B9279', '#B18A3E', '#8A5FBF'];
function colorFor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export default function Chat({ session, onLogout }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [online, setOnline] = useState([]);
  const [typingUser, setTypingUser] = useState(null);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState('general');
  const [roomInput, setRoomInput] = useState('general');

  const socketRef = useRef(null);
  const typingTimeout = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    const activeRoom = room.trim() || 'general';
    let cancelled = false;
    setMessages([]);
    setOnline([]);
    setTypingUser(null);

    // Load history first so it's there the moment the socket connects.
    fetch(`${SERVER_URL}/api/messages?room=${encodeURIComponent(activeRoom)}`)
      .then((r) => r.json())
      .then((history) => {
        if (!cancelled) setMessages(history);
      })
      .catch(() => {});

    const socket = io(SERVER_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join', { username: session.username, room: activeRoom });
    });
    socket.on('disconnect', () => setConnected(false));

    socket.on('message:new', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    socket.on('presence', (users) => setOnline(users));

    socket.on('typing', ({ username, isTyping }) => {
      if (username === session.username) return;
      setTypingUser(isTyping ? username : null);
    });

    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [session.username, room]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function sendMessage(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !socketRef.current) return;

    socketRef.current.emit('message:send', { text, room }, (ack) => {
      if (!ack?.ok) console.warn('Message failed:', ack?.error);
    });
    setDraft('');
    socketRef.current.emit('typing', false);
  }

  function handleTyping(value) {
    setDraft(value);
    if (!socketRef.current) return;

    socketRef.current.emit('typing', true);
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socketRef.current.emit('typing', false);
    }, 1200);
  }

  function joinRoom(e) {
    e.preventDefault();
    const nextRoom = roomInput.trim().toLowerCase() || 'general';
    if (nextRoom === room) return;
    setRoom(nextRoom);
    setRoomInput(nextRoom);
  }

  const otherOnlineCount = useMemo(
    () => online.filter((u) => u !== session.username).length,
    [online, session.username]
  );

  return (
    <div className="chat-screen">
      <header className="chat-header">
        <div className="chat-header-left">
          <div className="mark">＃</div>
          <div>
            <h1>{room}</h1>
            <p className={connected ? 'status live' : 'status'}>
              {connected ? `${otherOnlineCount} other${otherOnlineCount === 1 ? '' : 's'} online` : 'connecting…'}
            </p>
          </div>
        </div>
        <div className="chat-header-right">
          <span className="me">{session.username}</span>
          <button className="ghost" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <form className="room-bar" onSubmit={joinRoom}>
        <label>
          Room
          <input
            value={roomInput}
            onChange={(e) => setRoomInput(e.target.value)}
            placeholder="general"
            autoComplete="off"
          />
        </label>
        <button type="submit">Join room</button>
      </form>

      <main className="message-list">
        {messages.length === 0 && (
          <div className="empty-state">No messages in #{room} yet — say something.</div>
        )}
        {messages.map((m) => {
          const mine = m.username === session.username;
          return (
            <div key={m.id} className={`message-row ${mine ? 'mine' : ''}`}>
              {!mine && (
                <div className="avatar" style={{ background: colorFor(m.username) }}>
                  {initials(m.username)}
                </div>
              )}
              <div className="bubble">
                {!mine && <div className="bubble-author">{m.username}</div>}
                <div className="bubble-text">{m.text}</div>
                <div className="bubble-time">{formatTime(m.timestamp)}</div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </main>

      <div className="typing-strip">
        {typingUser ? `${typingUser} is typing…` : '\u00A0'}
      </div>

      <form className="composer" onSubmit={sendMessage}>
        <input
          value={draft}
          onChange={(e) => handleTyping(e.target.value)}
          placeholder={`Message #${room}`}
          autoComplete="off"
        />
        <button type="submit" disabled={!draft.trim()}>Send</button>
      </form>
    </div>
  );
}
