'use client';
import { useEffect, useMemo, useState } from 'react';
import { evaluate } from '../lib/engine-client';

const GLYPHS = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

function squaresFromFen(fen) {
  const rows = fen.split(' ')[0].split('/');
  const out = [];
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { for (let i = 0; i < Number(ch); i++) { out.push({ sq: 'abcdefgh'[f] + (8 - r), piece: null }); f++; } }
      else { out.push({ sq: 'abcdefgh'[f] + (8 - r), piece: ch }); f++; }
    }
  });
  return out;
}

export default function Page() {
  const [tab, setTab] = useState(1);
  const [state, setState] = useState(null);
  const [sel, setSel] = useState(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ev, setEv] = useState(null);

  useEffect(() => {
    setState(null); setSel(null); setMsg(null); setText(''); setEv(null);
    fetch('/api/state?board=' + tab).then((r) => r.json()).then(setState);
  }, [tab]);

  // Motorn körs i klienten (se lib/engine-client.js för varför).
  useEffect(() => {
    if (!state || !state.fen) return;
    let live = true;
    evaluate(state.fen, 12).then((e) => { if (live) setEv(e); });
    return () => { live = false; };
  }, [state && state.fen]);

  const squares = useMemo(() => (state && state.fen ? squaresFromFen(state.fen) : []), [state]);

  async function send(from, to) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/move', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ board: tab, from, to }),
      });
      const j = await r.json();
      if (!r.ok) { setMsg({ kind: 'err', text: j.error }); }
      else {
        setMsg({ kind: 'ok', text: 'Draget är giltigt: ' + j.record.san + ' av ' + j.record.by + '. Skriv in det i data/boards.json och committa signerat — registret är filen.', json: JSON.stringify(j.nextMoves, null, 2) });
        setSel(null); setText('');
        // Serverställningen ändras först när filen committas, så vi lägger in det
        // här i vyn — annars skulle brädet se ut att stå kvar.
        const s = await (await fetch('/api/state?board=' + tab)).json();
        setState({
          ...s,
          fen: j.fen,
          history: s.history.concat([{ san: j.record.san, by: j.record.by, at: j.record.at }]),
          lastMove: j.record,
        });
      }
    } catch (e) { setMsg({ kind: 'err', text: String(e) }); }
    setBusy(false);
  }

  function click(sq) {
    if (!state) return;
    if (!sel) { setSel(sq); return; }
    if (sel === sq) { setSel(null); return; }
    send(sel, sq);
  }

  function submitText(e) {
    e.preventDefault();
    const m = text.trim().match(/^([a-h][1-8])\s*[-x]?\s*([a-h][1-8])([qrbn])?$/i);
    if (!m) { setMsg({ kind: 'err', text: 'Skriv ett drag som e2e4' }); return; }
    send(m[1].toLowerCase(), m[2].toLowerCase());
  }

  return (
    <div className="wrap">
      <h1>Kaisara schack</h1>
      <p className="lede">Tre bord. Ett drag per dag, per bord. Varje drag skrivs i registret — filen, och ett commit med signatur.</p>

      <div className="tabs" role="tablist">
        {[1, 2, 3].map((n) => (
          <button key={n} className="tab" role="tab" aria-selected={tab === n} onClick={() => setTab(n)}>
            Bord {n}
          </button>
        ))}
      </div>

      {!state ? <p className="kv">Hämtar bordet…</p> : (
        <div className="cols">
          <div className="board">
            {squares.map((s, i) => {
              const dark = (s.sq.charCodeAt(0) + s.sq.charCodeAt(1)) % 2 === 0;
              const last = state.lastMove && (s.sq === state.lastMove.from || s.sq === state.lastMove.to);
              const piece = s.piece ? GLYPHS[s.piece === s.piece.toUpperCase() ? 'w' : 'b'][s.piece.toLowerCase()] : '';
              return (
                <div key={s.sq}
                  className={'sq ' + (dark ? 'd' : 'l') + (sel === s.sq ? ' sel' : '') + (last ? ' last' : '')}
                  onClick={() => click(s.sq)}
                  title={s.sq}>
                  <span className={s.piece && s.piece === s.piece.toUpperCase() ? 'w' : 'b'}>{piece}</span>
                </div>
              );
            })}
          </div>

          <div className="panel">
            <div className="card">
              <h2>{state.board.title}</h2>
              <p className="kv">Vit: {state.board.white} · Svart: {state.board.black}</p>
              <p className="kv">Drag: {state.history.length} · senaste: {state.lastMove ? state.lastMove.san + ' (' + state.lastMove.by + ')' : '—'}</p>
              <p className="kv" style={{ wordBreak: 'break-all' }}>FEN: {state.fen}</p>
            </div>

            <div className="card">
              <h2>Värdering</h2>
              {!ev ? <p className="kv">Beräknar…</p> : (
                <>
                  <p className="kv">{ev.source}</p>
                  {ev.best && <p className="kv">Motorns drag: <strong>{ev.best}</strong></p>}
                  {ev.scoreCp !== null && ev.scoreCp !== undefined && <p className="kv">Värdering: {ev.scoreCp > 0 ? '+' : ''}{ev.scoreCp} cp</p>}
                  <p className="kv dim">{ev.note}</p>
                </>
              )}
            </div>

            <div className="card">
              <h2>Registreringen</h2>
              <ul className="moves">
                {state.history.length === 0 && <li className="kv">Inga drag ännu.</li>}
                {state.history.map((m, i) => (
                  <li key={i}><strong>{m.san}</strong> <span className="by">{m.by} · {(m.at || '').slice(0, 10)}</span></li>
                ))}
              </ul>
            </div>

            <div className="card">
              <h2>Spela ett drag</h2>
              <p className="kv">Klicka en figur och sedan ett fält — eller skriv t.ex. e2e4.</p>
              <form onSubmit={submitText}>
                <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e2e4" />
                <button className="act" disabled={busy}>Skicka</button>
              </form>
              {msg && <p className={msg.kind === 'err' ? 'err' : 'ok'}>{msg.text}</p>}
              {msg && msg.json && <pre>{msg.json}</pre>}
            </div>
          </div>
        </div>
      )}

      <footer>
        Vem som rörde står i registret, skilt från vem som spelar.
        Utan utrymme att svara rör sig inget — och det datumet syns.
        Motorn körs i webbläsaren; servern referee:ar med chess.js.
      </footer>
    </div>
  );
}
