# Games

Forty small games that run in the browser. No server, no accounts, no network calls. Two-player games share one device.

## Layout

| File | Job |
|---|---|
| `metadata.ts` | Every game as plain data: name, kind, players, rules, controls and source. Also read by the README and icon scripts. |
| `art.ts` | A small picture of each game for the landing page and the app icon. |
| `entries.tsx` | Turns `metadata.ts` into registry entries and writes the guide under each game. |
| `GamePlayer.tsx` | Page header, and the loader for each game. A game's code is fetched only when it is opened. |
| `GamesLanding.tsx` | The filterable wall on `/categories/games`. |
| `kit.tsx` | Shared layout, chips, keyboard and swipe input, timers and best scores. |
| `logic/` | Rules as pure functions with no React. Covered by `scripts/check-games.mjs`. |
| `play/` | One component per game. `stones.tsx` serves eight games on one engine. `arcade.tsx` frames the canvas games. |

Games share this one README instead of one each, because the parts are shared.

## Canvas games

`play/arcade.tsx` runs a fixed 60 steps a second, handles keys, touch, pause and score, and passes in the theme colours.
A game is an object with `step`, `draw` and, if it needs them, `press` and `pointer`. These objects change in place: a
game loop that copied its whole world sixty times a second would only make garbage.

## Best scores

Kept in `localStorage` under `clinikkit-game-best:<game>`, per level where a game has levels.

## Add a game

1. Add an entry to `metadata.ts`, a picture to `art.ts` and a loader to `GamePlayer.tsx`.
2. Put rules in `logic/` with a check in `scripts/check-games.mjs`, and the component in `play/`.
3. Run `node scripts/check-games.mjs`, `node scripts/generate-game-icons.mjs` and `npm run update-docs`.

## Outside code

Only MIT, BSD, ISC, Apache-2.0 and CC0 work is used. Each source is pinned in `SOURCES` in `metadata.ts`, with its licence
text in `public/docs/game-credits.txt`. Libraries are pinned to exact versions in `package.json`. When you add a source,
add it in both places. Use a plain name for the game, not a trademark.
