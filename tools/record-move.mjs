// Registrera ett drag lokalt och committa det.
//   node tools/record-move.mjs --board 1 --from e2 --to e4 --by Kaijsa
import { Chess } from 'chess.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const argv = process.argv.slice(2);
const arg = (name) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : undefined; };

const boardId = String(arg('board') || '1');
const from = (arg('from') || '').toLowerCase();
const to = (arg('to') || '').toLowerCase();
const by = arg('by') || 'okänd';
const promotion = arg('promotion') || 'q';

if (!from || !to) { console.error('Användning: --board N --from e2 --to e4 --by Namn'); process.exit(1); }

const file = path.join(root, 'data', 'boards.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const board = data.boards[boardId];
if (!board) { console.error('okänt bord: ' + boardId); process.exit(1); }

const chess = new Chess();
for (const m of board.moves) chess.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
const today = new Date().toISOString().slice(0, 10);
if (board.moves.some((m) => (m.at || '').slice(0, 10) === today)) {
  console.error('det finns redan ett drag i dag på bord ' + boardId); process.exit(1);
}
let mv;
try { mv = chess.move({ from, to, promotion }); } catch (e) { console.error('ogiltigt drag: ' + e.message); process.exit(1); }
if (!mv) { console.error('ogiltigt drag'); process.exit(1); }

board.moves.push({ from, to, promotion: mv.promotion || null, san: mv.san, by, at: new Date().toISOString() });
data.updated = today;
fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
console.log('Registrerat: ' + mv.san + ' av ' + by);
console.log('Committa nu:  git add data/boards.json && git commit -S -m "drag: ' + mv.san + ' (' + by + ')" && git push');
