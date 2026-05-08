// =====================================================
// Konker - Ethiopian Rummy 41: Game Engine
// =====================================================

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const RANK_VALUES = {
  'A': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7,
  '8': 8, '9': 9, '10': 10, 'J': 10, 'Q': 10, 'K': 10
};

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit, id: `${rank}${suit}` });
    }
  }
  return shuffle(deck);
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function cardValue(card) {
  return RANK_VALUES[card.rank] ?? 0;
}

export function handValue(hand) {
  return hand.reduce((sum, card) => sum + cardValue(card), 0);
}

export function isRed(card) {
  return card.suit === '♥' || card.suit === '♦';
}

/**
 * Deal 'handSize' cards to each player from the top of the deck.
 * Returns { hands: { [playerId]: Card[] }, remainingDeck: Card[] }
 */
export function dealHands(deck, playerIds, handSize = 5) {
  const hands = {};
  playerIds.forEach(id => { hands[id] = []; });

  const remaining = [...deck];
  for (let i = 0; i < handSize; i++) {
    for (const id of playerIds) {
      if (remaining.length > 0) {
        hands[id].push(remaining.shift());
      }
    }
  }
  return { hands, remainingDeck: remaining };
}

/**
 * Check if a set of 3+ cards form a valid set (same rank, different suits).
 */
export function isValidSet(cards) {
  if (cards.length < 3) return false;
  const rank = cards[0].rank;
  const suits = new Set(cards.map(c => c.suit));
  return cards.every(c => c.rank === rank) && suits.size === cards.length;
}

/**
 * Check if a sequence of 3+ cards form a valid run (same suit, consecutive ranks).
 */
export function isValidRun(cards) {
  if (cards.length < 3) return false;
  const suit = cards[0].suit;
  if (!cards.every(c => c.suit === suit)) return false;
  const indices = cards.map(c => RANKS.indexOf(c.rank)).sort((a, b) => a - b);
  for (let i = 1; i < indices.length; i++) {
    if (indices[i] !== indices[i - 1] + 1) return false;
  }
  return true;
}

/**
 * Check if a player's hand is a winning hand (hand value <= 41 after one discard).
 * Simple rule: discard one card, remaining hand value must be <= 41.
 */
export function checkWin(hand) {
  return handValue(hand) <= 41;
}

/**
 * Initialize a full game state from a room.
 */
export function initGameState(room) {
  const playerIds = room.players.map(p => p.id);
  const deck = createDeck();
  const { hands, remainingDeck } = dealHands(deck, playerIds, 5);

  const discard = [remainingDeck.shift()]; // Start discard pile with one card

  return {
    roomCode: room.id,
    players: room.players,          // [{ id, nickname, seat }]
    hands,                          // { socketId: Card[] }
    deck: remainingDeck,
    discardPile: discard,
    currentPlayerIndex: 0,          // Index into players array
    phase: 'draw',                  // 'draw' | 'discard'
    timer: 30,
    status: 'playing',
    winner: null,
  };
}
