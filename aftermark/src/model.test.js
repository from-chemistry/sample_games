import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HUMAN, OPPONENT, chooseMove, createGame, opponentMove, playerMove, snapshot, start, winner,
} from './model.js';

test('the opponent takes a winning move and blocks an immediate X win', () => {
  const win = [OPPONENT, OPPONENT, null, HUMAN, HUMAN, null, null, null, null];
  assert.equal(chooseMove(win, () => 0), 2);
  const block = [HUMAN, HUMAN, null, OPPONENT, null, null, null, null, null];
  assert.equal(chooseMove(block, () => 0), 2);
  assert.equal(winner([HUMAN, HUMAN, HUMAN, null, null, null, null, null, null]).mark, HUMAN);
});

test('the bot move is hidden from the player, while its board state remains occupied', () => {
  const state = createGame(() => 0);
  start(state);
  playerMove(state, 4);
  const response = opponentMove(state);
  assert.equal(response.type, 'move');
  assert.equal(state.status, 'player');
  assert.notEqual(state.hiddenIndex, null);
  assert.equal(state.board[state.hiddenIndex], OPPONENT);
  assert.equal(snapshot(state).board[state.hiddenIndex], null);
});

test('selecting the hidden O spends the player turn without placing an X', () => {
  const state = createGame(() => 0);
  start(state);
  state.board[4] = OPPONENT;
  state.hiddenIndex = 4;
  const action = playerMove(state, 4);
  assert.equal(action.type, 'hidden-hit');
  assert.equal(state.board[4], OPPONENT);
  assert.equal(state.hiddenIndex, null, 'the hidden mark is revealed for the bot turn');
  assert.equal(state.status, 'opponent');
  assert.equal(state.board.includes(HUMAN), false);
});

test('a visible occupied square does not spend a turn, and terminal bot moves are revealed', () => {
  const state = createGame(() => 0);
  start(state);
  state.board[0] = HUMAN;
  assert.equal(playerMove(state, 0).type, 'occupied');
  assert.equal(state.status, 'player');
  state.status = 'opponent';
  state.board = [OPPONENT, OPPONENT, null, HUMAN, HUMAN, null, null, null, null];
  opponentMove(state);
  assert.equal(state.status, 'won');
  assert.equal(state.winner.mark, OPPONENT);
  assert.equal(state.hiddenIndex, null);
});
