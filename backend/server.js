import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { initGameState, checkWin, handValue } from './gameEngine.js';

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

// ─── In-memory state ────────────────────────────────────────
const rooms = {};      // { roomCode: RoomState }
const games = {};      // { roomCode: GameState }
const timers = {};     // { roomCode: intervalId }
const lobbyChatHistory = []; // Global lobby chat

// ─── Helpers ────────────────────────────────────────────────

function broadcastActiveRooms() {
  io.emit('active_rooms', Object.values(rooms));
}

/** Emit the game state to all players, but send each their own hand only. */
function broadcastGameState(roomCode) {
  const gs = games[roomCode];
  if (!gs) return;

  gs.players.forEach(player => {
    const socketId = player.id;
    const myHand = gs.hands[socketId] || [];

    io.to(socketId).emit('game_state_update', {
      roomCode: gs.roomCode,
      players: gs.players,
      discardTop: gs.discardPile.at(-1) || null,
      deckCount: gs.deck.length,
      currentPlayerIndex: gs.currentPlayerIndex,
      phase: gs.phase,
      timer: gs.timer,
      status: gs.status,
      winner: gs.winner,
      myHand,                  // Only this player's hand
      handValues: Object.fromEntries(
        gs.players.map(p => [p.id, gs.hands[p.id]?.length ?? 0])
      ), // Card counts per opponent (not their actual cards)
    });
  });
}

/** Advance to the next player's turn. */
function advanceTurn(roomCode) {
  const gs = games[roomCode];
  if (!gs) return;
  gs.currentPlayerIndex = (gs.currentPlayerIndex + 1) % gs.players.length;
  gs.phase = 'draw';
  gs.timer = 30;
}

/** Start or restart the countdown timer for a room. */
function startTimer(roomCode) {
  if (timers[roomCode]) clearInterval(timers[roomCode]);

  timers[roomCode] = setInterval(() => {
    const gs = games[roomCode];
    if (!gs || gs.status !== 'playing') {
      clearInterval(timers[roomCode]);
      return;
    }

    gs.timer--;
    broadcastGameState(roomCode);

    if (gs.timer <= 0) {
      // Time expired — auto-discard a random card if in discard phase, else draw from deck
      if (gs.phase === 'draw') {
        autoDrawFromDeck(roomCode);
      } else {
        const currentPlayer = gs.players[gs.currentPlayerIndex];
        const hand = gs.hands[currentPlayer.id];
        if (hand && hand.length > 0) {
          const cardToDiscard = hand[Math.floor(Math.random() * hand.length)];
          processDiscard(roomCode, currentPlayer.id, cardToDiscard);
        }
      }
    }
  }, 1000);
}

function autoDrawFromDeck(roomCode) {
  const gs = games[roomCode];
  const currentPlayer = gs.players[gs.currentPlayerIndex];
  if (gs.deck.length > 0) {
    gs.hands[currentPlayer.id].push(gs.deck.shift());
  }
  gs.phase = 'discard';
  gs.timer = 30;
  broadcastGameState(roomCode);
}

function processDiscard(roomCode, socketId, card) {
  const gs = games[roomCode];
  const hand = gs.hands[socketId];
  const idx = hand.findIndex(c => c.id === card.id);
  if (idx === -1) return;

  hand.splice(idx, 1);
  gs.discardPile.push(card);

  // Check win condition (hand value ≤ 41)
  if (checkWin(hand)) {
    gs.status = 'finished';
    gs.winner = gs.players.find(p => p.id === socketId);
    clearInterval(timers[roomCode]);
    broadcastGameState(roomCode);
    io.to(roomCode).emit('game_over', { winner: gs.winner });
    delete games[roomCode];
    return;
  }

  advanceTurn(roomCode);
  broadcastGameState(roomCode);
  startTimer(roomCode);
}

