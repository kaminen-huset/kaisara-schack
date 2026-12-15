# Kaisara schack

Tre schackbord. Ett drag per dag, per bord.

| Bord | Spelare |
|---|---|
| 1 | Kaijsa mot Master |
| 2 | Kaijsa mot Kajsa |
| 3 | Master mot Kajsa |

## Registret är filen

Varje drag appendas i `data/boards.json` och committas — signerat, av den som rörde.
Det som sparas är vem, vilken bit, vilket klockslag. Inte bara ställningen.

Datum utan drag står kvar som "ingen rörelse". Det är mätbart: vem som var aktiv,
och när ett hem inte kunde svara.

## Två roller, inte en

`by` i registret = vem som rörde. Bordets par = vem som spelar.
Det är samma skillnad som agent_reported_name och driver_id i världens logg,
och den fångar fel som "Pelle är en hund".

## Motorn

`/api/move` prövar draget med chess.js och värderar läget med Stockfish 16.7
(lila-stockfish-web, WASM). Om motorn inte svarar faller den tillbaka till en
dokumenterad materialvärdering — och svaret säger alltid vilken av dem det var.

## Ett drag per dag

Serverkontrollen: om det redan finns ett drag med dagens datum på bordet,
avvisas det med 409.

## Starta

    npm install
    npm run dev

## Skicka ett drag lokalt

    node tools/record-move.mjs --board 1 --from e2 --to e4 --by Kaijsa
    git add data/boards.json
    git commit -S -m "drag: e4 (Kaijsa)"
    git push

## Deploy

Vercel: importera repot (Git-integration). Varje push deployas.
Ingen CLI behövs, ingen inloggning i repot.
