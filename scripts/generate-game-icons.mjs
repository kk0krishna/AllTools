// Draws the app icons and manifests for every game from its picture. Run: node scripts/generate-game-icons.mjs
// (Node 23.6+ strips TypeScript types natively.)
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ART } from "../src/tools/games/art.ts";
import { GAMES } from "../src/tools/games/metadata.ts";

const PAPER = "#f3f4f1";
// The light theme's values from src/app/globals.css: an icon has no page to read them from.
const COLOURS = { foreground: "#111614", "chart-1": "#d21f2b", "chart-3": "#2f7d6d", "chart-4": "#c27c0e", "chart-5": "#5a63b8", input: "#cfd3cc", card: "#ffffff" };
const SIZES = [192, 512];

for (const game of GAMES) {
  const art = ART[game.slug];
  if (!art) throw new Error(`No picture for ${game.slug}`);
  const picture = art.replace(/var\(--([\w-]+)\)/g, (_, name) => COLOURS[name]);
  // The picture fills the middle 70%, inside the part that a round or square mask always keeps.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${PAPER}"/><g transform="translate(15 15) scale(1.09375)">${picture}</g></svg>`;
  const dir = path.join(process.cwd(), "public", "tools-icons", game.slug);
  fs.mkdirSync(dir, { recursive: true });
  for (const size of SIZES) {
    await sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png({ palette: true, compressionLevel: 9 }).toFile(path.join(dir, `icon-${size}x${size}.png`));
  }

  const url = `/tools/games/${game.slug}/`;
  const manifest = {
    name: game.name,
    short_name: game.name,
    description: game.description,
    start_url: url,
    scope: url,
    id: url,
    display: "standalone",
    orientation: "any",
    background_color: PAPER,
    theme_color: PAPER,
    icons: SIZES.flatMap((size) => ["any", "maskable"].map((purpose) => ({ src: `/tools-icons/${game.slug}/icon-${size}x${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose }))),
  };
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
}
console.log(`Icons and manifests written for ${GAMES.length} games`);
