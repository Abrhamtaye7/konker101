import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

function ChatBox({ socket, room = 'lobby', nickname }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);
  const event = room === 'lobby' ? 'lobby_chat' : 'room_chat';
  const historyEvent = 'lobby_chat_history';

  useEffect(() => {
    socket.on(historyEvent, (history) => setMessages(history));
    socket.on(event, (msg) => setMessages(prev => [...prev, msg]));
    return () => { socket.off(historyEvent); socket.off(event); };
  }, [socket, event]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = () => {
    if (!input.trim() || !nickname) return;
    if (room === 'lobby') {
      socket.emit('lobby_chat', { nickname, message: input.trim() });
    } else {
      socket.emit('room_chat', { roomCode: room, nickname, message: input.trim() });
    }
    setInput('');
  };

  return (
    <div className="chat-box">
      <div className="chat-messages">
        {messages.map((m, i) => (
          <div key={i} className="chat-msg">
            <span className="chat-nick">{m.nickname}: </span>
            <span>{m.message}</span>
          </div>
        ))}
        {messages.length === 0 && <p className="muted">No messages yet…</p>}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-row">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
          placeholder="Type a message…"
        />
        <button onClick={send}>Send</button>
      </div>
    </div>
  );
}

export default function Lobby({ socket, nickname, setNickname }) {
  const navigate = useNavigate();
  const [roomCodeToJoin, setRoomCodeToJoin] = useState('');
  const [activeRooms, setActiveRooms] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    socket.on('active_rooms', setActiveRooms);
    return () => socket.off('active_rooms');
  }, [socket]);

  const validate = () => {
    if (!nickname.trim()) { setError('Please enter a nickname first'); return false; }
    setError('');
    return true;
  };

  const handleCreate = () => {
    if (!validate()) return;
    socket.emit('create_room', { nickname }, (res) => {
      if (res.success) navigate(`/room/${res.roomCode}`);
    });
  };

  const handleJoin = (code = roomCodeToJoin) => {
    if (!validate()) return;
    if (!code) { setError('Please enter a room code'); return; }
    socket.emit('join_room', { roomCode: code, nickname }, (res) => {
      if (res.success) navigate(`/room/${res.roomCode}`);
      else setError(res.message);
    });
  };

  const timeAgo = (ts) => {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return `${s}s ago`;
    return `${Math.round(s / 60)}m ago`;
  };

  return (
    <>
      <header className="lobby-hero">
        <div className="hero-glow" />
        <h1 className="hero-title">Konker</h1>
        <p className="hero-sub">Ethiopian Rummy 41 · Real-time Multiplayer</p>
      </header>

      <div className="lobby-layout">
        {/* LEFT: Main actions + room list */}
        <div className="lobby-main">
          {/* Nickname */}
          <section className="glass-panel section-gap">
            <h3>Your Nickname</h3>
            <input
              type="text"
              value={nickname}
              onChange={e => setNickname(e.target.value)}
              placeholder="Enter nickname…"
              maxLength={20}
              className="full-w"
            />
            {error && <p className="error-msg">⚠ {error}</p>}
          </section>

          {/* Create / Join */}
          <section className="glass-panel section-gap">
            <div className="action-row">
              <button className="btn-primary btn-lg" onClick={handleCreate}>
                ＋ Create Room
              </button>
              <div className="join-row">
                <input
                  type="text"
                  placeholder="Room code…"
                  value={roomCodeToJoin}
                  onChange={e => setRoomCodeToJoin(e.target.value.toUpperCase())}
                  maxLength={8}
                />
                <button className="btn-secondary" onClick={() => handleJoin()}>Join</button>
              </div>
            </div>
          </section>

          {/* Active Rooms */}
          <section className="glass-panel">
            <h3>Active Rooms <span className="badge">{activeRooms.length}</span></h3>
            <div className="room-list">
              {activeRooms.map(room => (
                <div key={room.id} className="room-item">
                  <div className="room-info">
                    <span className="room-code">{room.id}</span>
                    <span className="muted">{room.players.length}/4 players · {timeAgo(room.createdAt)}</span>
                  </div>
                  <div className="player-chips">
                    {room.players.map(p => (
                      <span key={p.id} className="chip">{p.nickname[0]}</span>
                    ))}
                  </div>
                  {room.status === 'waiting' && (
                    <button className="btn-secondary btn-sm" onClick={() => handleJoin(room.id)}>Join</button>
                  )}
                  {room.status !== 'waiting' && (
                    <span className="badge badge-green">In Game</span>
                  )}
                </div>
              ))}
              {activeRooms.length === 0 && <p className="muted">No active rooms. Create one!</p>}
            </div>
          </section>
        </div>

        {/* RIGHT: Stats + Chat */}
        <aside className="lobby-aside">
          <div className="glass-panel">
            <h3>Server Status</h3>
            <p className="status-online">● Online</p>
          </div>

          <div className="glass-panel">
            <h3>Recent Replays</h3>
            <p className="muted">Replay feature coming soon.</p>
          </div>

          <div className="glass-panel chat-panel">
            <h3>Global Chat</h3>
            <ChatBox socket={socket} room="lobby" nickname={nickname} />
          </div>
        </aside>
      </div>
    </>
  );
}
