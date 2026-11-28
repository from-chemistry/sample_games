export const SIZE = 3;
export const HUMAN = 'x';
export const OPPONENT = 'o';

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function winner(board) {
  for (const line of LINES) {
    const mark = board[line[0]];
    if (mark && line.every(index => board[index] === mark)) return { mark, line };
  }
  return null;
}

export const availableMoves = board => board.flatMap((mark, index) => mark ? [] : [index]);
const other = mark => mark === HUMAN ? OPPONENT : HUMAN;

function scorePosition(board, turn, depth) {
  const result = winner(board);
  if (result?.mark === OPPONENT) return 10 - depth;
  if (result?.mark === HUMAN) return depth - 10;
  const moves = availableMoves(board);
  if (!moves.length) return 0;
  const scores = moves.map(index => {
    board[index] = turn;
    const score = scorePosition(board, other(turn), depth + 1);
    board[index] = null;
    return score;
  });
  return turn === OPPONENT ? Math.max(...scores) : Math.min(...scores);
}

// The bot knows the full board; the hidden mark is a restriction for the
// player only. Ties are shuffled so repeated games do not feel scripted.
export function chooseMove(board, random = Math.random) {
  const moves = availableMoves(board);
  if (!moves.length) return null;
  let best = -Infinity;
  const candidates = [];
  for (const index of moves) {
    board[index] = OPPONENT;
    const score = scorePosition(board, HUMAN, 0);
    board[index] = null;
    if (score > best) { best = score; candidates.length = 0; candidates.push(index); }
    else if (score === best) candidates.push(index);
  }
  return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))];
}

export function createGame(random = Math.random) {
  return {
    status: 'ready', board: Array(SIZE * SIZE).fill(null), hiddenIndex: null,
    winner: null, moveCount: 0, note: 'ゲームを開始してください。', random,
  };
}

export function start(state) {
  if (state.status === 'ready') {
    state.status = 'player';
    state.note = 'あなたの番です。Xを置く場所を選んでください。';
  }
  return state.status;
}

function finishIfNeeded(state) {
  const result = winner(state.board);
  if (result) {
    state.winner = result;
    state.hiddenIndex = null;
    state.status = 'won';
    state.note = result.mark === HUMAN ? 'あなたの勝ちです。' : '相手の勝ちです。';
    return true;
  }
  if (!availableMoves(state.board).length) {
    state.hiddenIndex = null;
    state.status = 'draw';
    state.note = '引き分けです。';
    return true;
  }
  return false;
}

// A click on the concealed O is deliberately a spent turn. The mark is then
// revealed while the opponent prepares the next hidden move.
export function playerMove(state, index) {
  if (state.status !== 'player' || !Number.isInteger(index) || index < 0 || index >= SIZE * SIZE) return { type: 'ignored' };
  if (state.hiddenIndex === index) {
    state.hiddenIndex = null;
    state.status = 'opponent';
    state.note = 'そこには見えないOがありました。Xは置けず、あなたの手番は終了です。';
    return { type: 'hidden-hit', index };
  }
  if (state.board[index]) return { type: 'occupied', index };
  state.board[index] = HUMAN;
  state.moveCount++;
  if (finishIfNeeded(state)) return { type: 'move', index, terminal: true };
  state.hiddenIndex = null;
  state.status = 'opponent';
  state.note = '相手が次の一手を考えています。';
  return { type: 'move', index };
}

export function opponentMove(state) {
  if (state.status !== 'opponent') return { type: 'ignored' };
  if (finishIfNeeded(state)) return { type: 'terminal' };
  const index = chooseMove(state.board, state.random);
  if (index === null) return { type: 'terminal' };
  state.board[index] = OPPONENT;
  state.moveCount++;
  if (finishIfNeeded(state)) return { type: 'move', index, terminal: true };
  state.hiddenIndex = index;
  state.status = 'player';
  state.note = 'あなたの番です。相手の直前のOが1つ隠れています。';
  return { type: 'move', index };
}

export function visibleBoard(state) {
  return state.board.map((mark, index) => index === state.hiddenIndex ? null : mark);
}

export function snapshot(state) {
  return {
    status: state.status, board: visibleBoard(state), hidden: state.hiddenIndex !== null,
    winner: state.winner, moveCount: state.moveCount, note: state.note,
  };
}
