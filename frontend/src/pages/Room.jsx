import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function Room({ socket }) {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [roomState, setRoomState] = useState(null);

  useEffect(() => {
    socket.on('room_state_update', (room) => {
      if (room.id === roomId) {
        setRoomState(room);
        if (room.status === 'playing') {
          navigate(`/game/${roomId}`);
        }
      }
    });

    return () => {
      socket.off('room_state_update');
    };
  }, [socket, roomId, navigate]);

  const handleStartGame = () => {
    if (roomState && roomState.host === socket.id) {
      socket.emit('start_game', { roomCode: roomId });
    }
  };

  if (!roomState) {
    return <div style={{ textAlign: 'center', marginTop: '2rem' }}>Loading room data...</div>;
  }

  const isHost = roomState.host === socket.id;

  // Create exactly 4 seats
  const seats = Array.from({ length: 4 }).map((_, i) => {
    const playerInSeat = roomState.players.find(p => p.seat === i);
    return playerInSeat || null;
  });

  return (
    <div className="room-waiting-container">
      <div className="glass-panel" style={{ width: '100%', textAlign: 'center' }}>
        <h2>Room: {roomId}</h2>
        <p style={{ color: 'var(--secondary)' }}>Waiting for players...</p>
      </div>

      <div className="seats-grid">
        {seats.map((player, index) => (
          <div key={index} className={`seat-card ${player ? 'occupied' : ''}`}>
            {player ? (
              <>
                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>👤</div>
                <h3>{player.nickname}</h3>
                <p style={{ color: 'var(--text-muted)' }}>Seat {index + 1}</p>
                {player.id === roomState.host && <span style={{ color: 'gold', fontSize: '0.8rem' }}>Host</span>}
              </>
            ) : (
              <>
                <div style={{ fontSize: '2rem', marginBottom: '0.5rem', opacity: 0.3 }}>🪑</div>
                <p style={{ color: 'var(--text-muted)' }}>Empty</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Seat {index + 1}</p>
              </>
            )}
          </div>
        ))}
      </div>

      {isHost ? (
        <button 
          onClick={handleStartGame} 
          style={{ width: '100%', padding: '1rem', fontSize: '1.2rem', background: 'var(--secondary)' }}
          disabled={roomState.players.length < 2}
        >
          {roomState.players.length < 2 ? 'Waiting for more players...' : 'Start Game'}
        </button>
      ) : (
        <div className="glass-panel" style={{ width: '100%', textAlign: 'center' }}>
          Waiting for host to start...
        </div>
      )}
    </div>
  );
}
