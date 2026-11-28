import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HEIGHT, LANE_COUNT, OBSTACLE_HEIGHT, PLAYER_Y, begin, createGame, levelFor,
  move, spawnIntervalFor, spawnRow, tick, togglePause,
} from './model.js';

test('the run only advances after it has started and can be paused', () => {
  const state = createGame(() => 0.5);
  tick(state, 1);
  assert.equal(state.time, 0);
  begin(state);
  tick(state, .05);
  assert.equal(state.time, .05);
  togglePause(state);
  tick(state, .05);
  assert.equal(state.time, .05);
  assert.equal(state.status, 'paused');
});

test('left and right movement is constrained to the five lanes', () => {
  const state = createGame();
  begin(state);
  assert.equal(move(state, -1), true);
  assert.equal(state.lane, 1);
  move(state, -1); move(state, -1);
  assert.equal(state.lane, 0);
  assert.equal(move(state, -1), false);
  move(state, 1); move(state, 1); move(state, 1); move(state, 1); move(state, 1);
  assert.equal(state.lane, LANE_COUNT - 1);
});

test('every spawned row leaves at least two lanes open', () => {
  for (const time of [0, 18, 72, 360]) {
    const state = createGame(() => 0.25);
    state.time = time;
    spawnRow(state);
    assert.ok(state.lastRow.length <= LANE_COUNT - 2);
    assert.equal(new Set(state.lastRow).size, state.lastRow.length);
  }
  assert.equal(levelFor(36), 3);
  assert.ok(spawnIntervalFor(90) < spawnIntervalFor(0));
});

test('a matching lane collision ends a run while a cleared obstacle earns a dodge', () => {
  const crash = createGame();
  begin(crash);
  crash.obstacles.push({ id: 1, lane: crash.lane, y: PLAYER_Y - OBSTACLE_HEIGHT / 2, passed: false });
  tick(crash, .01);
  assert.equal(crash.status, 'lost');

  const clear = createGame();
  begin(clear);
  clear.obstacles.push({ id: 1, lane: 0, y: PLAYER_Y + 30, passed: false });
  tick(clear, .01);
  assert.equal(clear.status, 'playing');
  assert.equal(clear.dodges, 1);
  clear.obstacles[0].y = HEIGHT + OBSTACLE_HEIGHT;
  tick(clear, .01);
  assert.equal(clear.obstacles.length, 0);
});
