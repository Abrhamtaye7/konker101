import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Lobby({ socket }) {
  const navigate = useNavigate();
  const [nickname, setNickname] = useState('');
  const [roomCodeToJoin, setRoomCodeToJoin] = useState('');
  const [activeRooms, setActiveRooms] = useState([]);

  useEffect(() => {
    socket.on('active_rooms', (rooms) => {
      setActiveRooms(rooms);
    });

    return () => {
      socket.off('active_rooms');
    };
  }, [socket]);

  const handleCreateRoom = () => {
    if (!nickname) return alert('Please enter a nickname');
    
    socket.emit('create_room', { nickname }, (response) => {
      if (response.success) {
        navigate(`/room/${response.roomCode}`);
      }
    });
  };

  const handleJoinRoom = (code = roomCodeToJoin) => {
    if (!nickname) return alert('Please enter a nickname');
    if (!code) return alert('Please enter a room code');

    socket.emit('join_room', { roomCode: code, nickname }, (response) => {
      if (response.success) {
        navigate(`/room/${response.roomCode}`);
      } else {
        alert(response.message);
      }
    });
  };

  return (
    <div className="lobby-container">
      <div className="main-content glass-panel">
        <div className="lobby-header">
          <h1>Konker</h1>
          <p>Ethiopian Rummy 41 - Real-time multiplayer card game</p>
        </div>

        <div style={{ marginBottom: '2rem' }}>
          <h3>Your Profile</h3>
          <input 
            type="text" 
            placeholder="Enter nickname" 
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
          <button onClick={handleCreateRoom} style={{ flex: 1 }}>Create New Room</button>
          
          <div style={{ display: 'flex', flex: 1, gap: '0.5rem' }}>
            <input 
              type="text" 
              placeholder="Room Code" 
              value={roomCodeToJoin}
              onChange={(e) => setRoomCodeToJoin(e.target.value.toUpperCase())}
            />
            <button onClick={() => handleJoinRoom()} style={{ background: 'var(--secondary)' }}>Join</button>
          </div>
        </div>

        <div>
          <h3>Active Rooms ({activeRooms.length})</h3>
          <div className="room-list">
            {activeRooms.map(room => (
              <div key={room.id} className="room-item">
                <div>
                  <strong>Room: {room.id}</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {room.players.length}/4 Players
                  </div>
                </div>
                <button onClick={() => handleJoinRoom(room.id)}>Join Game</button>
              </div>
            ))}
            {activeRooms.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No active rooms. Create one!</p>}
          </div>
        </div>
      </div>

      <div className="stats-panel glass-panel">
        <div>
          <h3>Connections</h3>
          <p style={{ color: 'var(--secondary)' }}>• Server Online</p>
        </div>
        
        <div>
          <h3>Recent Replays (0)</h3>
          <p style={{ color: 'var(--text-muted)' }}>Replay not implemented yet.</p>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <h3>Global Chat</h3>
          <div style={{ flex: 1, border: '1px solid var(--glass-border)', borderRadius: '8px', marginBottom: '1rem', padding: '1rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>No messages yet...</span>
          </div>
          <input type="text" placeholder="Type a message..." />
        </div>
      </div>
    </div>
  );
}
