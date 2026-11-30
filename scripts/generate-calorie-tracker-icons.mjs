import fs from "fs";
import path from "path";
import sharp from "sharp";

const targetDir = path.join(process.cwd(), "public", "tools-icons", "calorie-protein-tracker");
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#111614"/>
      <stop offset="100%" stop-color="#0B0E0D"/>
    </linearGradient>
    <linearGradient id="ringEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4FB39D"/>
      <stop offset="100%" stop-color="#2F7D6D"/>
    </linearGradient>
  </defs>

  <!-- Squircle Base -->
  <rect x="16" y="16" width="480" height="480" rx="108" fill="url(#bgGrad)" stroke="#232A27" stroke-width="6"/>

  <!-- Subtle ECG / Chart Grid -->
  <g stroke="#FF4A54" stroke-opacity="0.1" stroke-width="2">
    <line x1="96" y1="128" x2="416" y2="128"/>
    <line x1="96" y1="256" x2="416" y2="256"/>
    <line x1="96" y1="384" x2="416" y2="384"/>
    <line x1="160" y1="96" x2="160" y2="416"/>
    <line x1="256" y1="96" x2="256" y2="416"/>
    <line x1="352" y1="96" x2="352" y2="416"/>
  </g>

  <!-- Outer Calorie Ring Track -->
  <circle cx="256" cy="240" r="136" fill="none" stroke="#1E2522" stroke-width="22"/>
  <!-- Active Calorie Arc (Signal Red) -->
  <circle cx="256" cy="240" r="136" fill="none" stroke="#FF4A54" stroke-width="22" stroke-linecap="round"
    stroke-dasharray="620 240" transform="rotate(-90 256 240)"/>

  <!-- Inner Protein Ring Track -->
  <circle cx="256" cy="240" r="96" fill="none" stroke="#1E2522" stroke-width="18"/>
  <!-- Active Protein Arc (Emerald) -->
  <circle cx="256" cy="240" r="96" fill="none" stroke="url(#ringEmerald)" stroke-width="18" stroke-linecap="round"
    stroke-dasharray="470 140" transform="rotate(-90 256 240)"/>

  <!-- Center Readout -->
  <text x="256" y="232" font-family="ui-monospace, Menlo, monospace" font-size="38" font-weight="800" fill="#E5E9E6" text-anchor="middle">TDEE</text>
  <text x="256" y="268" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="600" fill="#9AA39E" text-anchor="middle">KCAL · PRO</text>

  <!-- Bottom Baseline Trace -->
  <path d="M 110 422 L 195 422 L 210 402 L 228 438 L 246 392 L 266 432 L 282 422 L 402 422"
    fill="none" stroke="#FF4A54" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;

async function run() {
  const buf = Buffer.from(svg);
  await sharp(buf).resize(192, 192).png().toFile(path.join(targetDir, "icon-192x192.png"));
  await sharp(buf).resize(512, 512).png().toFile(path.join(targetDir, "icon-512x512.png"));
  console.log("Generated calorie-protein-tracker icons!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
