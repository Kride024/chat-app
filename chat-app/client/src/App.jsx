import { useState } from 'react';
import Login from './Login.jsx';
import Chat from './Chat.jsx';
import './App.css';

export default function App() {
  const [session, setSession] = useState(null); // { username, token } | null

  if (!session) {
    return <Login onLogin={setSession} />;
  }

  return <Chat session={session} onLogout={() => setSession(null)} />;
}
