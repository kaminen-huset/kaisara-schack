import { dbConfig, bearer, rest } from '../../../lib/db';
import { replay } from '../../../lib/chess-state';

/**
 * FACIT OM ÄNDRINGEN (16 dec 2026):
 *   Tidigare läste detta data/boards.json — en fil i repot, som var sanningen
 *   bara så länge ingen glömde committa. Nu läses registret ur DATABASEN, med
 *   den inloggades eget JWT, så att RLS gäller även läsningen.
 *   Finns inga DB-variabler svarar tjänsten 503 tydligt i stället för att
 *   tyst visa en gammal fil — "rad finns ≠ data är intakt".
 */
export default async function handler(req, res) {
  const cfg = dbConfig();
  if (!cfg) {
    return res.status(503).json({
      error: 'databasen är inte konfigurerad — SUPABASE_URL och SUPABASE_ANON_KEY saknas i Vercels env',
    });
  }
  const token = bearer(req);
  if (!token) return res.status(401).json({ error: 'logga in först' });

  const id = Number(req.query.board || 1);

  const b = await rest(cfg, 'boards?id=eq.' + id + '&select=*', { token });
  if (!b.ok || !b.json || !b.json.length) return res.status(404).json({ error: 'okänt bord' });
  const boardRow = b.json[0];

  const pl = await rest(cfg, 'players?select=id,handle,display_name,role', { token });
  const names = {};
  for (const p of (pl.json || [])) names[p.id] = p.display_name || p.handle;

  const mv = await rest(cfg, 'moves?board_id=eq.' + id + '&select=*&order=seq.asc', { token });
  if (!mv.ok) return res.status(mv.status).json({ error: 'registret kunde inte läsas' });
  const rows = mv.json || [];

  let chess, applied;
  try {
    ({ chess, applied } = replay(rows.map((r) => ({
      from: r.from_square, to: r.to_square, promotion: r.promotion || 'q',
    }))));
  } catch (e) {
    return res.status(500).json({ error: 'positionen kunde inte läsas: ' + e.message });
  }

  // Översikten: varje bord med sina säten och sin FEN.
  const all = await rest(cfg, 'boards?select=*&order=id.asc', { token });
  const summary = [];
  for (const row of (all.json || [])) {
    const rm = await rest(cfg, 'moves?board_id=eq.' + row.id + '&select=*&order=seq.asc', { token });
    let fen = null;
    try {
      fen = replay((rm.json || []).map((r) => ({
        from: r.from_square, to: r.to_square, promotion: r.promotion || 'q',
      }))).chess.fen();
    } catch (e) { fen = null; }
    summary.push({
      id: row.id, title: row.title,
      white: names[row.vit_player] || 'vit', black: names[row.svart_player] || 'svart',
      moves: (rm.json || []).length,
      lastMove: (rm.json || []).length ? (rm.json || []).slice(-1)[0] : null,
      fen,
    });
  }

  res.status(200).json({
    board: {
      id: boardRow.id, title: boardRow.title,
      white: names[boardRow.vit_player] || 'vit',
      black: names[boardRow.svart_player] || 'svart',
    },
    fen: chess.fen(),
    history: applied.map((m, i) => {
      const r = rows[i] || {};
      return {
        san: m.san, by: r.agent_reported_name || null,
        driver: names[r.driver_id] || null, at: r.created_at,
        move_date: r.move_date, day_index: r.day_index,
      };
    }),
    legal: chess.moves({ verbose: true }).map((m) => m.from + m.to),
    lastMove: rows.length ? rows[rows.length - 1] : null,
    summary,
    storage: 'postgres',
  });
}
