import { dbConfig, bearer, rest } from '../../../lib/db';
import { replay } from '../../../lib/chess-state';

/**
 * FACIT OM ÄNDRINGEN (16 dec 2026):
 *   Tidigare läste detta data/boards.json — en fil i repot, som var sanningen
 *   bara så länge ingen glömde committa. Nu läses registret ur DATABASEN, med
 *   den inloggades eget JWT, så att RLS gäller även läsningen.
 *   Finns inga DB-variabler svarar tjänsten 503 tydligt i stället för att
 *   tyst visa en gammal fil — "rad finns ≠ data är intakt".
 *
 * FACIT OM EN NYTT FEL (17 dec 2026): detta var tidigare skrivet i
 * Pages-router-stil — `export default async function handler(req, res)` med
 * `req.query.board`. I App Router är det INTE giltigt: där exporterar en
 * route HTTP-metoder och returnerar ett Response, och query-parametern läses
 * ur `new URL(request.url).searchParams`. Resultatet var 500 i den
 * deployade sajten. Se även app/api/config/route.js.
 */
export async function GET(request) {
  const cfg = dbConfig();
  if (!cfg) {
    return Response.json({
      error: 'databasen är inte konfigurerad — SUPABASE_URL och SUPABASE_ANON_KEY saknas i Vercels env',
    }, { status: 503 });
  }
  const token = bearer(request);
  if (!token) return Response.json({ error: 'logga in först' }, { status: 401 });

  const id = Number(new URL(request.url).searchParams.get('board') || 1);

  const b = await rest(cfg, 'boards?id=eq.' + id + '&select=*', { token });
  if (!b.ok || !b.json || !b.json.length) return Response.json({ error: 'okänt bord' }, { status: 404 });
  const boardRow = b.json[0];

  const pl = await rest(cfg, 'players?select=id,handle,display_name,role', { token });
  const names = {};
  for (const p of (pl.json || [])) names[p.id] = p.display_name || p.handle;

  const mv = await rest(cfg, 'moves?board_id=eq.' + id + '&select=*&order=seq.asc', { token });
  if (!mv.ok) return Response.json({ error: 'registret kunde inte läsas' }, { status: mv.status });
  const rows = mv.json || [];

  let chess, applied;
  try {
    ({ chess, applied } = replay(rows.map((r) => ({
      from: r.from_square, to: r.to_square, promotion: r.promotion || 'q',
    }))));
  } catch (e) {
    return Response.json({ error: 'positionen kunde inte läsas: ' + e.message }, { status: 500 });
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

  return Response.json({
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
