// Self-check for the rules behind the games. Run: node scripts/check-games.mjs
// (Node 23.6+ strips TypeScript types natively.)
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// The sources import each other without an extension, as the bundler expects.
registerHooks({
  resolve: (specifier, context, next) => next(/^\.\.?\/[^.]*$/.test(specifier) && !context.parentURL?.includes("node_modules") ? `${specifier}.ts` : specifier, context),
});
const load = (file) => import(`../src/tools/games/${file}.ts`);

const [tiles, sudoku, search, grids, boxes, levels, mancala, dots, ships, cards, guesses, stones, words, five, pictures, data] = await Promise.all(
  ["tiles2048", "sudoku", "wordsearch", "grids", "boxes", "boxes-levels", "mancala", "dots", "ships", "cards", "guesses", "stones", "words", "words5", "pictures"]
    .map((file) => load(`logic/${file}`))
    .concat(load("metadata")),
);
const narabe = await import("@johnmorrisdotca/narabe");
const { Chess } = await import("chess.js");
const { ai } = await import("js-chess-engine");
const { EnglishDraughts, EnglishDraughtsComputerFactory } = await import("rapid-draughts/english");

// --- Catalogue ---
assert.equal(new Set(data.GAMES.map((game) => game.slug)).size, data.GAMES.length);
assert.ok(data.GAMES.length >= 21);
for (const game of data.GAMES) assert.ok(game.rules.length >= 2 && game.controls && game.sources.every((id) => data.SOURCES[id]), game.slug);

// --- 2048 ---
const rest = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
assert.deepEqual(tiles.slide([2, 2, 2, 2, ...rest], -1, 0).cells.slice(0, 4), [4, 4, 0, 0]); // one merge per tile
assert.deepEqual(tiles.slide([2, 2, 2, 0, ...rest], 1, 0).cells.slice(0, 4), [0, 0, 2, 4]); // farthest pair first
assert.deepEqual(tiles.slide([4, 2, 2, 0, ...rest], -1, 0).cells.slice(0, 4), [4, 4, 0, 0]); // a new 4 does not merge again
assert.equal(tiles.slide([2, 2, 2, 2, ...rest], -1, 0).gained, 8);
assert.equal(tiles.slide([2, 4, 8, 16, ...rest], -1, 0).moved, false);
const stuck = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
assert.equal(tiles.canMove(stuck), false);
assert.equal(tiles.canMove([4, ...stuck.slice(1)]), true);
assert.equal(tiles.newBoard().filter(Boolean).length, 2);

// --- Sudoku: count solutions with a separate brute-force solver ---
function countSolutions(board, limit = 2) {
  const at = board.reduce((best, value, square) => {
    if (value) return best;
    const free = [..."123456789"].filter((digit) => !sudoku.PEERS[square].some((peer) => board[peer] === digit));
    return !best || free.length < best.free.length ? { square, free } : best;
  }, null);
  if (!at) return 1;
  let found = 0;
  for (const digit of at.free) {
    found += countSolutions(board.with(at.square, digit), limit - found);
    if (found >= limit) break;
  }
  return found;
}
for (const givens of [42, 34, 28]) {
  const { puzzle, solution } = sudoku.generate(givens);
  assert.equal([...puzzle].filter((value) => value !== ".").length, givens);
  assert.equal(countSolutions([...puzzle].map((value) => (value === "." ? "" : value))), 1);
  assert.equal(sudoku.conflicts([...solution]).size, 0);
  assert.ok([...puzzle].every((value, square) => value === "." || value === solution[square]));
}
assert.deepEqual([...sudoku.conflicts(["1", "1", ...Array(79).fill("")])], [0, 1]);

// --- Word search ---
for (const theme of Object.values(words.THEMES)) {
  const list = theme.slice(0, 10);
  const { size, letters } = search.makeWordSearch(list, 12);
  assert.equal(letters.length, size * size);
  const lines = letters.flatMap((_, from) => letters.map((_, to) => search.lineBetween(from, to, size)));
  const texts = new Set(lines.map((line) => line.map((index) => letters[index]).join("")));
  for (const word of list) assert.ok(texts.has(word), word);
}
assert.deepEqual(search.lineBetween(0, 22, 10), [0, 11, 22]);
assert.deepEqual(search.lineBetween(0, 21, 10), [0]);

