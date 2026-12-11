/**
 * Every game as plain data: listing, search text, rules and credits.
 * No React here, so the icon script and the README generator can read it too.
 * To add a game: add an entry, a loader in GamePlayer.tsx and a picture in art.ts.
 */

export const GENRES = {
  board: "Board",
  puzzle: "Puzzle",
  arcade: "Arcade",
  card: "Card",
  word: "Word",
  brain: "Brain",
  reaction: "Reaction",
} as const;

export type Genre = keyof typeof GENRES;

const gist = (id: string, commit: string) => `https://gist.github.com/straker/${id}/${commit}`;

/** Open-source work a game is built on. Licence texts are in public/docs/game-credits.txt. */
export const SOURCES = {
  narabe: { title: "narabe 1.5.0", author: "John Morris", licence: "MIT", url: "https://github.com/johnmorrisdotca/narabe" },
  chess: { title: "chess.js 1.4.0", author: "Jeff Hlywa", licence: "BSD-2-Clause", url: "https://github.com/jhlywa/chess.js" },
  chessEngine: { title: "js-chess-engine 2.4.6", author: "Josef Jadrny", licence: "MIT", url: "https://github.com/josefjadrny/js-chess-engine" },
  draughts: { title: "rapid-draughts 1.0.6", author: "loks0n", licence: "MIT", url: "https://github.com/loks0n/rapid-draughts" },
  mancala: { title: "mancala-js", author: "Joseph Sivits", licence: "MIT", url: "https://github.com/josephsivits/mancala-js/tree/4e268b8c5da158252115e50732a6a210122fb4cf" },
  tiles2048: { title: "2048", author: "Gabriele Cirulli", licence: "MIT", url: "https://github.com/gabrielecirulli/2048/tree/478b6ec346e3787f589e4af751378d06ded4cbbc" },
  sudoku: { title: "sudoku.js", author: "Rob McGuire-Dale", licence: "MIT", url: "https://github.com/robatron/sudoku.js/tree/4362a13510925f03a2f749b4657a8e4c5f36a869" },
  wordfind: { title: "wordfind", author: "BunKat LLC", licence: "MIT", url: "https://github.com/bunkat/wordfind/tree/579ef5abb9e0e25f48f0fdb8fafda875296e692f" },
  words: { title: "Words list", author: "atebits", licence: "CC0-1.0", url: "https://github.com/atebits/Words/tree/f4976d6a6d34beb431dec8d4b443a138f4dc8bee" },
  boxes: { title: "Basic Sokoban", author: "Steven Lambert", licence: "CC0-1.0", url: gist("2fddb507d4bb6bec54ea2fdb022d020c", "1096a4ce0175f9eaf47d1141a467889e82f39b06") },
  snake: { title: "Basic Snake", author: "Steven Lambert", licence: "CC0-1.0", url: gist("ff00b4b49669ad3dec890306d348adc4", "728aa4da4835c0d321a22ea4ccbe588a8c28c418") },
  bricks: { title: "Basic Breakout", author: "Steven Lambert", licence: "CC0-1.0", url: gist("98a2aed6a7686d26c04810f08bfaf66b", "9e2eb0baf8cc542ae08f21bb8f543a093da3fc3d") },
  paddles: { title: "Basic Pong", author: "Steven Lambert", licence: "CC0-1.0", url: gist("81b59eecf70da93af396f963596dfdc5", "e802bb2019453a4c6a8fb87a2cc8ef6d261615d7") },
  cave: { title: "Basic Classic Helicopter", author: "Steven Lambert", licence: "CC0-1.0", url: gist("0d25ae9d235f6a62f8287fd36a097043", "9c5be0a78bf2ae176b35d3d12454abbfc1bc232b") },
  hopper: { title: "Basic Doodle Jump", author: "Steven Lambert", licence: "CC0-1.0", url: gist("b96a4a68bd6d79cf75a833d98a2b654f", "8ceae530dc7e03987c38622e22c7de5251b619cc") },
  road: { title: "Basic Frogger", author: "Steven Lambert", licence: "CC0-1.0", url: gist("82a4368849cbd441b05bd6a044f2b2d3", "32719c7b1ad08916f4e0a1bdf1a3e90a1c5bcbf6") },
  bubbles: { title: "Basic Puzzle Bobble", author: "Steven Lambert", licence: "CC0-1.0", url: gist("afc5bedc7f4b4bc65ba8b05c435f6d32", "7c8886a88d46b1f2a975e3c3992f91cada4addfa") },
} as const;

