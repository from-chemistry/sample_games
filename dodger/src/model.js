export const WIDTH = 480;
export const HEIGHT = 680;
export const LANE_COUNT = 5;
export const PLAYER_Y = 584;
export const PLAYER_HEIGHT = 52;
export const OBSTACLE_HEIGHT = 62;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createGame(random = Math.random) {
  return {
    status: 'ready', time: 0, distance: 0, score: 0, combo: 0, bestCombo: 0,
    dodges: 0, lane: 2, obstacles: [], spawnIn: 0.85, id: 0, random,
    flash: 0, shake: 0, lastRow: [],
  };
}

export const levelFor = time => 1 + Math.floor(time / 18);
export const speedFor = time => 255 + Math.min(255, time * 5.2);
export const spawnIntervalFor = time => Math.max(0.43, 1.04 - time * 0.008);

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// A row always retains at least two exits. That keeps the game readable even
// when its speed and obstacle count rise later in a run.
export function spawnRow(state) {
  const level = levelFor(state.time);
  const count = level < 2 ? 1 : level < 5 ? 2 : 3;
  const lanes = shuffle(Array.from({ length: LANE_COUNT }, (_, lane) => lane), state.random).slice(0, count);
  state.lastRow = lanes;
  for (const lane of lanes) {
    state.obstacles.push({ id: ++state.id, lane, y: -OBSTACLE_HEIGHT, passed: false, tone: (state.id + level) % 3 });
  }
}

export function begin(state) {
  if (state.status === 'ready') state.status = 'playing';
  return state.status === 'playing';
}

export function togglePause(state) {
  if (state.status === 'playing') state.status = 'paused';
  else if (state.status === 'paused') state.status = 'playing';
  return state.status;
}

export function move(state, direction) {
  if (state.status !== 'playing' || !Number.isFinite(direction)) return false;
  const nextLane = clamp(state.lane + Math.sign(direction), 0, LANE_COUNT - 1);
  if (nextLane === state.lane) return false;
  state.lane = nextLane;
  return true;
}

function crash(state) {
  state.status = 'lost';
  state.flash = 0.42;
  state.shake = 0.32;
}

export function tick(state, delta) {
  if (state.status !== 'playing') return;
  const dt = clamp(delta, 0, 0.05);
  const speed = speedFor(state.time);
  state.time += dt;
  state.distance += speed * dt * 0.052;
  state.score += speed * dt * 0.045;
  state.flash = Math.max(0, state.flash - dt);
  state.shake = Math.max(0, state.shake - dt);
  state.spawnIn -= dt;
  while (state.spawnIn <= 0) {
    spawnRow(state);
    state.spawnIn += spawnIntervalFor(state.time);
  }
  for (const obstacle of state.obstacles) {
    obstacle.y += speed * dt;
    const overlapsPlayer = obstacle.y + OBSTACLE_HEIGHT >= PLAYER_Y - PLAYER_HEIGHT / 2
      && obstacle.y <= PLAYER_Y + PLAYER_HEIGHT / 2;
    if (overlapsPlayer && obstacle.lane === state.lane) {
      crash(state);
      return;
    }
    if (!obstacle.passed && obstacle.y > PLAYER_Y + PLAYER_HEIGHT / 2) {
      obstacle.passed = true;
      state.dodges++;
      state.combo++;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.score += 45 + state.combo * 7;
    }
  }
  state.obstacles = state.obstacles.filter(obstacle => obstacle.y < HEIGHT + OBSTACLE_HEIGHT);
}

export function snapshot(state) {
  return {
    status: state.status, time: state.time, distance: Math.floor(state.distance),
    score: Math.floor(state.score), combo: state.combo, bestCombo: state.bestCombo,
    dodges: state.dodges, lane: state.lane, level: levelFor(state.time),
    speed: Math.floor(speedFor(state.time)), obstacles: state.obstacles,
    flash: state.flash, shake: state.shake,
  };
}