// --- Minesweeper ---
for (let i = 0; i < 50; i++) {
  const field = grids.layMines(9, 9, 10, 40);
  assert.equal(field.mines.size, 10);
  const opened = grids.openFrom(field, new Set(), new Set(), 40);
  assert.ok(opened.size >= 9 && ![...opened].some((square) => field.mines.has(square)));
}
assert.equal(grids.minesNear({ cols: 3, rows: 3, mines: new Set([0, 1, 8]) }, 4), 3);
assert.equal(grids.minesNear({ cols: 3, rows: 3, mines: new Set([2]) }, 3), 0); // no wrap round the edge

// --- Sliding puzzle: the parity of a solvable board ---
for (const size of [3, 4, 5]) {
  const board = grids.shuffledTiles(size);
  const order = board.filter(Boolean);
  const inversions = order.reduce((sum, tile, at) => sum + order.slice(at + 1).filter((later) => later < tile).length, 0);
  const gapRow = size - Math.floor(board.indexOf(0) / size);
  assert.equal((size % 2 ? inversions : inversions + gapRow + 1) % 2, 0);
  assert.equal(grids.isSolved(board), false);
}
assert.ok(grids.isSolved(grids.solvedTiles(4)));
assert.deepEqual(grids.slideTiles([1, 2, 0, 3, 4, 5, 6, 7, 8], 3, 0), [0, 1, 2, 3, 4, 5, 6, 7, 8]);

// --- Lights off ---
const dark = Array(25).fill(false);
assert.equal(grids.pressLight(dark, 5, 0).filter(Boolean).length, 3);
assert.equal(grids.pressLight(dark, 5, 12).filter(Boolean).length, 5);
assert.deepEqual(grids.pressLight(grids.pressLight(dark, 5, 7), 5, 7), dark);

// --- Nonogram: solve from the clues alone, trying every arrangement of every line ---
function arrangements(runs, length) {
  if (runs[0] === 0) return ["0".repeat(length)];
  const [first, ...others] = runs;
  const needed = others.reduce((sum, run) => sum + run + 1, 0);
  const out = [];
  for (let start = 0; start + first + needed <= length; start++) {
    const head = "0".repeat(start) + "1".repeat(first);
    if (others.length === 0) out.push(head.padEnd(length, "0"));
    else for (const tail of arrangements(others, length - head.length - 1)) out.push(`${head}0${tail}`);
  }
  return out;
}
for (const { name, size, cells } of pictures.PICTURES) {
  assert.equal(cells.length, size * size, name);
  const clues = grids.cluesOf([...cells].map((cell) => cell === "#"), size);
  const known = Array(size * size).fill(null);
  for (let changed = true; changed; ) {
    changed = false;
    for (const [lines, squareAt] of [[clues.rows, (line, at) => line * size + at], [clues.cols, (line, at) => at * size + line]]) {
      lines.forEach((runs, line) => {
        const fits = arrangements(runs, size).filter((option) => [...option].every((bit, at) => known[squareAt(line, at)] === null || known[squareAt(line, at)] === bit));
        for (let at = 0; at < size; at++) {
          const square = squareAt(line, at);
          if (known[square] === null && fits.every((option) => option[at] === fits[0][at])) {
            known[square] = fits[0][at];
            changed = true;
          }
        }
      });
    }
  }
  assert.equal(known.map((bit) => (bit === "1" ? "#" : bit === "0" ? "." : "?")).join(""), cells, `${name} needs guessing`);
}

// --- Box Pusher: every level can be cleared ---
levels.LEVELS.forEach((_, index) => {
  let frontier = [boxes.openLevel(index)];
  const seen = new Set();
  let steps = 0;
  while (frontier.length > 0 && !frontier.some(boxes.isCleared)) {
    const next = [];
    for (const state of frontier) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const moved = boxes.step(state, dx, dy);
        const key = `${moved.player}:${[...moved.crates].sort()}`;
        if (moved === state || seen.has(key)) continue;
        seen.add(key);
        next.push(moved);
      }
    }
    frontier = next;
    steps++;
  }
  assert.ok(frontier.length > 0, `level ${index + 1} cannot be cleared`);
  assert.ok(steps >= 5);
});