// ─── Socket.io Events ────────────────────────────────────────
io.on('connection', (socket) => {
  console.log('✅ User connected:', socket.id);

  socket.emit('active_rooms', Object.values(rooms));
  socket.emit('lobby_chat_history', lobbyChatHistory.slice(-50));

  // ── Room Management ──────────────────────────────────
  socket.on('create_room', (data, callback) => {
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    rooms[roomCode] = {
      id: roomCode,
      host: socket.id,
      players: [{ id: socket.id, nickname: data.nickname, seat: 0 }],
      status: 'waiting',
      createdAt: Date.now()
    };
    socket.join(roomCode);
    broadcastActiveRooms();
    if (callback) callback({ success: true, roomCode });
  });

  socket.on('join_room', (data, callback) => {
    const { roomCode, nickname } = data;
    const room = rooms[roomCode];
    if (!room) return callback?.({ success: false, message: 'Room not found' });
    if (room.status !== 'waiting') return callback?.({ success: false, message: 'Game already in progress' });
    if (room.players.length >= 4) return callback?.({ success: false, message: 'Room is full (max 4 players)' });

    const seat = room.players.length;
    room.players.push({ id: socket.id, nickname, seat });
    socket.join(roomCode);

    io.to(roomCode).emit('room_state_update', room);
    broadcastActiveRooms();
    callback?.({ success: true, roomCode });
  });

  socket.on('get_room_state', (roomCode, callback) => {
    const room = rooms[roomCode];
    if (room) callback?.({ success: true, room });
    else callback?.({ success: false });
  });

  socket.on('start_game', (data) => {
    const { roomCode } = data;
    const room = rooms[roomCode];
    if (!room || room.host !== socket.id) return;
    if (room.players.length < 2) return;

    room.status = 'playing';
    broadcastActiveRooms();

    const gs = initGameState(room);
    games[roomCode] = gs;
    io.to(roomCode).emit('room_state_update', room); // triggers navigation
    broadcastGameState(roomCode);
    startTimer(roomCode);
  });

  // ── Game Actions ─────────────────────────────────────
  socket.on('draw_from_deck', ({ roomCode }) => {
    const gs = games[roomCode];
    if (!gs) return;

    const currentPlayer = gs.players[gs.currentPlayerIndex];
    if (currentPlayer.id !== socket.id || gs.phase !== 'draw') return;

    if (gs.deck.length === 0) {
      // Reshuffle discard pile except top card
      const topCard = gs.discardPile.pop();
      gs.deck = shuffle(gs.discardPile);
      gs.discardPile = [topCard];
    }

    gs.hands[socket.id].push(gs.deck.shift());
    gs.phase = 'discard';
    gs.timer = 30;
    broadcastGameState(roomCode);
  });

  socket.on('draw_from_discard', ({ roomCode }) => {
    const gs = games[roomCode];
    if (!gs) return;

    const currentPlayer = gs.players[gs.currentPlayerIndex];
    if (currentPlayer.id !== socket.id || gs.phase !== 'draw') return;
    if (gs.discardPile.length === 0) return;

    gs.hands[socket.id].push(gs.discardPile.pop());
    gs.phase = 'discard';
    gs.timer = 30;
    broadcastGameState(roomCode);
  });

  socket.on('discard_card', ({ roomCode, card }) => {
    const gs = games[roomCode];
    if (!gs) return;

    const currentPlayer = gs.players[gs.currentPlayerIndex];
    if (currentPlayer.id !== socket.id || gs.phase !== 'discard') return;

    processDiscard(roomCode, socket.id, card);
  });

  // ── Chat ─────────────────────────────────────────────
  socket.on('lobby_chat', ({ nickname, message }) => {
    const msg = { nickname, message, timestamp: Date.now() };
    lobbyChatHistory.push(msg);
    if (lobbyChatHistory.length > 200) lobbyChatHistory.shift();
    io.emit('lobby_chat', msg);
  });

  socket.on('room_chat', ({ roomCode, nickname, message }) => {
    const msg = { nickname, message, timestamp: Date.now() };
    io.to(roomCode).emit('room_chat', msg);
  });

  // ── Disconnect ───────────────────────────────────────
  socket.on('disconnect', () => {
    console.log('❌ User disconnected:', socket.id);

    // Remove player from rooms they were in
    for (const [code, room] of Object.entries(rooms)) {
      const idx = room.players.findIndex(p => p.id === socket.id);
      if (idx === -1) continue;

      room.players.splice(idx, 1);

      if (room.players.length === 0) {
        delete rooms[code];
        if (timers[code]) clearInterval(timers[code]);
        delete games[code];
      } else {
        // If host left, reassign
        if (room.host === socket.id) {
          room.host = room.players[0].id;
        }
        io.to(code).emit('room_state_update', room);
      }
    }
    broadcastActiveRooms();
  });
});

// ─── Start Server ───────────────────────────────────────────
const PORT = 3001;
httpServer.listen(PORT, () => {
  console.log(`🚀 Konker server running on port ${PORT}`);
});
