'use client';
import { useEffect, useMemo, useState } from 'react';
import { evaluate } from '../lib/engine-client';
import { Piece } from '../lib/pieces';

const FILES = 'abcdefgh';

function squaresFromFen(fen) {
  const rows = fen.split(' ')[0].split('/');
  const out = [];
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        for (let i = 0; i < Number(ch); i++) { out.push({ sq: FILES[f] + (8 - r), piece: null }); f++; }
      } else {
        out.push({ sq: FILES[f] + (8 - r), piece: ch }); f++;
      }
    }
  });
  return out;
}

function isDark(sq) {
  return (sq.charCodeAt(0) + sq.charCodeAt(1)) % 2 === 0;
}

function MiniBoard({ fen }) {
  const sq = useMemo(() => (fen ? squaresFromFen(fen) : []), [fen]);
  if (!sq.length) return <div className="mini empty" />;
  return (
    <div className="mini">
      {sq.map((s) => (
        <div key={s.sq} className={'msq ' + (isDark(s.sq) ? 'd' : 'l')}>
          {s.piece ? <Piece type={s.piece.toLowerCase()} color={s.piece === s.piece.toUpperCase() ? 'w' : 'b'} /> : null}
        </div>
      ))}
    </div>
  );
}

export default function Page() {
  const [tab, setTab] = useState(1);
  const [state, setState] = useState(null);
  const [sel, setSel] = useState(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ev, setEv] = useState(null);
  const [flip, setFlip] = useState(false);
  const [who, setWho] = useState(null);

  useEffect(() => {
    const u = localStorage.getItem('kaisara_user');
    if (u) { try { setWho(JSON.parse(u)); } catch (e) { /* ignoreras */ } }
  }, []);

  useEffect(() => {
    setState(null); setSel(null); setMsg(null); setText(''); setEv(null);
    const t = localStorage.getItem('kaisara_token');
    if (!t) { setMsg({ kind: 'err', text: 'Du måste logga in för att se borden.' }); return; }
    fetch('/api/state?board=' + tab, { headers: { Authorization: 'Bearer ' + t } })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) { setMsg({ kind: 'err', text: j.error }); return null; }
        return j;
      })
      .then((j) => { if (j) setState(j); });
  }, [tab]);

  // Motorn körs i klienten (se lib/engine-client.js för varför).
  useEffect(() => {
    if (!state || !state.fen) return;
    let live = true;
    evaluate(state.fen, 12).then((e) => { if (live) setEv(e); });
    return () => { live = false; };
  }, [state && state.fen]);

  const squares = useMemo(() => (state && state.fen ? squaresFromFen(state.fen) : []), [state]);

  // Lagliga drag: "e2e4" -> { e2: [e4, ...] }
  const legalFrom = useMemo(() => {
    const map = {};
    ((state && state.legal) || []).forEach((mv) => {
      const from = mv.slice(0, 2), to = mv.slice(2, 4);
      (map[from] = map[from] || []).push(to);
    });
    return map;
  }, [state && state.legal]);

  const shown = useMemo(() => (flip ? squares.slice().reverse() : squares), [squares, flip]);

  async function send(from, to) {
    setBusy(true); setMsg(null);
    try {
      const t = localStorage.getItem('kaisara_token');
      const r = await fetch('/api/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
        body: JSON.stringify({ board: tab, from, to }),
      });
      const j = await r.json();
      if (!r.ok) { setMsg({ kind: 'err', text: j.error }); }
      else {
        setMsg({
          kind: 'ok',
          text: 'Sparat i registret: ' + j.record.san + '. Vem som rörde står i driver_id — i databasen, inte i ett fält från klienten.',
          json: JSON.stringify(j.nextMoves, null, 2),
        });
        setSel(null); setText('');
        const s = await (await fetch('/api/state?board=' + tab, {
          headers: { Authorization: 'Bearer ' + t },
        })).json();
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
      <header className="head">
        <div>
          <h1>Kaisara schack</h1>
          <p className="lede">Tre bord. Ett eller två drag per dag och spelare. Registret är en
            databas, och rättigheten ligger i den — bara en medlem i ett bord får röra det.</p>
        </div>
        <div className="headright">
          {who ? <span className="who">{who.name}</span> : null}
          <a className="ghost" href="/login">Logga in</a>
        </div>
        <button className="ghost" onClick={() => setFlip(!flip)}>
          {flip ? 'Visa från svart' : 'Vänd brädet'}
        </button>
      </header>

      {!state ? <p className="kv">Hämtar bordet…</p> : (
        <>
          <div className="overview">
            {(state.summary || []).map((b) => (
              <button key={b.id} className={'ovcard' + (b.id === tab ? ' on' : '')} onClick={() => setTab(b.id)}>
                <div className="ovhead">
                  <strong>Bord {b.id}</strong>
                  <span className="dim">{b.title}</span>
                </div>
                <MiniBoard fen={b.fen} />
                <div className="ovkv">
                  <span>drag: {b.moves}</span>
                  <span>senast: {b.lastMove ? b.lastMove.san : '—'}</span>
                </div>
                <div className="ovkv dim">
                  <span>vit: {b.white}</span><span>svart: {b.black}</span>
                </div>
              </button>
            ))}
          </div>

          <div className="tabs" role="tablist">
            {[1, 2, 3].map((n) => (
              <button key={n} className="tab" role="tab" aria-selected={tab === n} onClick={() => setTab(n)}>
                Bord {n}
              </button>
            ))}
          </div>

          <div className="cols">
            <div className="boardwrap">
              <div className="board">
                {shown.map((s) => {
                  const dark = isDark(s.sq);
                  const last = state.lastMove && (s.sq === state.lastMove.from || s.sq === state.lastMove.to);
                  const color = s.piece ? (s.piece === s.piece.toUpperCase() ? 'w' : 'b') : null;
                  const targets = sel ? (legalFrom[sel] || []) : [];
                  const isTarget = targets.indexOf(s.sq) >= 0;
                  return (
                    <div key={s.sq}
                      className={'sq ' + (dark ? 'd' : 'l') + (sel === s.sq ? ' sel' : '') + (last ? ' last' : '') + (isTarget ? ' target' : '')}
                      onClick={() => click(s.sq)}
                      title={s.sq}>
                      {s.sq[0] === (flip ? 'h' : 'a') ? <span className="coord rank">{s.sq[1]}</span> : null}
                      {s.piece ? <Piece type={s.piece.toLowerCase()} color={color} /> : null}
                      {isTarget ? <span className="dot" /> : null}
                    </div>
                  );
                })}
              </div>
              <div className="files">
                {shown.slice(0, 8).map((s) => <span key={s.sq}>{s.sq[0]}</span>)}
              </div>
            </div>

            <div className="panel">
              <div className="card">
                <h2>{state.board.title}</h2>
                <p className="kv">Vit: <strong>{state.board.white}</strong> · Svart: <strong>{state.board.black}</strong></p>
                <p className="kv">Drag: {state.history.length} · senaste: {state.lastMove ? state.lastMove.san + ' (' + state.lastMove.by + ')' : '—'}</p>
                <p className="kv faint">Rörde: {state.lastMove ? state.lastMove.by : '—'} — vem som rörde står i registret, skilt från vem som spelar.</p>
              </div>

              <div className="card">
                <h2>Värdering</h2>
                {!ev ? <p className="kv">Beräknar…</p> : (
                  <>
                    {ev.scoreCp !== null && ev.scoreCp !== undefined &&
                      <p className="eval">{ev.scoreCp > 0 ? '+' : ''}{ev.scoreCp} cp</p>}
                    {ev.best && <p className="kv">Motorns drag: <strong>{ev.best}</strong></p>}
                    <p className="kv faint">{ev.source}</p>
                    <p className="kv faint">{ev.note}</p>
                    <p className="kv faint">Motorn körs i webbläsaren. Facit är registret, inte siffran.</p>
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
        </>
      )}

      <footer>
        Vem som rörde står i registret, skilt från vem som spelar.
        Utan utrymme att svara rör sig inget — och det datumet syns.
        Motorn körs i webbläsaren; servern referee:ar med chess.js.
      </footer>
    </div>
  );
}