// --- Mancala ---
const fresh = mancala.newMancala();
assert.equal(mancala.sow(fresh, 2).turn, 0); // ends in the store: go again
assert.equal(mancala.sow(fresh, 0).turn, 1);
assert.equal(mancala.sow(fresh, 7), fresh); // not yours
const capture = mancala.sow({ ...fresh, pits: [1, 0, 4, 4, 4, 4, 0, 4, 4, 4, 4, 5, 4, 0] }, 0);
assert.deepEqual([capture.pits[6], capture.pits[1], capture.pits[11]], [6, 0, 0]);
for (let i = 0; i < 100; i++) {
  let game = fresh;
  while (!game.over) game = mancala.sow(game, mancala.legalPits(game)[Math.floor(Math.random() * mancala.legalPits(game).length)]);
  assert.equal(game.pits[6] + game.pits[13], 48);
}

// --- Dots and Boxes ---
let box = dots.newDots(2);
for (const line of [0, 2, 6]) box = dots.drawLine(box, line);
assert.equal(box.turn, 1);
box = dots.drawLine(box, 7);
assert.deepEqual([box.boxes[0], box.turn], [1, 1]); // closing a box earns another turn
let wins = 0;
for (let i = 0; i < 40; i++) {
  let game = dots.newDots(4);
  while (!dots.isOver(game)) game = dots.drawLine(game, dots.chooseLine(game, game.turn === 0));
  assert.equal(dots.countBoxes(game, 0) + dots.countBoxes(game, 1), 16);
  if (dots.countBoxes(game, 1) > dots.countBoxes(game, 0)) wins++;
}
assert.ok(wins > 25, `careful player won only ${wins} of 40`);

// --- Sea Battle ---
for (let i = 0; i < 50; i++) {
  const fleet = ships.placeFleet();
  assert.equal(new Set(fleet.flat()).size, 17);
  for (const ship of fleet) assert.ok(new Set(ship.map((square) => Math.floor(square / 10))).size === 1 || new Set(ship.map((square) => square % 10)).size === 1);
  const shots = new Set();
  while (!ships.isBeaten(fleet, shots)) {
    const shot = ships.chooseShot(fleet, shots);
    assert.ok(!shots.has(shot) && shot >= 0 && shot < 100);
    shots.add(shot);
  }
}

// --- Cards ---
const card = (text) => ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"].indexOf(text.slice(0, -1)) + "SHDC".indexOf(text.at(-1)) * 13;
assert.equal(new Set(cards.newDeck()).size, 52);
assert.deepEqual(cards.handValue([card("AS"), card("KH")]), { total: 21, soft: true });
assert.deepEqual(cards.handValue([card("AS"), card("AH"), card("9D")]), { total: 21, soft: true });
assert.deepEqual(cards.handValue([card("AS"), card("KH"), card("5D")]), { total: 16, soft: false });
assert.equal(cards.settleBlackjack([card("AS"), card("KH")], [card("7S"), card("7H"), card("7D")]), "blackjack");
assert.equal(cards.settleBlackjack([card("10S"), card("KH")], [card("10D"), card("6H"), card("8D")]), "win");
assert.equal(cards.settleBlackjack([card("10S"), card("6H"), card("8C")], [card("10D"), card("6D"), card("9D")]), "lose");
assert.deepEqual([cards.payout("blackjack", 10), cards.payout("push", 10)], [25, 10]);
assert.equal(cards.canPlay(card("8C"), card("2H"), 1), true);
assert.equal(cards.canPlay(card("2C"), card("2H"), 1), true);
assert.equal(cards.canPlay(card("3C"), card("2H"), 1), false);
assert.equal(cards.chooseEightsCard([card("8C"), card("3H")], card("2H"), 1), card("3H")); // keeps the eight

const inPlay = (game) => game.stock.length + game.waste.length + game.foundations.reduce((a, b) => a + b, 0) + game.columns.reduce((sum, column) => sum + column.up.length + column.down.length, 0);
for (let i = 0; i < 100; i++) {
  let game = cards.dealKlondike();
  for (let turn = 0; turn < 300; turn++) {
    const piles = [{ kind: "waste" }, ...game.columns.flatMap((column, index) => column.up.map((_, at) => ({ kind: "column", column: index, at })))];
    const moves = piles.flatMap((from) => [{ kind: "foundation" }, ...game.columns.map((_, column) => ({ kind: "column", column }))].flatMap((to) => cards.moveCards(game, from, to) ?? []));
    game = moves.length && Math.random() < 0.8 ? moves[Math.floor(Math.random() * moves.length)] : cards.drawStock(game, i % 2 ? 3 : 1);
    assert.equal(inPlay(game), 52);
    assert.ok(game.columns.every((column) => column.up.length > 0 || column.down.length === 0));
  }
}
const ordered = { stock: [], waste: [], foundations: [12, 13, 13, 12], columns: [{ down: [], up: [card("KS")] }, { down: [], up: [card("KC")] }, ...Array(5).fill({ down: [], up: [] })] };
assert.equal(cards.canFinish(ordered), true);
assert.equal(cards.isKlondikeWon(cards.finishStep(cards.finishStep(ordered))), true);
assert.equal(cards.moveCards(ordered, { kind: "column", column: 0, at: 0 }, { kind: "column", column: 1 }), null);

