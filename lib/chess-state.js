import { Chess } from 'chess.js';
export function replay(moves) {
  const c = new Chess();
  const applied = [];
  for (const m of moves) {
    const mv = c.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
    if (!mv) throw new Error('draget går inte: ' + (m.san || m.from + m.to));
    applied.push({ ...m, san: mv.san });
  }
  return { chess: c, applied };
}
export function today() { return new Date().toISOString().slice(0, 10); }
export function hasMovedToday(board) {
  const t = today();
  return board.moves.some((m) => (m.at || '').slice(0, 10) === t);
}
const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
export function materialEval(chess) {
  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = board[r][f]; if (!p) continue;
    const v = VALUES[p.type] || 0;
    score += p.color === 'w' ? v : -v;
  }
  return score;
}
