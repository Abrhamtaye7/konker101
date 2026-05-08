import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { io } from 'socket.io-client'

import Lobby from './pages/Lobby'
import Room from './pages/Room'
import GameTable from './pages/GameTable'

// Connect to backend socket
const socket = io('http://localhost:3001', {
  autoConnect: true
});

function App() {
  const [isConnected, setIsConnected] = useState(socket.connected);

  useEffect(() => {
    function onConnect() {
      setIsConnected(true);
    }

    function onDisconnect() {
      setIsConnected(false);
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  return (
    <BrowserRouter>
      <div className="app-container">
        {!isConnected && <div className="connection-warning">Connecting to server...</div>}
        <Routes>
          <Route path="/" element={<Lobby socket={socket} />} />
          <Route path="/room/:roomId" element={<Room socket={socket} />} />
          <Route path="/game/:roomId" element={<GameTable socket={socket} />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

export default App
