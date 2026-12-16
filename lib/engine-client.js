'use client';

/**
 * Motorn laddas i webbläsaren, inte i serverlessfunktionen.
 *
 * VARFÖR (facit, mätt 15 dec 2026): lila-stockfish-web 0.0.11 (Stockfish 16.7)
 * bygger på emscripten-trådar och kräver Web Workers. I ren Node (alltså i en
 * Vercel-serverlessfunktion) finns ingen global Worker — felet är
 * "Worker is not defined" — och en shim på node:worker_threads faller sedan på
 * att pthread-arbetaren försöker hämta .wasm via URL.
 *
 * Alltså: motor och facit-värdering sker i klienten, från de filer som ligger
 * i public/engine/ och därför serveras som statiska filer. Servern referee:r
 * med chess.js (laglighet, en drag per dygn) och registret ÄR filen.
 *
 * Det som INTE är facit: motorvärderingen är klientberäknad och märks som
 * sådan i vyn. Facit i det här huset är det signerade registret av drag.
 */

let enginePromise = null;

async function getEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      // webpackIgnore: filen ligger i public/ och serveras statiskt —
      // utan det försöker webpack packa den i bunten och bygget faller.
      const mod = await import(/* webpackIgnore: true */ '/engine/sf16-7.js');
      const Stockfish = mod.default || mod;
      return await Stockfish({ locateFile: (p) => '/engine/' + p });
    })().catch((e) => { enginePromise = null; throw e; });
  }
  return enginePromise;
}

export async function evaluate(fen, depth = 12) {
  try {
    const engine = await getEngine();
    engine.postMessage('uci');
    let score = null;
    const best = await new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('timeout (10 s)')), 10000);
      engine.addEventListener('message', (ev) => {
        const d = ev.data || '';
        if (d.startsWith('info') && d.includes('score cp')) {
          const m = d.match(/score cp (-?\d+)/);
          if (m) score = Number(m[1]);
        }
        if (d.startsWith('bestmove')) {
          clearTimeout(to);
          const m = d.match(/bestmove\s+(\S+)/);
          resolve(m ? m[1] : null);
        }
      });
      engine.postMessage('position fen ' + fen);
      engine.postMessage('go depth ' + depth);
    });
    engine.terminate?.();
    return {
      source: 'stockfish-16.7 (klient)',
      depth,
      best,
      scoreCp: score,
      note: 'Klientberäknad värdering. Facit i det här huset är det signerade dragregistret, inte denna siffra.'
    };
  } catch (e) {
    return {
      source: 'materialvärdering — MOTORN KÖRDE INTE I KLIENTEN: ' + (e && e.message ? e.message : String(e)),
      best: null,
      scoreCp: null,
      note: 'Motorn är valfri. Serverns chess.js-referee och det signerade registret gäller ändå.'
    };
  }
}
