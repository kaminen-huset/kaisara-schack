// Databaslagret (PostgREST / Supabase).
//
// FACIT (16 dec 2026): rättigheten ligger i DATABASEN, inte i den här koden.
// Varje anrop vidarebefordras med den INLOGGADES användarens eget JWT, så
// PostgREST kör RLS-policyn som just den användaren. Klienten kan inte lura
// driver_id — policyn kräver att den är lika med auth.uid().

export function dbConfig() {
  // FACIT (17 dec 2026): Vercel-miljön bär antingen namnet, och det ska inte
  // finnas två sätt att göra det rätt. Master satte NEXT_PUBLIC_SUPABASE_URL;
  // därför läser vi båda, och INTE bara den ena.
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  return { url: url.replace(/\/+$/, ''), anon };
}

export function bearer(req) {
  const h = req.headers.authorization || req.headers.Authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
}

export function uidFromToken(token) {
  try {
    const part = token.split('.')[1];
    const json = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
    return json.sub || null;
  } catch (e) {
    return null;
  }
}

// Dagens datum i Europas/Stockholms tid (december = UTC+1). Används för
// "ett eller två drag per dag", så att dagsgränsen inte glider över midnatt.
export function stockholmDate(d = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(d);
  } catch (e) {
    return new Date(d.getTime() + 3600 * 1000).toISOString().slice(0, 10);
  }
}

export async function rest(cfg, path, { method = 'GET', token, body, prefer } = {}) {
  const headers = { apikey: cfg.anon, Authorization: 'Bearer ' + token };
  if (body) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;
  let res;
  try {
    res = await fetch(cfg.url + '/rest/v1/' + path, {
      method, headers, body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    return { ok: false, status: 503, json: { message: String(e.message || e) }, code: 'NET' };
  }
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) { json = { raw: text }; }
  return {
    ok: res.ok, status: res.status, json,
    code: res.headers.get('x-error-code') || '',
    detail: res.headers.get('x-error-message') || '',
  };
}
