import React, { useEffect, useRef, useState } from 'react';
import {
  HEIGHT, LANE_COUNT, OBSTACLE_HEIGHT, begin, createGame, move, snapshot, tick, togglePause,
} from './model.js';

const statusLabel = { ready: '開始前', playing: '航行中', paused: '一時停止', lost: '航行終了' };
const formatScore = value => String(value).padStart(6, '0');

function readBest() {
  try { return Number(localStorage.getItem('sidewind-best') || 0); } catch { return 0; }
}

export default function App() {
  const game = useRef(createGame());
  const help = useRef(null);
  const resumeAfterHelp = useRef(false);
  const [hud, setHud] = useState(() => snapshot(game.current));
  const [best, setBest] = useState(readBest);
  const publish = () => setHud(snapshot(game.current));

  useEffect(() => {
    let frame = 0;
    let previous = performance.now();
    let publishedAt = previous;
    let lastStatus = game.current.status;
    const update = now => {
      const state = game.current;
      tick(state, (now - previous) / 1000);
      previous = now;
      if (now - publishedAt >= 33 || state.status !== lastStatus) {
        publishedAt = now;
        lastStatus = state.status;
        setHud(snapshot(state));
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
    // The loop reads the mutable game state; React's HUD snapshot is intentionally throttled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const keydown = event => {
      if (document.querySelector('dialog[open]')) return;
      const direction = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[event.code];
      if (direction) {
        event.preventDefault();
        if (!event.repeat) { move(game.current, direction); publish(); }
        return;
      }
      if (['KeyP', 'Escape'].includes(event.code) && !event.repeat) {
        event.preventDefault();
        togglePause(game.current);
        publish();
      }
    };
    const blur = () => {
      if (game.current.status === 'playing') { togglePause(game.current); publish(); }
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', keydown); window.removeEventListener('blur', blur); };
  }, []);

  useEffect(() => {
    if (hud.status === 'lost' && hud.score > best) {
      setBest(hud.score);
      try { localStorage.setItem('sidewind-best', String(hud.score)); } catch { /* Storage is optional. */ }
    }
  }, [best, hud.score, hud.status]);

  function start() {
    game.current = createGame();
    begin(game.current);
    publish();
  }
  function pause() {
    togglePause(game.current);
    publish();
  }
  function steer(direction) {
    move(game.current, direction);
    publish();
  }
  function openHelp() {
    resumeAfterHelp.current = game.current.status === 'playing';
    if (resumeAfterHelp.current) togglePause(game.current);
    publish();
    help.current?.showModal();
  }
  function closeHelp() {
    if (resumeAfterHelp.current && game.current.status === 'paused') togglePause(game.current);
    resumeAfterHelp.current = false;
    publish();
  }
  const playerLeft = `${(hud.lane + .5) / LANE_COUNT * 100}%`;
  const active = hud.status === 'playing';

  return <div className="dodger-app">
    <header className="dodger-header">
      <a className="dodger-brand" href="#game" aria-label="SIDEWINDのゲーム画面へ"><span className="brand-arrow" aria-hidden="true">◆</span><span>SIDEWIND</span></a>
      <span className="run-status"><i className={active ? 'is-active' : ''} />{statusLabel[hud.status]}</span>
      <div className="dodger-actions">
        <button className="small" onClick={openHelp}>操作方法</button>
        <button className="small" disabled={!['playing', 'paused'].includes(hud.status)} onClick={pause}>{hud.status === 'paused' ? '再開する' : '一時停止'}</button>
      </div>
    </header>
    <main className="dodger-layout" id="game">
      <aside className="drive-stats" aria-label="プレイ状況">
        <section className="score-readout"><span>スコア</span><strong className="mono">{formatScore(hud.score)}</strong><small>BEST {formatScore(best)}</small></section>
        <div className="stat-grid">
          <div><span>距離</span><strong>{hud.distance}<small> m</small></strong></div>
          <div><span>回避</span><strong>{hud.dodges}</strong></div>
          <div><span>連続回避</span><strong>{hud.combo}<small> x</small></strong></div>
        </div>
        <section className="speed-panel">
          <div><span>FLOW LEVEL</span><strong>{String(hud.level).padStart(2, '0')}</strong></div>
          <div className="speed-line"><i style={{ width: `${Math.min(100, (hud.speed - 255) / 2.55)}%` }} /></div>
          <small>{hud.speed} knots</small>
        </section>
        <p className="tip"><b>左右だけでいい。</b><br />流れを読んで、空いたレーンへ。</p>
      </aside>
      <section className={`drive-stage ${hud.shake > 0 ? 'is-shaking' : ''} ${hud.flash > 0 ? 'is-flashing' : ''}`} aria-label="SIDEWINDのゲーム画面。左右に移動して障害物を避ける">
        <div className="sky-noise" aria-hidden="true" />
        <div className="route-label" aria-hidden="true"><span>DRIFT CHANNEL / 07</span><b>LEVEL {String(hud.level).padStart(2, '0')}</b></div>
        <div className="lane-lights" aria-hidden="true">{Array.from({ length: LANE_COUNT - 1 }, (_, index) => <i key={index} style={{ left: `${(index + 1) / LANE_COUNT * 100}%` }} />)}</div>
        <div className="horizon" aria-hidden="true"><i /><i /><i /></div>
        {hud.obstacles.map(obstacle => <div className={`flow-obstacle tone-${obstacle.tone || 0}`} key={obstacle.id} style={{ left: `${(obstacle.lane + .5) / LANE_COUNT * 100}%`, top: `${obstacle.y / HEIGHT * 100}%`, height: `${OBSTACLE_HEIGHT / HEIGHT * 100}%` }} aria-hidden="true"><span /><i /></div>)}
        <div className="runner" style={{ left: playerLeft }} aria-hidden="true"><i className="runner-glow" /><i className="runner-body" /><i className="runner-core" /></div>
        {active && <div className="touch-steer" aria-label="左右操作"><button aria-label="左へ移動" onPointerDown={() => steer(-1)}><span>‹</span><small>LEFT</small></button><button aria-label="右へ移動" onPointerDown={() => steer(1)}><span>›</span><small>RIGHT</small></button></div>}
        {hud.status === 'ready' && <div className="drive-overlay intro-overlay"><section className="drive-card">
          <span className="eyebrow">A LATERAL RUNNER</span><h1>SIDEWIND</h1><p>押し寄せる障害物を、左右への移動だけでかわそう。速度は少しずつ上がっていきます。</p>
          <button className="primary" onClick={start}>走り出す</button><small>← → / A D でも移動できます</small>
        </section></div>}
        {hud.status === 'paused' && <div className="drive-overlay"><section className="drive-card compact-card" role="dialog" aria-modal="true" aria-label="一時停止">
          <span className="eyebrow">CURRENT HELD</span><h2>一時停止</h2><div className="card-actions"><button className="primary" onClick={pause}>再開する</button><button onClick={start}>最初から</button></div>
        </section></div>}
        {hud.status === 'lost' && <div className="drive-overlay"><section className="drive-card result-card" role="dialog" aria-modal="true" aria-label="航行終了">
          <span className="eyebrow">FLOW INTERRUPTED</span><h2>航行終了</h2><div className="result-row"><div><span>スコア</span><strong>{formatScore(hud.score)}</strong></div><div><span>距離</span><strong>{hud.distance}<small> m</small></strong></div><div><span>最大連続回避</span><strong>{hud.bestCombo}<small> x</small></strong></div></div>
          {hud.score >= best && hud.score > 0 && <p className="new-best">NEW BEST</p>}
          <button className="primary" onClick={start}>もう一度走る</button>
        </section></div>}
      </section>
    </main>
    <dialog className="dodger-help" ref={help} onClose={closeHelp} aria-labelledby="help-title">
      <div className="help-heading"><span className="eyebrow">HOW TO RUN</span><button className="dialog-close" aria-label="操作方法を閉じる" onClick={() => help.current?.close()}>×</button></div>
      <h2 id="help-title">流れを横切る</h2>
      <p>自機は5つのレーンを移動します。障害物が近づく前に、空いているレーンを選んでください。</p>
      <dl><div><dt>移動</dt><dd><kbd>←</kbd><kbd>→</kbd> または <kbd>A</kbd><kbd>D</kbd></dd></div><div><dt>一時停止</dt><dd><kbd>P</kbd> / <kbd>Esc</kbd></dd></div><div><dt>タッチ</dt><dd>画面下の LEFT / RIGHT ボタン</dd></div></dl>
      <p className="help-note">障害物を連続で回避するほど、回避ボーナスが大きくなります。速度は18秒ごとに一段階上がります。</p>
    </dialog>
  </div>;
}