export type SourceId = keyof typeof SOURCES;

export interface GameInfo {
  slug: string;
  name: string;
  description: string;
  genre: Genre;
  /** How many people can play on one device. One player means alone or against the computer. */
  players: readonly (1 | 2)[];
  keywords: readonly string[];
  rules: readonly string[];
  controls: string;
  /** Empty when the game was written for this site. */
  sources: readonly SourceId[];
}

const CLICK_OR_ARROWS = "Click or tap a square. On a keyboard, move with the arrow keys and press Enter.";
const CHOOSE_THEN_SQUARE = "Choose a piece, then a dotted square. On a keyboard, use the arrow keys and Enter.";

export const GAMES: readonly GameInfo[] = [
  // Board
  {
    slug: "tic-tac-toe",
    name: "Tic-Tac-Toe",
    description: "Noughts and crosses against the computer or a friend. Three in a row wins.",
    genre: "board",
    players: [1, 2],
    keywords: ["noughts and crosses", "xo", "three in a row", "2 player"],
    rules: [
      "Take turns to mark a square. X goes first.",
      "The first to get three in a row, across, down or diagonally, wins.",
      "If all nine squares fill up with no row of three, it is a draw.",
    ],
    controls: CLICK_OR_ARROWS,
    sources: ["narabe"],
  },
  {
    slug: "four-in-a-row",
    name: "Four in a Row",
    description: "Drop discs into seven columns and line up four before your opponent does.",
    genre: "board",
    players: [1, 2],
    keywords: ["connect", "drop four", "4 in a row", "2 player"],
    rules: [
      "Take turns to drop a disc. It falls to the lowest free space in that column.",
      "Line up four of your discs across, down or diagonally to win.",
      "A full board with no line of four is a draw.",
    ],
    controls: "Click or tap anywhere in a column. On a keyboard, choose with the arrow keys and press Enter.",
    sources: ["narabe"],
  },
  {
    slug: "reversi",
    name: "Reversi",
    description: "Trap your opponent's discs between yours to flip them. Most discs at the end wins.",
    genre: "board",
    players: [1, 2],
    keywords: ["othello style", "flip discs", "strategy", "2 player"],
    rules: [
      "Place a disc so that a line of your opponent's discs is trapped between it and another of yours. The trapped discs turn over.",
      "You can only play where at least one disc flips. The dots show those squares. With no such square, your turn is passed.",
      "When neither side can move, whoever has more discs wins. Discs in the corners can never be flipped back.",
    ],
    controls: CLICK_OR_ARROWS,
    sources: ["narabe"],
  },
  {
    slug: "gomoku",
    name: "Gomoku",
    description: "Five in a row: place stones on the crossings and be the first to line up five.",
    genre: "board",
    players: [1, 2],
    keywords: ["gobang", "five in a row", "stones", "2 player"],
    rules: [
      "Black plays first. Take turns to place one stone on an empty crossing.",
      "Five or more of your stones in an unbroken line, across, down or diagonally, wins.",
      "Watch for an open line of three: left alone it becomes an open four, which cannot be stopped.",
    ],
    controls: "Click or tap a crossing. On a keyboard, move with the arrow keys and press Enter.",
    sources: ["narabe"],
  },
  {
    slug: "hex",
    name: "Hex",
    description: "Build a chain across the board while blocking your opponent's. A draw is impossible.",
    genre: "board",
    players: [1, 2],
    keywords: ["connection game", "strategy", "hexagon", "2 player"],
    rules: [
      "Black joins the top edge to the bottom edge. White joins the left edge to the right edge.",
      "Take turns to claim any empty cell. Stones never move and are never taken.",
      "The first unbroken chain between your two edges wins. One side always gets there.",
    ],
    controls: "Click or tap a cell. On a keyboard, move with the arrow keys and press Enter. On a phone, drag the board sideways to see all of it.",
    sources: ["narabe"],
  },
  {
    slug: "nine-mens-morris",
    name: "Nine Men's Morris",
    description: "Form rows of three to remove enemy pieces in this strategy game known since Roman times.",
    genre: "board",
    players: [1, 2],
    keywords: ["mill", "merels", "morris", "2 player"],
    rules: [
      "First, take turns to place nine pieces each on the points.",
      "Then slide one piece a turn along a line to the next free point. With only three pieces left, you may jump to any free point.",
      "Three of yours in a row along a line is a mill: remove one enemy piece that is not itself in a mill.",
      "You win when your opponent has two pieces left or cannot move.",
    ],
    controls: "Click or tap a point to place. To move, choose your piece, then where it goes. On a keyboard, use the arrow keys and Enter.",
    sources: ["narabe"],
  },
  {
    slug: "go",
    name: "Go 9×9",
    description: "Surround territory and capture stones on the quick nine-line board. For two players.",
    genre: "board",
    players: [2],
    keywords: ["baduk", "weiqi", "igo", "2 player"],
    rules: [
      "Black plays first. Take turns to place a stone on a crossing.",
      "A group with no empty crossing next to it is captured and removed.",
      "You may not retake a single stone at once in a way that repeats the position (ko).",
      "Pass when nothing is left to gain. Two passes in a row end the game. Your stones and the space they surround count, and White gets extra points for going second. Capture dead stones before you pass.",
    ],
    controls: "Click or tap a crossing, or use the arrow keys and Enter. The Pass button ends your turn without a stone.",
    sources: ["narabe"],
  },
  {
    slug: "chinese-checkers",
    name: "Chinese Checkers",
    description: "Race your marbles across the star, hopping over any piece in the way. For two players.",
    genre: "board",
    players: [2],
    keywords: ["star", "halma", "marbles", "race", "2 player"],
    rules: [
      "Move one marble a turn: one step to a neighbouring hole, or a hop over a marble of either colour next to it into the hole just behind.",
      "One turn may chain several hops. Nothing is captured.",
      "The first to fill the opposite point of the star wins.",
    ],
    controls: "Choose a marble, then one of the dotted holes. On a keyboard, use the arrow keys and Enter.",
    sources: ["narabe"],
  },
  {
    slug: "chess",
    name: "Chess",
    description: "Full chess with every rule, against a computer with three levels or a friend.",
    genre: "board",
    players: [1, 2],
    keywords: ["chess vs computer", "checkmate", "strategy", "2 player"],
    rules: [
      "Checkmate the enemy king: attack it so that it has no escape.",
      "Castling, en passant and promotion are all included. The dots show where the chosen piece may go.",
      "Stalemate, threefold repetition, the fifty-move rule and too few pieces to mate are draws.",
    ],
    controls: CHOOSE_THEN_SQUARE,
    sources: ["chess", "chessEngine"],
  },
  {
    slug: "checkers",
    name: "Checkers",
    description: "Jump and capture on the dark squares. Also called draughts, with forced captures and kings.",
    genre: "board",
    players: [1, 2],
    keywords: ["draughts", "jump", "kings", "2 player"],
    rules: [
      "Men move one square diagonally forward. Jump an enemy piece to capture it, and keep jumping if you can.",
      "If a capture is available you must take one. The pieces that can move are ringed.",
      "Reach the far row to crown a king, which also moves backwards.",
      "You win when your opponent has no pieces or no moves.",
    ],
    controls: CHOOSE_THEN_SQUARE,
    sources: ["draughts"],
  },
  {
    slug: "dots-and-boxes",
    name: "Dots and Boxes",
    description: "Draw lines between dots and claim every box you close. Closing one earns another turn.",
    genre: "board",
    players: [1, 2],
    keywords: ["paper game", "boxes", "lines", "2 player"],
    rules: [
      "Take turns to draw one line between two neighbouring dots.",
      "Draw the fourth side of a box to claim it and go again.",
      "When every line is drawn, whoever owns more boxes wins. Avoid drawing the third side of a box.",
    ],
    controls: "Click or tap a gap between two dots. On a keyboard, move with the arrow keys and press Enter to draw.",
    sources: [],
  },
  {
    slug: "mancala",
    name: "Mancala",
    description: "Sow stones around the board and collect the most in your store.",
    genre: "board",
    players: [1, 2],
    keywords: ["kalah", "stones", "seeds", "2 player"],
    rules: [
      "Pick one of your six pits. Its stones are dropped one by one anticlockwise, including your store but not your opponent's.",
      "End in your own store and you go again.",
      "End in an empty pit on your side and you capture that stone with everything opposite.",
      "When one side is empty, the other player keeps the stones left. The fuller store wins.",
    ],
    controls: "Click or tap one of your pits. On a keyboard, use the arrow keys and Enter.",
    sources: ["mancala"],
  },
  {
    slug: "sea-battle",
    name: "Sea Battle",
    description: "Hunt down a hidden fleet of five ships before the computer finds yours.",
    genre: "board",
    players: [1],
    keywords: ["ships", "naval", "fleet", "grid"],
    rules: [
      "Both fleets are placed at random: ships of 5, 4, 3, 3 and 2 squares. Shuffle yours before the first shot if you like.",
      "Take turns to fire at one square. A dot is a miss and a cross is a hit.",
      "A ship sinks when every square is hit. Sink all five to win.",
    ],
    controls: CLICK_OR_ARROWS,
    sources: [],
  },

  // Puzzle
  {
    slug: "2048",
    name: "2048",
    description: "Slide numbered tiles, merge equal pairs and work up to 2048.",
    genre: "puzzle",
    players: [1],
    keywords: ["number tiles", "merge", "sliding"],
    rules: [
      "Each move slides every tile as far as it will go.",
      "Two equal tiles that meet become one tile with their sum. A tile merges only once a move.",
      "A new 2 or 4 appears after each move. Reach 2048 to win, then carry on for a higher score.",
      "The game ends when no tile can move.",
    ],
    controls: "Arrow keys or WASD. On a phone, swipe the board.",
    sources: ["tiles2048"],
  },
  {
    slug: "sudoku",
    name: "Sudoku",
    description: "Fresh number puzzles in three levels, each with exactly one solution.",
    genre: "puzzle",
    players: [1],
    keywords: ["number puzzle", "logic", "9x9"],
    rules: [
      "Fill the grid so that every row, every column and every 3 by 3 box holds the digits 1 to 9 once each.",
      "A digit that clashes with another is shown in red.",
      "Turn on Notes to pencil in small candidate digits.",
    ],
    controls: "Choose a square, then a digit below. On a keyboard: arrow keys, 1 to 9, Backspace to clear and N for notes.",
    sources: ["sudoku"],
  },
  {
    slug: "minesweeper",
    name: "Minesweeper",
    description: "Clear the field using the number clues. The first square is always safe.",
    genre: "puzzle",
    players: [1],
    keywords: ["mines", "logic", "flags"],
    rules: [
      "Open a square. A number says how many of its eight neighbours hide a mine.",
      "Flag the squares you know are mined.",
      "Open every square without a mine to win. Open a mine and the game ends.",
    ],
    controls: "Click to open and right-click to flag. On a phone, switch between Open and Flag. On a keyboard: arrow keys, Enter to open and F to flag.",
    sources: [],
  },
  {
    slug: "sliding-puzzle",
    name: "Sliding Puzzle",
    description: "Put the numbered tiles back in order using the one empty space.",
    genre: "puzzle",
    players: [1],
    keywords: ["15 puzzle", "fifteen", "tiles", "8 puzzle"],
    rules: [
      "Tiles in line with the gap can slide into it.",
      "Arrange them in order from the top left, with the gap at the bottom right.",
      "Every shuffle can be solved. Fewer moves is better.",
    ],
    controls: "Click or tap a tile in line with the gap, or push tiles with the arrow keys.",
    sources: [],
  },
  {
    slug: "lights-off",
    name: "Lights Off",
    description: "Each press flips a light and its neighbours. Turn the whole board dark.",
    genre: "puzzle",
    players: [1],
    keywords: ["lights", "toggle", "logic"],
    rules: [
      "Pressing a square switches it and the squares above, below, left and right.",
      "Switch off every light to win.",
      "Every board can be solved. The order of your presses does not matter.",
    ],
    controls: CLICK_OR_ARROWS,
    sources: [],
  },
  {
    slug: "nonogram",
    name: "Nonogram",
    description: "Use the number clues to fill in squares and uncover a small picture.",
    genre: "puzzle",
    players: [1],
    keywords: ["griddler", "picture logic", "japanese puzzle"],
    rules: [
      "The numbers beside a row or above a column list the runs of filled squares in it, in order.",
      "There is at least one empty square between two runs.",
      "Match every clue to finish the picture. Mark squares you know are empty with a cross.",
    ],
    controls: "Click to fill and right-click to cross out. On a phone, switch between Fill and Cross. On a keyboard: arrow keys, Enter to fill and X to cross.",
    sources: [],
  },
  {
    slug: "box-pusher",
    name: "Box Pusher",
    description: "Push every crate onto a marked spot across ten warehouse levels.",
    genre: "puzzle",
    players: [1],
    keywords: ["warehouse", "crates", "push boxes", "levels"],
    rules: [
      "Walk into a crate to push it. You can push one crate at a time and never pull.",
      "Put a crate on every marked spot to clear the level.",
      "A crate pushed into a corner is stuck, so undo or restart the level.",
    ],
    controls: "Arrow keys or WASD, and U to undo. On a phone, swipe or use the arrow buttons.",
    sources: ["boxes"],
  },

  // Arcade
  {
    slug: "snake",
    name: "Snake",
    description: "Eat, grow and don't bite your own tail. The edges wrap around.",
    genre: "arcade",
    players: [1],
    keywords: ["classic", "retro"],
    rules: [
      "Steer the snake to the food. Each bite adds a point and makes it longer.",
      "Leaving one edge brings you back on the opposite side.",
      "Running into your own body ends the game. It speeds up as you grow.",
    ],
    controls: "Arrow keys or WASD. On a phone, swipe or use the arrow buttons. P pauses.",
    sources: ["snake"],
  },
  {
    slug: "brick-breaker",
    name: "Brick Breaker",
    description: "Bounce the ball off your paddle and clear the wall of bricks.",
    genre: "arcade",
    players: [1],
    keywords: ["paddle", "ball", "bricks", "retro"],
    rules: [
      "Keep the ball in play with the paddle. Where it lands on the paddle sets the angle.",
      "Each brick is worth points, and higher rows are worth more.",
      "You have three balls. Clear the wall to reach the next, faster level.",
    ],
    controls: "Left and right arrow keys, and Space to launch. Or drag anywhere on the board and tap to launch. P pauses.",
    sources: ["bricks"],
  },
  {
    slug: "paddle-duel",
    name: "Paddle Duel",
    description: "Table tennis at its simplest, against the computer or a friend. First to seven.",
    genre: "arcade",
    players: [1, 2],
    keywords: ["ping pong", "table tennis", "retro", "2 player"],
    rules: [
      "Move your paddle up and down to return the ball.",
      "You score when the ball gets past the other paddle. First to seven points wins.",
      "The ball speeds up with every hit, and the edge of the paddle sends it off at a steeper angle.",
    ],
    controls: "Left paddle: W and S. Right paddle: up and down arrows. With one player, either set moves your paddle. On a touch screen, drag on your own half. P pauses.",
    sources: ["paddles"],
  },
  {
    slug: "cave-flyer",
    name: "Cave Flyer",
    description: "Hold to climb and let go to sink. How far into the cave can you fly?",
    genre: "arcade",
    players: [1],
    keywords: ["helicopter", "one button", "endless"],
    rules: [
      "Your craft always moves forward. Hold to rise and release to fall.",
      "Avoid the roof, the floor and the pillars.",
      "Your score is the distance flown. The cave slowly narrows.",
    ],
    controls: "Hold Space or the up arrow, or press and hold the screen. P pauses.",
    sources: ["cave"],
  },
  {
    slug: "sky-hopper",
    name: "Sky Hopper",
    description: "Bounce from ledge to ledge and climb as high as you can.",
    genre: "arcade",
    players: [1],
    keywords: ["jump", "platform", "endless", "climb"],
    rules: [
      "You bounce by yourself each time you land on a ledge.",
      "Steer left and right. Going off one side brings you back on the other.",
      "The gaps grow as you climb. Fall off the bottom and the game ends.",
    ],
    controls: "Left and right arrow keys. On a touch screen, hold the left or right half. P pauses.",
    sources: ["hopper"],
  },
  {
    slug: "road-hopper",
    name: "Road Hopper",
    description: "Dodge the traffic, ride the logs and fill all five bays on the far bank.",
    genre: "arcade",
    players: [1],
    keywords: ["cross the road", "frog", "traffic", "retro"],
    rules: [
      "Hop across the road without being hit.",
      "On the river you must stand on a log or a lily pad. It carries you along, so don't drift off the edge.",
      "Land in an open bay. Fill all five to reach the next, faster level. You have three lives.",
    ],
    controls: "Arrow keys or WASD. On a phone, swipe or use the arrow buttons. P pauses.",
    sources: ["road"],
  },
  {
    slug: "bubble-shooter",
    name: "Bubble Shooter",
    description: "Aim, match three of a colour and bring the rest crashing down.",
    genre: "arcade",
    players: [1],
    keywords: ["bubbles", "match 3", "aim"],
    rules: [
      "Fire bubbles up the board. Three or more touching bubbles of one colour pop.",
      "Bubbles left hanging from nothing fall too, for extra points.",
      "A new row comes down every eight shots. Clear the board to win. If bubbles reach the dashed line, the game ends.",
    ],
    controls: "Point and click, or drag and release. On a keyboard, aim with the left and right arrows and fire with Space. P pauses.",
    sources: ["bubbles"],
  },

  // Card
  {
    slug: "solitaire",
    name: "Klondike Solitaire",
    description: "The classic patience game. Draw one or three, with undo and automatic finish.",
    genre: "card",
    players: [1],
    keywords: ["patience", "klondike", "cards"],
    rules: [
      "Build the four foundations up by suit, from ace to king.",
      "In the seven columns, build down in alternating colours. Only a king may start an empty column.",
      "Press the stock to turn over new cards. When it runs out, press it again to go through the pile once more.",
    ],
    controls: "Choose a card, then where it goes. Press a chosen card again to send it to a foundation. On a keyboard, use Tab to move and Enter to choose, D to draw and U to undo.",
    sources: [],
  },
  {
    slug: "blackjack",
    name: "Blackjack",
    description: "Get closer to 21 than the dealer without going over. Pretend chips only, no money.",
    genre: "card",
    players: [1],
    keywords: ["21", "twenty one", "cards", "dealer"],
    rules: [
      "Number cards count their value, face cards count 10 and an ace counts 1 or 11.",
      "Hit to take a card or stand to stop. Double takes one last card for twice the bet. Over 21 loses at once.",
      "The dealer draws to 17. A two-card 21 pays three chips for every two bet. A tie returns your bet.",
      "You start with 100 pretend chips. They have no value.",
    ],
    controls: "Use the buttons, or press H to hit, S to stand, D to double and N to deal.",
    sources: [],
  },
  {
    slug: "crazy-eights",
    name: "Crazy Eights",
    description: "Shed your hand by matching suit or rank. Eights are wild.",
    genre: "card",
    players: [1],
    keywords: ["shedding", "cards", "eights"],
    rules: [
      "Play a card that matches the top card by suit or by rank.",
      "An eight can go on anything, and you choose the suit that follows.",
      "With nothing to play, draw a card. If you still cannot play, your turn passes.",
      "The first to empty their hand wins.",
    ],
    controls: "Click or tap a raised card to play it. On a keyboard, use the arrow keys and Enter, and D to draw.",
    sources: [],
  },

  // Word
  {
    slug: "hangman",
    name: "Hangman",
    description: "Guess the hidden word letter by letter, or set a secret word for a friend.",
    genre: "word",
    players: [1, 2],
    keywords: ["guess the word", "letters", "spelling", "2 player"],
    rules: [
      "Guess one letter at a time. Right letters appear in the word.",
      "Six wrong guesses finish the drawing and you lose.",
      "With two players, one types a secret word and hands over the device.",
    ],
    controls: "Tap the letters or type on your keyboard.",
    sources: [],
  },
  {
    slug: "word-guess",
    name: "Word Guess",
    description: "Find the five-letter word in six tries, with as many rounds as you like.",
    genre: "word",
    players: [1],
    keywords: ["five letter word", "guess", "vocabulary"],
    rules: [
      "Type any real five-letter word and press Enter.",
      "A filled square means the letter is in the right place. A circled one is in the word but somewhere else. A faded one is not in the word.",
      "You have six tries.",
    ],
    controls: "Type on your keyboard or use the keys on screen.",
    sources: ["words"],
  },
  {
    slug: "word-search",
    name: "Word Search",
    description: "Find every hidden word, forwards, backwards and diagonally. Six themes.",
    genre: "word",
    players: [1],
    keywords: ["word find", "hidden words", "letters"],
    rules: [
      "The words listed are hidden in straight lines in any of eight directions.",
      "Mark a word from its first letter to its last, or the other way round.",
      "Find them all. The clock shows your time.",
    ],
    controls: "Drag across a word, or tap its first letter and then its last. On a keyboard, use the arrow keys and press Enter at each end.",
    sources: ["wordfind"],
  },

  // Brain
  {
    slug: "memory-match",
    name: "Memory Match",
    description: "Turn over two cards at a time and find all the pairs, alone or against a friend.",
    genre: "brain",
    players: [1, 2],
    keywords: ["pairs", "concentration", "memory game", "2 player"],
    rules: [
      "Turn over two cards. If they match, they stay.",
      "If not, they turn back, so remember where they were.",
      "Alone, use as few turns as you can. With two players, a pair earns another turn and most pairs wins.",
    ],
    controls: CLICK_OR_ARROWS,
    sources: [],
  },
  {
    slug: "pattern-echo",
    name: "Pattern Echo",
    description: "Watch the pads light up, then repeat the growing sequence from memory.",
    genre: "brain",
    players: [1],
    keywords: ["sequence", "memory", "repeat", "sound"],
    rules: [
      "Watch the pads light up in order.",
      "Repeat the order. Each round adds one more step.",
      "One mistake ends the game. Your score is the longest sequence you repeated.",
    ],
    controls: "Tap the pads, or press 1, 2, 3 and 4. Sound can be switched on.",
    sources: [],
  },
  {
    slug: "math-sprint",
    name: "Math Sprint",
    description: "Solve as many sums as you can in sixty seconds.",
    genre: "brain",
    players: [1],
    keywords: ["mental arithmetic", "maths", "times tables", "quick sums"],
    rules: [
      "Type each answer. It moves on by itself when you are right.",
      "Each right answer is one point, and the sums get harder as you go.",
      "Skip costs three seconds. You have sixty seconds.",
    ],
    controls: "Type digits on your keyboard or use the keys on screen. Press S to skip.",
    sources: [],
  },
  {
    slug: "code-breaker",
    name: "Code Breaker",
    description: "Work out the secret four-colour code in ten guesses using the clues.",
    genre: "brain",
    players: [1, 2],
    keywords: ["logic", "bulls and cows", "deduction", "2 player"],
    rules: [
      "The code is four pegs chosen from six colours. Colours can repeat.",
      "After each guess, a solid dot means a peg of the right colour in the right place. A ring means right colour, wrong place. The dots are in no special order.",
      "Crack it within ten guesses. With two players, one sets the code and hands over the device.",
    ],
    controls: "Tap a colour to fill the next peg and tap a peg to clear it. On a keyboard: 1 to 6, Backspace and Enter.",
    sources: [],
  },

  // Reaction
  {
    slug: "reaction-time",
    name: "Reaction Time",
    description: "How fast can you press when the panel changes? The average of five tries.",
    genre: "reaction",
    players: [1],
    keywords: ["reflex test", "speed", "milliseconds"],
    rules: [
      "Start, then wait. The panel changes after a random pause.",
      "Press as soon as it does. Press early and you repeat the try.",
      "After five tries you get your average. Most people score between 200 and 300 milliseconds. Screens and wireless mice add a little.",
    ],
    controls: "Click, tap or press Space.",
    sources: [],
  },
  {
    slug: "whack-a-mole",
    name: "Whack-a-Mole",
    description: "Hit the moles as they pop up for thirty seconds, but leave the bombs alone.",
    genre: "reaction",
    players: [1],
    keywords: ["mole", "speed", "tap", "reflex"],
    rules: [
      "Hit each mole before it ducks for one point.",
      "Hitting a bomb costs three points.",
      "They get quicker. You have thirty seconds.",
    ],
    controls: "Tap the holes, or press the number keys 1 to 9, laid out like a number pad.",
    sources: [],
  },
  {
    slug: "tap-duel",
    name: "Tap Duel",
    description: "Two players, one screen. First to press after the signal takes the point.",
    genre: "reaction",
    players: [2],
    keywords: ["reflex duel", "fastest finger", "2 player"],
    rules: [
      "Each player takes one half of the screen. Wait for the signal.",
      "When it says Go, press first to win the point.",
      "Press too early and the other player gets the point. First to five wins.",
    ],
    controls: "Player 1 taps the top half or presses A. Player 2 taps the bottom half or presses L.",
    sources: [],
  },
];

export function getGame(slug: string): GameInfo | undefined {
  return GAMES.find((game) => game.slug === slug);
}

export function playersLabel({ players }: GameInfo): string {
  if (players.length === 2) return "1 or 2 players";
  return players[0] === 1 ? "1 player" : "2 players";
}
