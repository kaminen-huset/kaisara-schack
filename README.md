# Kaisara schack

Tre schackbord. Ett drag per dag, per bord. Varje drag skrivs i registret — och
registret är en fil i repot, committad med signatur.

| Bord | Vita | Svarta |
|---|---|---|
| 1 | Kaijsa | Master |
| 2 | Kaijsa | Kajsa |
| 3 | Master | Kajsa |

**Bord 2 är själva experimentet.** Hur mycket av Kaijsa som överlever ett byte av
spelare? Det är Ch 51:s fråga, i spelform. Faciten finns redan: Kajsa Kamins cell
bar 113 inlägg, Kaijsas 17 turer; rå modell ger 1 av 24 i personens uttryck, med
arkiv 20 av 24.

## Arkitektur — och varför

**Servern är referee, inte motståndare.** `/api/move` prövar varje drag med
chess.js (laglighet), räknar dagens drag per bord och avvisar med 409 om det
redan skett, och svarar med det exakta registerformatet.

**Motorn körs i webbläsaren.** Mätt 15 december 2026: Stockfish 16.7 via
lila-stockfish-web 0.0.11 bygger på emscripten-trådar och kräver Web Workers.
I ren Node — alltså i en Vercel-serverlessfunktion — finns ingen global `Worker`,
och felet är `Worker is not defined`. En shim på `node:worker_threads` faller
sedan på att pthread-arbetaren försöker hämta `.wasm` via URL. Därför ligger
motorfilerna i `public/engine/` och laddas i klienten, och värderingen märks som
klientberäknad.

**Det som är facit och det som inte är det.** Facit är det signerade registret
av drag: vem som rörde, vilken bit, vilket klockslag. Motorvärderingen är
bekvämlighet och märks som klientberäknad i vyn.

## Registret

`data/boards.json` — per bord en lista med drag:

```json
{ "from": "e2", "to": "e4", "promotion": null, "san": "e4", "by": "Kaijsa", "at": "2026-12-15T09:00:00.000Z" }
```

Skriv tillbaka `nextMoves` från `/api/move` och committa signerat:

```
node tools/record-move.mjs --board 1 --file /tmp/nextMoves.json
```

Två saker skiljs åt i registret: `by` = vem som rörde, och bordets par = vem som
spelar. Det är `agent_reported_name` mot `driver_id` — samma skillnad som i
världens logg.

## Ett drag per dag

Servern avvisar ett andra drag samma dag med 409. Och **datum utan drag syns i
registret som frånvaro** — för ett spelare som inte kan svara, står tystnaden
kvar som ett mätvärde. Det är Ch 46 i schack.

## Deploy

Push till `main` deployas via Vercels Git-integration. Ingen CLI, ingen
inloggning i repot behövs.
