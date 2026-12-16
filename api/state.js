import boards from '../data/boards.json';
import { BOARDS, boardSummary } from '../lib/boards';
import { replay } from '../lib/chess-state';
export default function handler(req, res) {
  const id = Number(req.query.board || 1);
  const board = boards.boards[String(id)];
  if (!board) return res.status(404).json({ error: 'okänt bord' });
  try {
    const { chess, applied } = replay(board.moves);
    // Minib(brädena i översikten behöver varje bordets FEN.
    const summary = boardSummary(boards.boards).map((b) => {
      let fen = null;
      try { fen = replay(boards.boards[String(b.id)].moves).chess.fen(); } catch (e) { fen = null; }
      return { ...b, fen };
    });
    res.status(200).json({
      board: BOARDS[id], fen: chess.fen(),
      history: applied.map((m) => ({ san: m.san, by: m.by, at: m.at })),
      legal: chess.moves({ verbose: true }).map((m) => m.from + m.to),
      lastMove: board.moves.length ? board.moves[board.moves.length - 1] : null,
      summary,
    });
  } catch (e) {
    res.status(500).json({ error: 'positionen kunde inte läsas: ' + e.message });
  }
}
