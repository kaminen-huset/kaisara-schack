import { Chess } from 'chess.js';
import { dbConfig, bearer, uidFromToken, rest, stockholmDate } from '../../../lib/db';
import { replay, materialEval } from '../../../lib/chess-state';

/**
 * Servern är referee, inte motståndare — och registret är DATABASEN.
 *
 * FACIT OM ÄNDRINGEN (16 dec 2026):
 *   Tidigare: registret låg i data/boards.json, och "by" kom från klienten.
 *   Då var namnet på ett drag ett påstående, inte ett bevis — och någon
 *   kunde ange vad som helst. Nu läses positionen ur DATABASEN, och infogningen
 *   görs med den inloggades eget JWT, så att RLS kräver driver_id = auth.uid().
 *
 *   Regeln är ETT ELLER TVÅ drag per dag och PER SPELARE (inte per bord) —
 *   annars dör spelet efter dag ett. "Minst ett" är att varje spelare ska
 *   röra sig; att det inte sker syns som ett uteblivet drag i registret.
 */

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST krävs' });

  const cfg = dbConfig();
  if (!cfg) {
    return res.status(503).json({
      error: 'databasen är inte konfigurerad — SUPABASE_URL och SUPABASE_ANON_KEY saknas i Vercels env',
    });
  }
  const token = bearer(req);
  if (!token) return res.status(401).json({ error: 'logga in först' });
  const uid = uidFromToken(token);
  if (!uid) return res.status(401).json({ error: 'tokenen kunde inte läsas' });

  const { board, from, to, promotion, agent_reported_name } = req.body || {};
  const id = Number(board);
  if (!id) return res.status(400).json({ error: 'board krävs' });
  if (!from || !to) return res.status(400).json({ error: 'from och to krävs' });

  // 1 · Bordet och dess säten.
  const b = await rest(cfg, 'boards?id=eq.' + id + '&select=*', { token });
  if (!b.ok || !b.json || !b.json.length) return res.status(404).json({ error: 'okänt bord' });
  const boardRow = b.json[0];

  // 2 · Positionen ur registret. Filen är inte längre sanningen.
  const m = await rest(cfg, 'moves?board_id=eq.' + id + '&select=*&order=seq.asc', { token });
  if (!m.ok) return res.status(m.status).json({ error: 'registret kunde inte läsas' });
  const rows = m.json || [];

  let chess;
  try {
    ({ chess } = replay(rows.map((r) => ({
      from: r.from_square, to: r.to_square, promotion: r.promotion || 'q',
    }))));
  } catch (e) {
    return res.status(500).json({ error: 'positionen kunde inte läsas: ' + e.message });
  }

  // 3 · Dagens drag för DENNA spelare.
  const today = stockholmDate();
  const mineToday = rows.filter((r) => r.move_date === today && r.driver_id === uid);
  if (mineToday.length >= 2) {
    return res.status(409).json({
      error: 'du har redan spelat två drag i dag på det här bordet',
      today, played: mineToday.length,
    });
  }

  // 4 · Det ska vara din tur. Det är ditt bord, men inte din tur.
  const turn = chess.turn() === 'w' ? 'vit' : 'svart';
  const seatUid = turn === 'vit' ? boardRow.vit_player : boardRow.svart_player;
  if (seatUid && seatUid !== uid) {
    return res.status(403).json({
      error: 'det är inte din tur — det är ' + turn,
      turn,
    });
  }

  // 5 · Lagligheten prövs av chess.js.
  let mv;
  try { mv = chess.move({ from, to, promotion: promotion || 'q' }); }
  catch (e) { return res.status(400).json({ error: 'ogiltigt drag: ' + e.message }); }
  if (!mv) return res.status(400).json({ error: 'ogiltigt drag' });

  // 6 · Infogningen. RLS kräver driver_id = auth.uid() och att vi är deltagare.
  const body = {
    board_id: id,
    seq: rows.length + 1,
    san: mv.san,
    from_square: mv.from,
    to_square: mv.to,
    piece: mv.piece,
    promotion: mv.promotion || null,
    move_date: today,
    day_index: mineToday.length + 1,
    driver_id: uid,
    agent_reported_name: agent_reported_name || null,
  };
  const ins = await rest(cfg, 'moves', {
    method: 'POST', token, body, prefer: 'return=representation',
  });
  if (!ins.ok) {
    const why = ins.code === '23505'
      ? 'det finns redan ett drag med den här ordningen eller dag-platsen'
      : ins.code === '42501'
        ? 'RLS vägrade: du är inte deltagare i det här bordet'
        : (ins.detail || ins.json?.message || 'infogningen misslyckades');
    return res.status(ins.status).json({ error: why, code: ins.code });
  }

  const saved = (ins.json && ins.json[0]) || body;
  res.status(200).json({
    ok: true,
    record: {
      from: mv.from, to: mv.to, san: mv.san, piece: mv.piece,
      by: saved.agent_reported_name || null,
      driver_id: saved.driver_id, at: saved.created_at || new Date().toISOString(),
      move_date: saved.move_date, day_index: saved.day_index,
    },
    fen: chess.fen(),
    material: materialEval(chess),
    nextMoves: rows.concat([saved]),
    note: 'Draget ligger i registret. Registret ÄR databasen, och vem som rörde står i driver_id.',
  });
}
