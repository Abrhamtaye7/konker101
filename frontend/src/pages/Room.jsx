import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

function ChatBox({ socket, roomCode, nickname }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    socket.on('room_chat', (msg) => setMessages(prev => [...prev, msg]));
    return () => socket.off('room_chat');
  }, [socket]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = () => {
    if (!input.trim() || !nickname) return;
    socket.emit('room_chat', { roomCode, nickname, message: input.trim() });
    setInput('');
  };

  return (
    <div className="chat-box">
      <div className="chat-messages">
        {messages.map((m, i) => (
          <div key={i} className="chat-msg">
            <span className="chat-nick">{m.nickname}: </span><span>{m.message}</span>
          </div>
        ))}
        {messages.length === 0 && <p className="muted">Chat is empty…</p>}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-row">
        <input value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()} placeholder="Type…" />
        <button onClick={send}>Send</button>
      </div>
    </div>
  );
}

export default function Room({ socket, nickname }) {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [roomState, setRoomState] = useState(null);

  useEffect(() => {
    // Request current room state in case we already joined before rendering
    socket.emit('get_room_state', roomId, (res) => {
      if (res.success) setRoomState(res.room);
    });

    socket.on('room_state_update', (room) => {
      if (room.id !== roomId) return;
      setRoomState(room);
      if (room.status === 'playing') navigate(`/game/${roomId}`);
    });

    return () => socket.off('room_state_update');
  }, [socket, roomId, navigate]);

  const isHost = roomState?.host === socket.id;
  const seats = Array.from({ length: 4 }, (_, i) =>
    roomState?.players.find(p => p.seat === i) || null
  );

  return (
    <div className="room-page">
      <div className="room-header glass-panel">
        <div>
          <h2>Waiting Room</h2>
          <p className="muted">Share code with friends:</p>
        </div>
        <div className="room-code-display">{roomId}</div>
      </div>

      <div className="room-body">
        <div className="seats-grid">
          {seats.map((player, i) => (
            <div key={i} className={`seat-card glass-panel ${player ? 'occupied' : 'empty'}`}>
              {player ? (
                <>
                  <div className="avatar-circle">
                    {player.nickname[0]?.toUpperCase()}
                  </div>
                  <h3>{player.nickname}</h3>
                  <span className="muted">Seat {i + 1}</span>
                  {player.id === roomState?.host && (
                    <span className="host-badge">👑 Host</span>
                  )}
                  {player.id === socket.id && (
                    <span className="you-badge">You</span>
                  )}
                </>
              ) : (
                <>
                  <div className="avatar-circle empty-avatar">?</div>
                  <p className="muted">Seat {i + 1}</p>
                  <p className="muted" style={{ fontSize: '0.75rem' }}>Empty</p>
                </>
              )}
            </div>
          ))}
        </div>

        <div className="room-side">
          {isHost ? (
            <div className="glass-panel start-section">
              <h3>Host Controls</h3>
              <p className="muted">Need at least 2 players to start.</p>
              <button
                className="btn-primary btn-lg"
                disabled={!roomState || roomState.players.length < 2}
                onClick={() => socket.emit('start_game', { roomCode: roomId })}
                style={{ background: roomState?.players.length >= 2 ? 'var(--secondary)' : undefined }}
              >
                {roomState?.players.length >= 2 ? '▶ Start Game' : `Waiting… (${roomState?.players.length}/2 min)`}
              </button>
            </div>
          ) : (
            <div className="glass-panel start-section">
              <h3>Waiting for host…</h3>
              <div className="pulse-dot" />
            </div>
          )}

          <div className="glass-panel chat-panel">
            <h3>Room Chat</h3>
            <ChatBox socket={socket} roomCode={roomId} nickname={nickname} />
          </div>
        </div>
      </div>
    </div>
  );
}
