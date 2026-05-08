import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

function ChatBox({ socket, roomCode, nickname }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    socket.on('room_chat', msg => setMessages(prev => [...prev, msg]));
    return () => socket.off('room_chat');
  }, [socket]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = () => {
    if (!input.trim()) return;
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
        <button onClick={send}>↵</button>
      </div>
    </div>
  );
}

function Card({ card, selected, onClick, faceDown }) {
  if (faceDown) {
    return <div className="card card-back" />;
  }
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <div
      className={`card ${isRed ? 'card-red' : 'card-black'} ${selected ? 'card-selected' : ''}`}
      onClick={onClick}
      title={card.id}
    >
      <span className="card-rank">{card.rank}</span>
      <span className="card-suit">{card.suit}</span>
    </div>
  );
}

function TimerRing({ value, max = 30 }) {
  const pct = value / max;
  const r = 22;
  const circ = 2 * Math.PI * r;
  const dash = pct * circ;
  const color = value <= 10 ? '#ef4444' : value <= 20 ? '#f59e0b' : '#10b981';
  return (
    <svg className="timer-ring" viewBox="0 0 56 56" width={56} height={56}>
      <circle cx={28} cy={28} r={r} stroke="rgba(255,255,255,0.1)" strokeWidth={5} fill="none" />
      <circle
        cx={28} cy={28} r={r}
        stroke={color}
        strokeWidth={5}
        fill="none"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 28 28)"
        style={{ transition: 'stroke-dasharray 1s linear, stroke 0.3s' }}
      />
      <text x={28} y={33} textAnchor="middle" fill={color} fontSize={14} fontWeight="bold">{value}</text>
    </svg>
  );
}

export default function GameTable({ socket, nickname }) {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const [gs, setGs] = useState(null);
  const [selectedCard, setSelectedCard] = useState(null);
  const [notification, setNotification] = useState('');

  const notify = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 2500);
  };

  useEffect(() => {
    socket.on('game_state_update', (state) => setGs(state));

    socket.on('game_over', ({ winner }) => {
      notify(winner?.nickname === nickname ? '🎉 You Won!' : `${winner?.nickname} wins!`);
      setTimeout(() => navigate('/'), 4000);
    });

    return () => {
      socket.off('game_state_update');
      socket.off('game_over');
    };
  }, [socket, navigate, nickname]);

  if (!gs) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Setting up the game…</p>
      </div>
    );
  }

  const myHand = gs.myHand || [];
  const currentPlayer = gs.players[gs.currentPlayerIndex];
  const isMyTurn = currentPlayer?.id === socket.id;

  const drawFromDeck = () => {
    if (!isMyTurn || gs.phase !== 'draw') return;
    socket.emit('draw_from_deck', { roomCode: roomId });
  };

  const drawFromDiscard = () => {
    if (!isMyTurn || gs.phase !== 'draw') return;
    socket.emit('draw_from_discard', { roomCode: roomId });
  };

  const discardSelected = () => {
    if (!isMyTurn || gs.phase !== 'discard' || !selectedCard) return;
    socket.emit('discard_card', { roomCode: roomId, card: selectedCard });
    setSelectedCard(null);
  };

  const toggleSelect = (card) => {
    if (!isMyTurn || gs.phase !== 'discard') return;
    setSelectedCard(prev => prev?.id === card.id ? null : card);
  };

  // Arrange opponents: filter out self, spread around "table"
  const opponents = gs.players.filter(p => p.id !== socket.id);
  const opponentPositions = ['top', 'left', 'right', 'top-right'];

  return (
    <div className="game-root">
      {notification && <div className="game-notification">{notification}</div>}

      {/* TOP BAR */}
      <div className="game-topbar glass-panel">
        <span className="room-code-sm">⬡ {roomId}</span>
        <div className="turn-info">
          <span>{isMyTurn ? '⚡ Your Turn' : `${currentPlayer?.nickname}'s Turn`}</span>
          <span className="phase-badge">{gs.phase === 'draw' ? 'Draw a card' : 'Discard a card'}</span>
        </div>
        <TimerRing value={gs.timer} />
      </div>

      {/* TABLE AREA */}
      <div className="table-area">
        {/* Opponents */}
        {opponents.map((opp, i) => (
          <div key={opp.id} className={`opp-slot opp-${opponentPositions[i] || 'top'} ${currentPlayer?.id === opp.id ? 'active-player' : ''}`}>
            <div className="opp-avatar">{opp.nickname[0]}</div>
            <span className="opp-name">{opp.nickname}</span>
            <div className="opp-cards-row">
              {Array.from({ length: gs.handValues?.[opp.id] ?? 5 }).map((_, ci) => (
                <div key={ci} className="card card-back card-sm" />
              ))}
            </div>
          </div>
        ))}

        {/* Center: Deck + Discard */}
        <div className="center-piles">
          <div className="pile-wrapper">
            <div
              className={`card card-back pile-card ${isMyTurn && gs.phase === 'draw' ? 'pile-hover' : ''}`}
              onClick={drawFromDeck}
            >
              <span style={{ color: '#94a3b8', fontSize: '0.7rem', textAlign: 'center' }}>
                DECK<br />{gs.deckCount}
              </span>
            </div>
            <label>Draw Pile</label>
          </div>

          <div className="pile-wrapper">
            {gs.discardTop ? (
              <Card
                card={gs.discardTop}
                onClick={drawFromDiscard}
                selected={false}
              />
            ) : (
              <div className="card pile-card empty-pile">Empty</div>
            )}
            <label>Discard</label>
          </div>
        </div>
      </div>

      {/* PLAYER HAND + ACTION BAR */}
      <div className="player-section glass-panel">
        <div className="player-section-header">
          <div>
            <span className="you-label">You — {nickname}</span>
            {isMyTurn && <span className={`phase-pill ${gs.phase}`}>{gs.phase === 'draw' ? 'Pick a card' : 'Discard a card'}</span>}
          </div>
          {isMyTurn && gs.phase === 'discard' && selectedCard && (
            <button className="btn-danger" onClick={discardSelected}>
              Discard {selectedCard.rank}{selectedCard.suit}
            </button>
          )}
        </div>

        <div className="hand-row">
          {myHand.map((card, i) => (
            <Card
              key={card.id}
              card={card}
              selected={selectedCard?.id === card.id}
              onClick={() => toggleSelect(card)}
            />
          ))}
          {myHand.length === 0 && <p className="muted">No cards yet…</p>}
        </div>
      </div>

      {/* CHAT SIDEBAR */}
      <div className="game-chat glass-panel">
        <h4>Chat</h4>
        <ChatBox socket={socket} roomCode={roomId} nickname={nickname} />
      </div>
    </div>
  );
}
