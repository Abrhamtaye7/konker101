import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Basic Game State tracking
const rooms = {};

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Send current active rooms on connect
  socket.emit('active_rooms', Object.values(rooms));

  socket.on('create_room', (data, callback) => {
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    rooms[roomCode] = {
      id: roomCode,
      host: socket.id,
      players: [{ id: socket.id, nickname: data.nickname, seat: 0 }],
      status: 'waiting', // waiting, playing
      createdAt: Date.now()
    };
    
    socket.join(roomCode);
    io.emit('active_rooms', Object.values(rooms));
    
    if (callback) callback({ success: true, roomCode });
  });

  socket.on('join_room', (data, callback) => {
    const { roomCode, nickname } = data;
    const room = rooms[roomCode];

    if (!room) {
      if (callback) callback({ success: false, message: 'Room not found' });
      return;
    }

    if (room.status !== 'waiting') {
      if (callback) callback({ success: false, message: 'Game already started' });
      return;
    }

    if (room.players.length >= 4) {
      if (callback) callback({ success: false, message: 'Room is full' });
      return;
    }

    const seat = room.players.length; // Assign next available seat
    room.players.push({ id: socket.id, nickname, seat });
    
    socket.join(roomCode);
    io.to(roomCode).emit('room_state_update', room);
    io.emit('active_rooms', Object.values(rooms));

    if (callback) callback({ success: true, roomCode });
  });

  socket.on('start_game', (data) => {
    const { roomCode } = data;
    const room = rooms[roomCode];
    if (room && room.host === socket.id) {
      room.status = 'playing';
      io.to(roomCode).emit('room_state_update', room);
      io.emit('active_rooms', Object.values(rooms));
      
      // Initialize basic game state
      io.to(roomCode).emit('game_state_update', {
        currentPlayerIndex: 0,
        timer: 30,
        players: room.players,
        discardTop: 'A♠'
      });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    // Cleanup player from rooms (omitted for brevity, typically handle leave logic here)
  });
});

const PORT = 3001;
httpServer.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
