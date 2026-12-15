import { Chess } from 'chess.js';
import boards from '../data/boards.json';
import { replay, hasMovedToday, materialEval } from '../lib/chess-state';
import { seatFor } from '../lib/boards';

/**
 * Servern är referee, inte motståndare.
 *
 * Varje drag prövas med chess.js (laglighet), datumet kontrolleras (ett drag per
 * bord och dygn), och svaret innehåller det exakta registerformatet som ska
 * skrivas tillbaka i data/boards.json och committas signerat.
 *
 * FACIT (mätt 15 dec 2026): motorn (Stockfish 16.7 via lila-stockfish-web)
 * kräver Web Workers och kan INTE köras i en Node-serverlessfunktion —
 * "Worker is not defined". Motorvärderingen sker därför i klienten, från
 * /engine/, och märks som klientberäknad. Det som bär facit är registret.
 */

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
    return res.status(409).json({
      error: 'det finns redan ett drag i dag på det här bordet',
      today: new Date().toISOString().slice(0, 10),
      note: 'Ett drag per bord och dygn. Registret visar datum utan drag — och det är också ett facit.'
    });
  }

  const turn = chess.turn() === 'w' ? 'w' : 'b';
  let mv;
  try { mv = chess.move({ from, to, promotion: promotion || 'q' }); }
  catch (e) { return res.status(400).json({ error: 'ogiltigt drag: ' + e.message }); }
  if (!mv) return res.status(400).json({ error: 'ogiltigt drag' });

  const who = by || seatFor(id, turn);
  const record = {
    from, to,
    promotion: mv.promotion || null,
    san: mv.san,
    by: who,
    at: new Date().toISOString()
  };

  res.status(200).json({
    ok: true,
    record,
    fen: chess.fen(),
    material: materialEval(chess),
    nextMoves: board.moves.concat(record),
    note: 'Skriv nextMoves tillbaka i data/boards.json och committa signerat — registret ÄR filen.'
  });
}
