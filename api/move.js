import { Chess } from 'chess.js';
import boards from '../data/boards.json';
import { replay, hasMovedToday } from '../lib/chess-state';
import { seatFor } from '../lib/boards';
async function evaluate(chess) {
  try {
    const mod = await import('lila-stockfish-web/sf16-7.js');
    const Stockfish = mod.default || mod;
    const engine = await Stockfish();
    engine.postMessage('uci');
    const best = await new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('timeout')), 8000);
      engine.addEventListener('message', (ev) => {
        const d = ev.data || '';
        if (d.startsWith('bestmove')) {
          clearTimeout(to);
          const m = d.match(/bestmove\s+(\S+)/);
          resolve(m ? m[1] : null);
        }
      });
      engine.postMessage('position fen ' + chess.fen());
      engine.postMessage('go depth 12');
    });
    engine.terminate?.();
    return { source: 'stockfish-16.7', best };
  } catch (e) {
    return { source: 'materialvärdering (motor svarade inte: ' + (e && e.message) + ')', best: null };
  }
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST krävs' });
  const { board: boardId, from, to, promotion, by } = req.body || {};
  const id = Number(boardId);
  const board = boards.boards[String(id)];
  if (!board) return res.status(404).json({ error: 'okänt bord' });
  if (!from || !to) return res.status(400).json({ error: 'from och to krävs' });
  let chess;
  try { ({ chess } = replay(board.moves)); }
  catch (e) { return res.status(500).json({ error: 'positionen kunde inte läsas: ' + e.message }); }
  if (hasMovedToday(board)) {
    return res.status(409).json({ error: 'det finns redan ett drag i dag på det här bordet' });
  }
  const turn = chess.turn() === 'w' ? 'w' : 'b';
  let mv;
  try { mv = chess.move({ from, to, promotion: promotion || 'q' }); }
  catch (e) { return res.status(400).json({ error: 'ogiltigt drag: ' + e.message }); }
  if (!mv) return res.status(400).json({ error: 'ogiltigt drag' });
  const ev = await evaluate(chess);
  const who = by || seatFor(id, turn);
  const record = { from, to, promotion: mv.promotion || null, san: mv.san, by: who, at: new Date().toISOString() };
  res.status(200).json({ ok: true, record, fen: chess.fen(), eval: ev,
    nextMoves: board.moves.concat(record),
    note: 'Skriv nextMoves tillbaka i data/boards.json och committa — registret är filen.' });
}
