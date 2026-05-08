import { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { io } from 'socket.io-client';
import Lobby from './pages/Lobby';
import Room from './pages/Room';
import GameTable from './pages/GameTable';

const socket = io('http://localhost:3001', { autoConnect: true });

function App() {
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [nickname, setNickname] = useState(
    () => localStorage.getItem('konker_nickname') || ''
  );

  const updateNickname = (name) => {
    setNickname(name);
    localStorage.setItem('konker_nickname', name);
  };

  useEffect(() => {
    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));
    return () => { socket.off('connect'); socket.off('disconnect'); };
  }, []);

  return (
    <BrowserRouter>
      <div className="app-container">
        <div className={`conn-badge ${isConnected ? 'online' : 'offline'}`}>
          {isConnected ? '● Live' : '○ Connecting…'}
        </div>
        <Routes>
          <Route path="/" element={<Lobby socket={socket} nickname={nickname} setNickname={updateNickname} />} />
          <Route path="/room/:roomId" element={<Room socket={socket} nickname={nickname} />} />
          <Route path="/game/:roomId" element={<GameTable socket={socket} nickname={nickname} />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
