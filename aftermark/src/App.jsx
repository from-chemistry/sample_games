import React, { useEffect, useRef, useState } from 'react';
import { HUMAN, OPPONENT, createGame, opponentMove, playerMove, snapshot, start } from './model.js';

const recordKey = 'aftermark-record';
const initialRecord = { wins: 0, losses: 0, draws: 0 };
const statusTitles = { ready: '残像の盤面', player: 'あなたの番', opponent: '相手の番', won: '対局終了', draw: '引き分け' };

function readRecord() {
  try {
    const saved = JSON.parse(localStorage.getItem(recordKey));
    return { ...initialRecord, ...(saved && typeof saved === 'object' ? saved : {}) };
  } catch { return initialRecord; }
}

function Mark({ value }) {
  return value ? <span className={`mark ${value}`} aria-hidden="true">{value === HUMAN ? '×' : '○'}</span> : null;
}

export default function App() {
  const game = useRef(createGame());
  const help = useRef(null);
  const missTimer = useRef(0);
  const roundRecorded = useRef(false);
  const [hud, setHud] = useState(() => snapshot(game.current));
  const [record, setRecord] = useState(readRecord);
  const [missed, setMissed] = useState(false);
  const publish = () => setHud(snapshot(game.current));

  useEffect(() => () => clearTimeout(missTimer.current), []);
  useEffect(() => {
    if (hud.status !== 'opponent') return undefined;
    const timer = window.setTimeout(() => {
      opponentMove(game.current);
      publish();
    }, 650);
    return () => clearTimeout(timer);
  }, [hud.status]);
  useEffect(() => {
    if (!['won', 'draw'].includes(hud.status) || roundRecorded.current) return;
    roundRecorded.current = true;
    const key = hud.status === 'draw' ? 'draws' : hud.winner?.mark === HUMAN ? 'wins' : 'losses';
    setRecord(previous => {
      const next = { ...previous, [key]: previous[key] + 1 };
      try { localStorage.setItem(recordKey, JSON.stringify(next)); } catch { /* Storage is optional. */ }
      return next;
    });
  }, [hud.status, hud.winner]);

  function begin() {
    game.current = createGame();
    roundRecorded.current = false;
    setMissed(false);
    start(game.current);
    publish();
  }
  function choose(index) {
    const result = playerMove(game.current, index);
    if (result.type === 'hidden-hit') {
      setMissed(true);
      clearTimeout(missTimer.current);
      missTimer.current = window.setTimeout(() => setMissed(false), 560);
    }
    publish();
  }
  const resultTitle = hud.status === 'won' ? hud.winner?.mark === HUMAN ? 'あなたの勝ち' : '相手の勝ち' : '引き分け';

  return <div className="aftermark-app">
    <header className="aftermark-header">
      <a className="aftermark-brand" href="#board" aria-label="AFTERMARKの盤面へ"><span aria-hidden="true">×</span> AFTERMARK</a>
      <p>直前のOだけが、残像の向こうに消える。</p>
      <button className="small" onClick={() => help.current?.showModal()}>ルール</button>
    </header>
    <main className="aftermark-layout">
      <section className="game-intel" aria-label="対局情報">
        <div className={`turn-badge ${hud.status}`}><span>{hud.status === 'player' ? 'TURN' : hud.status === 'opponent' ? 'THINKING' : 'STATUS'}</span><strong>{statusTitles[hud.status]}</strong></div>
        <section className="memory-note">
          <span className="eyebrow">VEIL CONDITION</span>
          <h2>{hud.hidden ? 'Oが1つ見えていない' : hud.status === 'opponent' ? '盤面を照合中' : '今はすべて見えている'}</h2>
          <p>{hud.hidden ? '空いて見えるマスのどこかに、相手の直前のOがあります。' : '相手が置いたOは、次のあなたの番で1つだけ隠されます。'}</p>
        </section>
        <div className="record-card"><span>対戦記録</span><div><strong>{record.wins}</strong><small>勝</small><strong>{record.losses}</strong><small>敗</small><strong>{record.draws}</strong><small>分</small></div></div>
        <section className="legend" aria-label="プレイヤー">
          <div><Mark value={HUMAN} /><span>あなた</span></div><div><Mark value={OPPONENT} /><span>相手役</span></div>
        </section>
      </section>
      <section className="aftermark-stage" id="board" aria-label="見えない一手の○×盤">
        <div className="stage-caption"><span>MEMORY BOARD / 3 × 3</span><span>{hud.moveCount} MARKS</span></div>
        <p className={`game-notice ${missed ? 'is-missed' : ''}`} role="status">{hud.note}</p>
        <div className={`mark-board ${missed ? 'is-missed' : ''} ${hud.status === 'opponent' ? 'is-thinking' : ''}`}>
          {hud.board.map((mark, index) => {
            const occupied = !!mark;
            const winning = hud.winner?.line.includes(index);
            return <button key={index} className={`mark-cell ${occupied ? 'occupied' : ''} ${winning ? 'winning' : ''}`} disabled={hud.status !== 'player' || occupied} aria-label={`マス ${index + 1} ${mark === HUMAN ? 'あなたのX' : mark === OPPONENT ? '相手のO' : '空きマス'}`} onClick={() => choose(index)}><Mark value={mark} /></button>;
          })}
        </div>
        <div className="board-foot"><span className={hud.hidden ? 'veil-on' : ''}><i />{hud.hidden ? '直前のOは未表示' : '盤面を確認中'}</span><span>{hud.status === 'player' ? 'Xを置く' : hud.status === 'opponent' ? 'Oを待つ' : '結果を確認'}</span></div>
        {hud.status === 'ready' && <div className="aftermark-overlay"><section className="aftermark-card">
          <span className="eyebrow">HIDDEN-TURN TIC-TAC-TOE</span><h1>AFTERMARK</h1><p>相手が置いた、最後のOだけが見えません。見えないOの場所を選ぶと、Xは置けないまま手番が終わります。</p><button className="primary" onClick={begin}>対局を始める</button>
        </section></div>}
        {['won', 'draw'].includes(hud.status) && <div className="aftermark-overlay"><section className="aftermark-card result-card" role="dialog" aria-modal="true" aria-label={resultTitle}>
          <span className="eyebrow">MEMORY RESOLVED</span><h2>{resultTitle}</h2><p>{hud.status === 'draw' ? '最後まで読み切れませんでした。' : hud.winner?.mark === HUMAN ? '隠された一手を越えて、3つそろえました。' : '相手役が3つそろえました。'}</p><button className="primary" onClick={begin}>もう一局</button>
        </section></div>}
      </section>
      <aside className="turn-guide" aria-label="遊び方の要点">
        <span className="eyebrow">THE TWIST</span><ol><li><b>あなたはX。</b>空いているマスを選びます。</li><li><b>相手役はO。</b>置いた直後のOは、あなたには見えません。</li><li><b>見えないOを選ぶと、</b>Xは置けずに手番だけが終わります。</li></ol>
        <button onClick={begin}>新しい対局</button>
      </aside>
    </main>
    <dialog className="aftermark-help" ref={help} aria-labelledby="rules-title">
      <div className="help-top"><span className="eyebrow">RULES</span><button aria-label="ルールを閉じる" onClick={() => help.current?.close()}>×</button></div>
      <h2 id="rules-title">見えない一手</h2><p>あなたはX、相手役はOです。通常の○×ゲームと同様に、縦・横・斜めのどれかを3つそろえると勝ちです。</p>
      <div className="rule-emphasis"><span>重要</span><p>あなたの番では、相手が直前に置いたOが1つだけ見えません。そのマスを選ぶと、何も置かれずにあなたの手番が終了します。</p></div>
      <p>相手役は勝ち筋と防御を考えて手を選びます。見える盤面だけを信じず、相手が選びそうな場所を推理してください。</p>
    </dialog>
  </div>;
}
