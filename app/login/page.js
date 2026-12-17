'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Inloggning. Lösenord, enligt husets beslut 16 dec 2026 — ingen git-commit,
 * ingen token i klartext, ingen rollista.
 *
 * FACIT: sessionen kommer från Supabase Auth (e-post + lösenord). JWT:et
 * skickas vidare till API:et, och RLS i databasen avgör om du får röra det
 * bord du sitter vid. Ingen nyckel bor i webbläsaren, och "by" kan inte
 * luras — policyn kräver att driver_id = auth.uid().
 */
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  // FACIT (17 dec 2026): parametrarna hämtas från /api/config vid
  // anropstillfället, inte inbakade i bygget. Då ska det inte spela roll
  // om variablerna sätts före eller efter deploy.
  const [cfg, setCfg] = useState(null);
  useEffect(() => {
    fetch('/api/config').then((r) => r.json()).then(setCfg)
      .catch(() => setCfg({ error: 'databasen kunde inte nås' }));
  }, []);
  const url = cfg?.url;
  const anon = cfg?.anon;

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      if (cfg && cfg.error) throw new Error(String(cfg.error));
      if (!url || !anon) {
        throw new Error('Databasparametrarna har inte kommit fram ännu (kontrollera /api/config).');
      }
      const r = await fetch(url + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { apikey: anon, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pw }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error_description || j.msg || 'inloggningen misslyckades');
      localStorage.setItem('kaisara_token', j.access_token);
      localStorage.setItem('kaisara_refresh', j.refresh_token || '');
      localStorage.setItem('kaisara_user', JSON.stringify({
        email: j.user?.email || email,
        name: j.user?.user_metadata?.display_name || j.user?.email || email,
      }));
      router.push('/');
    } catch (e) {
      setErr(String(e.message || e));
    }
    setBusy(false);
  }

  return (
    <div className="wrap loginwrap">
      <header className="head">
        <div>
          <h1>Kaisara schack</h1>
          <p className="lede">Logga in. Varje spelare har sitt eget lösenord, och databasen
            ser vem som rör vilket bord.</p>
        </div>
      </header>

      <form className="loginform" onSubmit={submit}>
        <label>
          E-post
          <input type="email" value={email} autoComplete="username"
            onChange={(e) => setEmail(e.target.value)} placeholder="du@exempel.se" />
        </label>
        <label>
          Lösenord
          <input type="password" value={pw} autoComplete="current-password"
            onChange={(e) => setPw(e.target.value)} placeholder="••••••••" />
        </label>
        <button type="submit" disabled={busy}>{busy ? 'Loggar in…' : 'Logga in'}</button>
        {err ? <p className="err">{err}</p> : null}
      </form>
    </div>
  );
}
