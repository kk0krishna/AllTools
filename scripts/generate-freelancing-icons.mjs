import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const targetDir = path.join(process.cwd(), 'public', 'tools-icons', 'project-reality-matrix');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B1D16"/>
      <stop offset="60%" stop-color="#091512"/>
      <stop offset="100%" stop-color="#060D0A"/>
    </linearGradient>
    <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="16" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>

  <!-- Squircle Base -->
  <rect x="16" y="16" width="480" height="480" rx="108" fill="url(#bgGrad)" stroke="#BEF264" stroke-opacity="0.35" stroke-width="4"/>

  <!-- Subtle Glow -->
  <circle cx="275" cy="240" r="145" fill="#10B981" opacity="0.16" filter="url(#glow)"/>

  <!-- 4 Overlapping Venn Circles -->
  <!-- Free (Bottom-Left) -->
  <circle cx="152" cy="312" r="98" fill="#10B981" fill-opacity="0.32" stroke="#6EE7B7" stroke-width="6"/>
  <!-- Fast (Top-Center-Left) -->
  <circle cx="222" cy="196" r="102" fill="#FFFFFF" fill-opacity="0.06" stroke="#F8FAFC" stroke-width="6"/>
  <!-- Cheap (Top-Right) -->
  <circle cx="356" cy="202" r="102" fill="#BEF264" fill-opacity="0.14" stroke="#BEF264" stroke-width="7"/>
  <!-- Quality (Bottom-Right Dashed) -->
  <circle cx="286" cy="316" r="104" fill="#0F172A" fill-opacity="0.25" stroke="#F8FAFC" stroke-width="6" stroke-dasharray="14 10"/>

  <!-- Signature DREAM ON Highlight Pill -->
  <g transform="translate(288, 232)" filter="url(#glow)">
    <rect x="-46" y="-22" width="92" height="44" rx="10" fill="#D9F99D"/>
    <text x="0" y="-2" font-family="ui-monospace, Menlo, monospace" font-size="14" font-weight="900" fill="#14532D" text-anchor="middle">DREAM</text>
    <text x="0" y="14" font-family="ui-monospace, Menlo, monospace" font-size="14" font-weight="900" fill="#14532D" text-anchor="middle">ON</text>
  </g>
</svg>
`;

async function run() {
  const buf = Buffer.from(svg);
  await sharp(buf).resize(192, 192).png().toFile(path.join(targetDir, 'icon-192x192.png'));
  await sharp(buf).resize(512, 512).png().toFile(path.join(targetDir, 'icon-512x512.png'));
  console.log('Successfully generated project-reality-matrix PNG icons!');
}

run().catch(console.error);