// --- Guessing games ---
assert.deepEqual(guesses.scoreCode([1, 1, 2, 3], [1, 2, 1, 1]), { exact: 1, near: 2 });
assert.deepEqual(guesses.scoreCode([0, 0, 1, 1], [0, 0, 1, 1]), { exact: 4, near: 0 });
assert.deepEqual(guesses.markWord("robot", "floor"), ["absent", "absent", "elsewhere", "right", "elsewhere"]);
assert.deepEqual(guesses.markWord("crane", "eerie"), ["absent", "absent", "elsewhere", "absent", "right"]);
const dictionary = new Set(five.FIVE_LETTER_WORDS.match(/.{5}/g));
assert.equal(new Set(words.ANSWERS).size, words.ANSWERS.length);
for (const answer of words.ANSWERS) assert.ok(dictionary.has(answer), answer);

// --- Stone games: computer plays legal moves to the end, and the hard level beats random play ---
const random = (state) => stones.actionsOf(state)[Math.floor(Math.random() * stones.actionsOf(state).length)];
for (const [variant, size, rounds, least] of [["tictactoe", 3, 12, 0], ["dropFour", 7, 3, 3], ["reversi", 8, 4, 3], ["freestyle", 13, 5, 5], ["hex", 11, 3, 3], ["nineMensMorris", 7, 2, 2]]) {
  let won = 0;
  let slowest = 0;
  for (let round = 0; round < rounds; round++) {
    let state = stones.newGame(variant, size);
    while (state.status === "playing") {
      let action = random(state);
      if (state.toPlay === "white") {
        const began = performance.now();
        action = stones.chooseAction(state, 3);
        slowest = Math.max(slowest, performance.now() - began);
      }
      const next = stones.act(state, action);
      assert.notEqual(next, state, `${variant}: illegal ${JSON.stringify(action)}`);
      state = next;
    }
    if (state.winner === "white") won++;
    if (variant === "tictactoe") assert.notEqual(state.winner, "black"); // perfect play never loses
  }
  console.log(`${variant}: hard won ${won}/${rounds}, slowest move ${Math.round(slowest)} ms`);
  assert.ok(won >= least, variant);
}
for (const variant of ["go", "chineseCheckers"]) {
  let state = stones.newGame(variant, variant === "go" ? 9 : undefined);
  for (let i = 0; i < 200 && state.status === "playing"; i++) state = stones.actionsOf(state).length ? stones.act(state, random(state)) : narabe.passTurn(state);
  assert.ok(state.moves.length > 50);
}
let passed = stones.newGame("go", 9);
passed = narabe.passTurn(narabe.passTurn(passed));
assert.deepEqual([passed.status, passed.winner], ["won", "white"]); // an empty board goes to White on komi

// --- Chess and checkers engines as this site uses them ---
const mate = new Chess();
for (const move of ["f3", "e5", "g4", "Qh4"]) mate.move(move);
assert.equal(mate.isCheckmate(), true);
const game = new Chess();
for (let i = 0; i < 12 && !game.isGameOver(); i++) {
  const [[from, to]] = Object.entries(ai(game.fen(), { level: 2, play: false }).move);
  game.move({ from: from.toLowerCase(), to: to.toLowerCase(), promotion: "q" }); // throws when illegal
}
const draughts = EnglishDraughts.setup(undefined, { moves: [], boards: [] });
const computer = EnglishDraughtsComputerFactory.alphaBeta({ maxDepth: 4 });
for (let i = 0; i < 200 && draughts.status === "playing"; i++) draughts.move(draughts.player === "dark" ? draughts.moves[0] : await computer(draughts));
assert.equal(draughts.status, "light_won");

console.log(`games: all checks passed (${data.GAMES.length} games)`);
