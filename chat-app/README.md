# Chat App

A simple real-time chat app: React frontend + Node.js/Express/Socket.io backend.

```
chat-app/
├── server/     Node.js + Express + Socket.io backend
└── client/     React (Vite) frontend
```

## Features

- Real-time messaging via Socket.io (broadcast to all connected users)
- Login and simple in-memory registration (REST `/api/login` and `/api/register`)
- Separate room-based chats for privacy (`general` plus any room name you join)
- Message timestamps
- Online user count / presence
- "X is typing…" indicator
- Message history endpoint (`GET /api/messages`) so late joiners catch up

## Run it locally

### 1. Backend

```bash
cd server
npm install
npm start
```

Server starts on `http://localhost:4000`.

Seeded dummy accounts:
| username | password  |
|----------|-----------|
| alice    | alice123  |
| bob      | bob123    |

You can also create a new account from the login screen. Accounts are stored
in memory and disappear when the server restarts.

### 2. Frontend

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open the printed local URL (usually `http://localhost:5173`). Open it in two
browser tabs (or two browsers), log in as `alice` in one and `bob` in the
other, and chat — messages sync in real time. Use the room bar in the chat
screen if you want a separate private room name instead of `general`.

The frontend points at `http://localhost:4000` by default — see
`client/src/config.js` if you need to change it (e.g. for deploying the
backend somewhere else).

## How it's built

**Backend (`server/server.js`)**
- Express handles two REST routes: `POST /api/login` (dummy auth) and
  `POST /api/register` (create in-memory users) and `GET /api/messages`
  (history for late joiners, filtered by room).
- Socket.io handles the real-time part: `join` (announce presence),
  `message:send` (client → server, with an ack), `message:new` (server →
  room members), `typing`, and `presence`.
- Messages are stored in memory (an array) — fine for a demo, would be a
  real database (Postgres/Mongo) in production.

**Frontend (`client/src`)**
- `Login.jsx` — login/register form, calls the REST endpoint.
- `Chat.jsx` — connects to Socket.io on mount, loads history via REST first
  so the chat isn't empty while the socket handshake completes, then listens
  for `message:new`/`presence`/`typing` events.
- `App.jsx` — simple state-based router between the two screens (no session
  persistence — refreshing logs you out, kept simple on purpose).

## Notes / what's intentionally simplified

- Auth is a plain in-memory user list and a base64 "token" — not secure,
  not meant to be. The register flow is also in-memory only. Swapping in real
  hashed passwords + JWTs would be the next step.
- One single chat room ("general") — no DMs or multiple rooms.
- No persistence — restarting the server clears message history.
- Not wrapped as a native mobile app. The brief allowed plain React if
  React Native wasn't an option, so this runs as a responsive web app
  (it resizes fine down to a phone-width viewport). Turning it into a real
  React Native app or wrapping this UI in something like Expo/Capacitor to
  produce an installable APK would be the next step if a native binary is
  required.
