import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function GameTable({ socket }) {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [gameState, setGameState] = useState({
    currentPlayerIndex: 0,
    timer: 30,
    players: [],
    discardTop: null,
  });
  
  // Dummy data for visual presentation since backend game logic is partial
  const dummyHand = ['A♠', 'K♥', 'Q♦', 'J♣', '10♠', '9♥', '8♦'];

  useEffect(() => {
    socket.on('game_state_update', (state) => {
      setGameState(state);
    });

    return () => {
      socket.off('game_state_update');
    };
  }, [socket]);

  return (
    <div className="game-table-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="glass-panel" style={{ padding: '0.5rem 1rem' }}>
          Room: <span style={{ color: 'var(--primary)' }}>{roomId}</span>
        </div>
        <div className="glass-panel" style={{ padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span>Turn: <span style={{ color: 'var(--secondary)', fontWeight: 'bold' }}>Player 1</span></span>
          <span style={{ background: 'var(--danger)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
            {gameState.timer}s
          </span>
        </div>
      </div>

      <div className="game-area glass-panel">
        <div className="center-table">
          <div className="deck-pile">
            Deck
          </div>
          <div className="discard-pile">
            {gameState.discardTop || 'Discard'}
          </div>
        </div>

        {/* Players positions (Top, Left, Right) - simplified for demo */}
        <div style={{ position: 'absolute', top: '10px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontSize: '2rem' }}>👤</div>
          <span>Opponent 1</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Seat 2</span>
        </div>
        
        <div style={{ position: 'absolute', left: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontSize: '2rem' }}>👤</div>
          <span>Opponent 2</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Seat 3</span>
        </div>

        <div style={{ position: 'absolute', right: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontSize: '2rem' }}>👤</div>
          <span>Opponent 3</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Seat 4</span>
        </div>
      </div>

      <div className="glass-panel" style={{ marginTop: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div>
            <h3>Your Hand</h3>
            <span style={{ color: 'var(--text-muted)' }}>Seat 1</span>
          </div>
          <button style={{ background: 'var(--secondary)' }}>Sort Cards</button>
        </div>
        <div className="player-hand">
          {dummyHand.map((card, idx) => (
            <div key={idx} className="card" style={{ zIndex: idx }}>
              <span style={{ color: ['♥', '♦'].some(s => card.includes(s)) ? 'red' : 'black' }}>
                {card}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
