/**
 * A small picture of each game, as the inside of a 64 by 64 SVG.
 * The landing page shows them in theme colours; scripts/generate-game-icons.mjs turns them into app icons.
 */
export const ART_COLOURS = {
  ink: "var(--foreground)",
  red: "var(--chart-1)",
  green: "var(--chart-3)",
  amber: "var(--chart-4)",
  blue: "var(--chart-5)",
  line: "var(--input)",
  card: "var(--card)",
} as const;

const { ink, red, green, amber, blue, line, card } = ART_COLOURS;

const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const ring = (x: number, y: number, r: number, stroke: string, width = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
const box = (x: number, y: number, w: number, h: number, fill: string, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const path = (d: string, stroke: string, width = 3) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const text = (x: number, y: number, size: number, fill: string, words: string) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="${fill}">${words}</text>`;
/** Cells of a square grid; a sign picks each colour and a space leaves a gap. */
const tiles = (rows: string[], colours: Record<string, string>, size = 12, gap = 2) => {
  const start = (64 - rows.length * size - (rows.length - 1) * gap) / 2;
  return rows.flatMap((row, y) => [...row].map((sign, x) => (colours[sign] ? box(start + x * (size + gap), start + y * (size + gap), size, size, colours[sign]) : ""))).join("");
};
const playingCard = (x: number, y: number, turn: number, fill: string, inner: string) => `<g transform="rotate(${turn} ${x + 12} ${y + 17})">${box(x, y, 24, 34, fill, 3)}<rect x="${x}" y="${y}" width="24" height="34" rx="3" fill="none" stroke="${ink}" stroke-width="2"/>${inner}</g>`;
const heart = (x: number, y: number) => shape(`M${x} ${y + 6}c-9-6-6-13-1-12q1 0 1 2q0-2 1-2c5-1 8 6-1 12z`, red);
const spade = (x: number, y: number) => shape(`M${x} ${y - 8}c8 7 8 12 4 12q-3 0-3-2l1 5h-4l1-5q0 2-3 2c-4 0-4-5 4-12z`, ink);

export const ART: Record<string, string> = {
  "tic-tac-toe": path("M24 8v48M40 8v48M8 24h48M8 40h48", line) + path("M11 11l8 8m0-8l-8 8M45 45l8 8m0-8l-8 8", ink, 4) + ring(32, 32, 5, red, 4) + ring(48, 16, 5, red, 4),
  "four-in-a-row": [0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3].map((x) => dot(11 + x * 14, 11 + y * 14, 5.5, x === y ? red : (x + y * 2) % 3 === 0 && y > 1 ? amber : line))).join(""),
  reversi: box(6, 6, 52, 52, green, 4) + path("M23 6v52M41 6v52M6 23h52M6 41h52", card, 1.5) + dot(32, 32, 7, ink) + dot(14.5, 32, 7, card) + dot(49.5, 32, 7, card) + dot(32, 49.5, 7, card) + dot(49.5, 14.5, 7, ink),
  gomoku: path("M8 14h48M8 26h48M8 38h48M8 50h48M14 8v48M26 8v48M38 8v48M50 8v48", line, 1.5) + [14, 26, 38, 50].map((at) => dot(at, at, 5.5, ink)).join("") + ring(38, 26, 5, red, 2.5) + ring(26, 38, 5, red, 2.5),
  hex: [[20, 14, ink], [44, 14, line], [32, 14, line], [26, 25, ink], [38, 25, red], [50, 25, red], [32, 36, ink], [44, 36, line], [20, 36, red], [38, 47, ink], [26, 47, line], [50, 47, line]].map(([x, y, c]) => shape(`M${x} ${Number(y) - 6.5}l5.6 3.2v6.5l-5.6 3.2l-5.6-3.2v-6.5z`, String(c))).join(""),
  "nine-mens-morris": path("M8 8h48v48H8zM18 18h28v28H18zM32 8v10M32 46v10M8 32h10M46 32h10", line, 2.5) + dot(8, 8, 5, ink) + dot(32, 8, 5, ink) + dot(56, 8, 5, ink) + dot(18, 46, 5, red) + dot(46, 32, 5, red),
  go: path("M10 16h44M10 32h44M10 48h44M16 10v44M32 10v44M48 10v44", line, 1.5) + dot(32, 16, 7, ink) + dot(16, 32, 7, ink) + dot(48, 32, 7, ink) + dot(32, 48, 7, ink) + ring(32, 32, 5.5, red, 3),
  "chinese-checkers": shape("M32 4l8.1 14H56.2l-8 14l8 14H40.1L32 60l-8.1-14H7.8l8-14l-8-14h16.1z", line) + dot(32, 14, 3.6, red) + dot(28, 21, 3.6, red) + dot(36, 21, 3.6, red) + dot(32, 50, 3.6, ink) + dot(28, 43, 3.6, ink) + dot(36, 43, 3.6, ink) + dot(32, 32, 3.6, red),
  chess: shape("M20 54h26v-5c0-14-2-18-4-24c-2-7-7-12-14-13l-3-5l-3 7c-4 4-7 11-9 16c-1 3 2 6 5 5l10-4c0 7-8 9-8 18z", ink) + dot(25, 22, 2, card) + box(16, 54, 34, 5, red),
  checkers: tiles(["# # ", " # #", "# # ", " # #"], { "#": line }, 14, 0) + dot(15, 15, 5.6, ink) + dot(29, 29, 5.6, red) + dot(43, 43, 5.6, ink) + dot(43, 15, 5.6, ink) + dot(15, 43, 5.6, red),
  "dots-and-boxes": box(14, 14, 18, 18, red, 0) + path("M14 14h18v18H14zM32 32h18M50 32v18", ink) + [14, 32, 50].flatMap((x) => [14, 32, 50].map((y) => dot(x, y, 4, ink))).join(""),
  mancala: box(4, 18, 56, 28, line, 14) + [17, 27, 37, 47].flatMap((x, at) => [26, 38].map((y, row) => dot(x, y, 4, card) + dot(x - 1, y, 1.7, [red, green, amber, blue][(at + row) % 4]) + dot(x + 1.4, y + 1, 1.5, ink))).join(""),
  "sea-battle": shape("M8 38h48l-7 14H15z", ink) + box(22, 26, 20, 12, blue) + box(28, 14, 5, 12, ink) + path("M6 57q6-4 13 0t13 0t13 0t13 0", blue, 2.5) + ring(48, 14, 7, red, 2) + path("M48 4v20M38 14h20", red, 2),
  "2048": box(8, 8, 23, 23, line, 4) + box(33, 8, 23, 23, amber, 4) + box(8, 33, 23, 23, green, 4) + box(33, 33, 23, 23, red, 4) + text(19.5, 26, 17, ink, "2") + text(44.5, 26, 17, card, "0") + text(19.5, 51, 17, card, "4") + text(44.5, 51, 17, card, "8"),
  sudoku: path("M8 8h48v48H8z", ink) + path("M24 8v48M40 8v48M8 24h48M8 40h48", ink, 1.5) + text(16, 22, 13, ink, "5") + text(48, 22, 13, ink, "3") + text(32, 37, 13, red, "7") + text(16, 53, 13, ink, "9") + text(48, 53, 13, ink, "1"),
  minesweeper: path("M32 10v44M10 32h44M17 17l30 30M47 17L17 47", ink, 4) + dot(32, 32, 15, ink) + dot(27, 27, 4, card) + dot(37, 37, 3, red),
  "sliding-puzzle": [1, 2, 3, 4, 5, 6, 7, 8].map((tile, at) => box(8 + (at % 3) * 17, 8 + Math.floor(at / 3) * 17, 15, 15, tile === 8 ? red : ink, 3) + text(15.5 + (at % 3) * 17, 20 + Math.floor(at / 3) * 17, 11, card, String(tile))).join(""),
  "lights-off": tiles([".#.", "###", ".#."], { ".": line, "#": amber }, 15, 3),
  nonogram: tiles([".#.#.", "#####", "#####", ".###.", "..#.."], { ".": line, "#": red }, 9, 1.5),
  "box-pusher": box(8, 24, 24, 24, amber, 3) + path("M12 28l16 16M28 28L12 44", ink, 2.5) + dot(46, 30, 7, ink) + path("M46 38v8M34 36h10M42 54l4-8l4 8", ink, 3.5) + path("M6 56h52", line),
  snake: path("M12 46h16V30h18V16", green, 8) + dot(46, 14, 6.5, green) + dot(48, 12, 1.6, card) + dot(17, 18, 5, red),
  "brick-breaker": [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => (row === 2 && col === 1 ? "" : box(8 + col * 17, 8 + row * 8, 15, 6, [red, amber, green][row])))).join("") + dot(34, 40, 4, ink) + box(20, 50, 24, 5, ink, 2.5),
  "paddle-duel": path("M32 8v4M32 20v4M32 32v4M32 44v4M32 54v2", line) + box(8, 14, 6, 20, ink) + box(50, 30, 6, 20, ink) + dot(40, 26, 5, red),
  "cave-flyer": shape("M4 4h56v10l-20 6l-16-8L4 18zM4 60h56V48l-18-4l-18 6L4 44z", green) + box(18, 27, 22, 11, ink, 5.5) + box(12, 28, 8, 3, ink) + dot(34, 31, 2, card) + box(48, 26, 5, 14, green),
  "sky-hopper": box(6, 50, 20, 5, green, 2.5) + box(36, 36, 20, 5, green, 2.5) + box(10, 22, 18, 5, green, 2.5) + box(38, 10, 16, 18, amber, 7) + dot(43, 17, 1.8, ink) + dot(49, 17, 1.8, ink) + path("M46 33v-2", ink, 2),
  "road-hopper": box(4, 36, 56, 22, line, 0) + path("M8 47h8M24 47h8M40 47h8", card, 2.5) + box(34, 40, 18, 11, red, 3) + dot(20, 20, 10, ink) + dot(14, 11, 4.5, ink) + dot(26, 11, 4.5, ink) + dot(14, 11, 1.7, card) + dot(26, 11, 1.7, card),
  "bubble-shooter": [[12, 12, red], [26, 12, red], [40, 12, blue], [54, 12, amber], [19, 24, red], [33, 24, green], [47, 24, blue], [26, 36, amber]].map(([x, y, c]) => dot(Number(x), Number(y), 6.3, String(c))).join("") + path("M34 50l5-8", line, 2.5) + dot(32, 54, 6.5, red),
  solitaire: playingCard(8, 10, 0, card, heart(20, 27)) + playingCard(20, 18, 0, card, spade(32, 35)) + playingCard(32, 26, 0, card, heart(44, 43)),
  blackjack: playingCard(12, 15, -12, card, text(24, 38, 16, ink, "A")) + playingCard(29, 15, 10, card, heart(41, 32)),
  "crazy-eights": playingCard(8, 16, -18, card, spade(20, 33)) + playingCard(32, 16, 18, card, heart(44, 33)) + playingCard(20, 12, 0, amber, text(32, 36, 20, ink, "8")),
  hangman: path("M8 57h26M15 57V8h28v8", line, 4) + ring(43, 23, 7, ink) + path("M43 30v14M43 35l-8 6M43 35l8 6M43 44l-7 10M43 44l7 10", ink),
  "word-guess": ["W", "O", "R", "D"].map((letter, at) => box(5 + at * 14, 12, 12, 16, [ink, line, line, ink][at], 3) + text(11 + at * 14, 25, 11, at % 3 ? ink : card, letter)).join("") + [0, 1, 2, 3].map((at) => box(5 + at * 14, 34, 12, 16, ink, 3) + text(11 + at * 14, 47, 11, card, "PLAY"[at])).join(""),
  "word-search": `<g transform="rotate(45 32 32)">${box(8, 26, 48, 12, amber, 6)}</g>` + [["G", "K", "T"], ["S", "A", "P"], ["E", "L", "M"]].flatMap((row, y) => row.map((letter, x) => text(16 + x * 16, 21 + y * 16, 13, ink, letter))).join(""),
  "memory-match": box(8, 8, 22, 22, ink, 4) + box(34, 34, 22, 22, ink, 4) + box(34, 8, 22, 22, line, 4) + box(8, 34, 22, 22, line, 4) + heart(45, 20) + heart(19, 46),
  "pattern-echo": shape("M30 8v22H8A22 22 0 0 1 30 8z", red) + shape("M34 8v22h22A22 22 0 0 0 34 8z", green) + shape("M30 56V34H8a22 22 0 0 0 22 22z", amber) + shape("M34 56V34h22a22 22 0 0 1-22 22z", blue),
  "math-sprint": path("M18 10v16M10 18h16M38 18h16M12 40l12 12M24 40L12 52M38 46h16", ink, 4) + dot(46, 39, 2.6, red) + dot(46, 53, 2.6, red),
  "code-breaker": [[red, amber, blue, green], [amber, red, green, blue]].map((row, y) => row.map((colour, x) => dot(11 + x * 11, 18 + y * 18, 4.6, colour)).join("")).join("") + [0, 1].map((y) => dot(54, 14 + y * 18, 2.6, red) + ring(54, 22 + y * 18, 2, red, 1.5)).join("") + path("M8 53h48", line),
  "reaction-time": ring(32, 36, 20, ink, 4) + path("M27 8h10M32 8v8M50 18l4-4", ink, 4) + path("M32 36l8-9", red, 4),
  "whack-a-mole": shape("M18 48V34a14 14 0 0 1 28 0v14z", ink) + dot(27, 32, 2, card) + dot(37, 32, 2, card) + box(28.5, 37, 7, 5, red, 2.5) + `<ellipse cx="32" cy="50" rx="24" ry="7" fill="${line}"/>`,
  "tap-duel": box(8, 6, 48, 24, ink, 4) + box(8, 34, 48, 24, red, 4) + shape("M35 12l-10 22h7l-3 18l13-24h-8l5-16z", amber),
  "tower-defence": path("M8 12h30v20H18v20h38", line, 9) + box(42, 6, 14, 14, ink, 3) + dot(49, 13, 4, red) + box(26, 38, 14, 12, ink, 3) + dot(33, 43, 4, blue) + dot(16, 12, 4, amber) + dot(30, 12, 4, amber),
  dungeon: box(8, 8, 48, 48, ink, 4) + box(14, 14, 36, 36, line, 2) + shape("M22 44V28a10 10 0 0 1 20 0v16z", ink) + shape("M24 22l-3-9 7 5 4-8 4 8 7-5-3 9z", amber) + dot(38, 36, 2, red),
  "artillery-duel": shape("M2 58V44q12-14 22 0t20-2t18-4v20z", green) + box(8, 34, 16, 7, red, 3) + path("M16 34l9-9", ink, 4) + box(44, 32, 16, 7, blue, 3) + path("M52 32l-9-8", ink, 4) + `<path d="M27 22Q34 8 42 18" fill="none" stroke="${ink}" stroke-width="2.5" stroke-dasharray="1 5" stroke-linecap="round"/>`,
  "highway-racer": shape("M26 20h12l20 38H6z", ink) + path("M32 24v4M32 34v6M32 47v9", card, 2.5) + shape("M4 20q10-12 20 0t18-2t18 2z", green) + box(36, 42, 16, 10, red, 3) + box(39, 37, 10, 7, red, 3),
  "maze-3d": shape("M6 6l16 12v28L6 58zM58 6L42 18v28l16 12z", amber) + box(22, 18, 20, 28, line, 0) + shape("M6 58l16-12h20l16 12z", ink) + shape("M32 24l6 8-6 9-6-9z", red),
  "castle-smash": box(34, 14, 24, 6, amber, 1) + box(36, 20, 6, 18, amber, 1) + box(50, 20, 6, 18, amber, 1) + box(34, 38, 24, 6, ink, 1) + box(36, 44, 6, 12, ink, 1) + box(50, 44, 6, 12, ink, 1) + dot(46, 32, 4, red) + dot(14, 28, 6, ink) + path("M4 40q4-6 8-9", line) + path("M4 57h56", line),
  "star-defender": shape("M32 34l6 14 12 8-18-4-18 4 12-8z", ink) + dot(32, 46, 3, red) + path("M32 26v-6M32 14v-4", blue) + shape("M14 8l7 12H7zM50 8l7 12H43z", red) + dot(12, 34, 1.5, line) + dot(52, 32, 1.5, line),
  "space-rocks": shape("M12 10l14-4 10 8-2 14-14 6L8 24z", line) + shape("M46 34l10 2 2 10-8 8-9-4-1-10z", line) + `<g transform="rotate(35 26 46)">${shape("M26 34l8 20-8-5-8 5z", ink)}</g>` + dot(38, 30, 2.5, red),
  "air-hockey": box(12, 4, 40, 56, line, 6) + path("M12 32h40", card, 2.5) + ring(32, 32, 7, card, 2.5) + dot(26, 16, 7, blue) + dot(26, 16, 3, card) + dot(38, 49, 7, red) + dot(38, 49, 3, card) + dot(40, 30, 4, ink),
  pool: box(4, 12, 56, 40, ink, 5) + box(9, 17, 46, 30, green, 2) + [[9, 17], [32, 16], [55, 17], [9, 47], [32, 48], [55, 47]].map(([x, y]) => dot(x, y, 3.5, ink)).join("") + dot(20, 32, 4, card) + dot(40, 28, 4, red) + dot(40, 37, 4, amber) + dot(47, 32.5, 4, ink),
  "mini-golf": shape("M4 44q28-12 56 0v14H4z", green) + `<ellipse cx="38" cy="47" rx="7" ry="3" fill="${ink}"/>` + path("M38 47V10", ink) + shape("M38 10l16 6-16 7z", red) + dot(18, 48, 4.5, card),
  "magic-cube": [[32, 8, 0], [42, 14, 1], [22, 14, 2], [32, 20, 1]].map(([x, y, c]) => shape(`M${x} ${y - 5}l9 5.2-9 5.2-9-5.2z`, [red, amber, blue][c])).join("") + [[12, 21, 1], [22, 27, 0], [12, 33, 2], [22, 39, 1]].map(([x, y, c]) => shape(`M${x} ${y}l9 5.2v11l-9-5.2z`, [green, blue, amber][c])).join("") + [[33, 32.2, 0], [43, 26.4, 1], [33, 44.2, 1], [43, 38.4, 2]].map(([x, y, c]) => shape(`M${x} ${y}l9-5.2v11l-9 5.2z`, [red, green, ink][c])).join(""),
  "stack-tower": [[46, blue], [36, green], [26, amber]].map(([y, c]) => shape(`M32 ${Number(y) - 8}l20 9-20 9-20-9z`, String(c)) + shape(`M12 ${Number(y) + 1}v8l20 9v-8zM52 ${Number(y) + 1}v8l-20 9v-8z`, ink)).join("") + shape("M40 4l16 7-16 7-16-7z", red),
  "fruit-drop": path("M10 14v42h44V14", line, 4) + dot(22, 44, 10, green) + dot(43, 45, 9, amber) + dot(34, 28, 8, red) + path("M34 20l2-4", green) + dot(33, 8, 4, red),
  "gem-swap": shape("M18 8l10 6v10l-10 6-10-6V14z", red) + shape("M46 6l12 12-12 12-12-12z", blue) + shape("M8 38h20v18H8z", green) + shape("M46 36l12 20H34z", amber),
  "mahjong-solitaire": box(8, 20, 22, 30, line, 3) + box(34, 20, 22, 30, line, 3) + box(20, 10, 24, 33, ink, 3) + box(22, 12, 20, 29, card, 2) + dot(32, 19, 3.2, red) + dot(32, 27, 3.2, green) + dot(32, 35, 3.2, blue),
  ludo: box(6, 6, 20, 20, red, 3) + box(38, 6, 20, 20, green, 3) + box(6, 38, 20, 20, blue, 3) + box(38, 38, 20, 20, amber, 3) + [[16, 16], [48, 16], [16, 48], [48, 48]].map(([x, y]) => dot(x, y, 5.5, card)).join("") + box(28, 6, 8, 52, line, 2) + box(6, 28, 52, 8, line, 2) + dot(32, 32, 5, ink),
  "snakes-and-ladders": path("M14 8v40M26 8v40M14 16h12M14 26h12M14 36h12", amber, 3.5) + path("M40 10q16 6 4 18t6 26", green, 7) + dot(40, 10, 5, green) + dot(39, 9, 1.4, card) + dot(16, 56, 4, red),
  backgammon: box(4, 8, 56, 48, ink, 4) + [0, 1, 2, 3].map((i) => shape(`M${9 + i * 12} 12h10l-5 18z`, i % 2 ? red : amber) + shape(`M${9 + i * 12} 52h10l-5-18z`, i % 2 ? amber : red)).join("") + dot(14, 47, 5, card) + dot(14, 38, 5, card) + dot(50, 17, 5, card),
  dominoes: `<g transform="rotate(-18 24 34)">${box(13, 12, 22, 42, card, 4)}<rect x="13" y="12" width="22" height="42" rx="4" fill="none" stroke="${ink}" stroke-width="2.5"/>${path("M15 33h18", ink, 2)}${dot(19, 18, 2.4, ink)}${dot(29, 27, 2.4, ink)}${dot(24, 44, 2.4, red)}</g>` + box(40, 14, 16, 32, ink, 4) + dot(48, 22, 2.6, card) + dot(48, 38, 2.6, card),
  "yacht-dice": `<g transform="rotate(-10 22 38)">${box(8, 24, 28, 28, ink, 6)}${dot(15, 31, 2.8, card)}${dot(22, 38, 2.8, card)}${dot(29, 45, 2.8, card)}</g>` + `<g transform="rotate(12 44 22)">${box(32, 10, 24, 24, red, 5)}${dot(38, 16, 2.4, card)}${dot(50, 16, 2.4, card)}${dot(38, 28, 2.4, card)}${dot(50, 28, 2.4, card)}</g>`,
  "spider-solitaire": playingCard(6, 8, 0, card, "") + playingCard(6, 18, 0, card, spade(18, 35)) + dot(44, 32, 7, ink) + dot(44, 22, 4, ink) + path("M38 28l-6-6M38 33h-7M39 37l-5 7M50 28l6-6M50 33h7M49 37l5 7", ink, 2.5),
  freecell: [0, 1, 2, 3].map((i) => `<rect x="${5 + i * 14}" y="6" width="12" height="16" rx="2" fill="${i === 1 ? red : "none"}" stroke="${ink}" stroke-width="2"/>`).join("") + playingCard(10, 26, 0, card, heart(22, 43)) + playingCard(32, 26, 0, card, spade(44, 43)),
  hearts: shape("M32 56C6 36 8 12 24 12q6 0 8 7q2-7 8-7c16 0 18 24-8 44z", red) + spade(32, 32),
};
