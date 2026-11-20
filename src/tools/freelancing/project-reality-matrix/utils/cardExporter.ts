import {
  OUTCOMES,
  PILLAR_ORDER,
  PILLARS,
  VENN_THEMES,
} from "../data";
import {
  CardAspectRatio,
  CardThemeId,
  OutcomeId,
  PillarId,
} from "../types";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (
    trimmed.length > 3 &&
    ctx.measureText(`${trimmed}...`).width > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const normalized = text.trim().replace(/\s+/g, " ");
  if (!normalized || maxLines <= 0) return [];
  if (maxLines === 1) {
    return [truncateToWidth(ctx, normalized, maxWidth)];
  }
  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (lines.length >= maxLines - 1) {
      const rest = [current, ...words.slice(i)].join(" ");
      lines.push(truncateToWidth(ctx, rest, maxWidth));
      return lines;
    } else {
      lines.push(truncateToWidth(ctx, current, maxWidth));
      current = words[i];
    }
  }
  lines.push(truncateToWidth(ctx, current, maxWidth));
  return lines;
}

function drawVennIntoBox(
  targetCtx: CanvasRenderingContext2D,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  selectedPillars: PillarId[],
  activeOutcomeId: OutcomeId,
  themeId: CardThemeId
) {
  const theme = VENN_THEMES[themeId];
  const activeOutcome = OUTCOMES[activeOutcomeId];
  const scale = Math.min(boxW / 640, boxH / 480);
  const drawW = 640 * scale;
  const drawH = 480 * scale;
  const offsetX = boxX + (boxW - drawW) / 2;
  const offsetY = boxY + (boxH - drawH) / 2;

  targetCtx.save();
  targetCtx.translate(offsetX, offsetY);
  targetCtx.scale(scale, scale);

  // Subtle backdrop plate for diagram
  drawRoundedRect(targetCtx, 0, 0, 640, 480, 28);
  targetCtx.fillStyle = theme.surfaceBg;
  targetCtx.fill();
  targetCtx.strokeStyle =
    themeId === "editorial-light"
      ? "rgba(15, 23, 42, 0.12)"
      : "rgba(255, 255, 255, 0.12)";
  targetCtx.lineWidth = 2;
  targetCtx.stroke();

  // Draw 4 base circles
  // 1. Free
  targetCtx.save();
  targetCtx.globalAlpha =
    selectedPillars.length === 0 || selectedPillars.includes("free") ? 1 : 0.45;
  targetCtx.beginPath();
  targetCtx.arc(
    PILLARS.free.center.x,
    PILLARS.free.center.y,
    PILLARS.free.radius,
    0,
    Math.PI * 2
  );
  targetCtx.fillStyle = theme.freeFill;
  targetCtx.fill();
  targetCtx.strokeStyle = theme.freeStroke;
  targetCtx.lineWidth = selectedPillars.includes("free") ? 3.5 : 2;
  targetCtx.stroke();
  targetCtx.restore();

  // 2. Fast
  targetCtx.save();
  targetCtx.globalAlpha =
    selectedPillars.length === 0 || selectedPillars.includes("fast") ? 1 : 0.45;
  targetCtx.beginPath();
  targetCtx.arc(
    PILLARS.fast.center.x,
    PILLARS.fast.center.y,
    PILLARS.fast.radius,
    0,
    Math.PI * 2
  );
  targetCtx.fillStyle =
    themeId === "editorial-light"
      ? "rgba(2, 132, 199, 0.08)"
      : "rgba(255, 255, 255, 0.04)";
  targetCtx.fill();
  targetCtx.strokeStyle = theme.fastStroke;
  targetCtx.lineWidth = selectedPillars.includes("fast") ? 3.5 : 2.2;
  targetCtx.stroke();
  targetCtx.restore();

  // 3. Cheap
  targetCtx.save();
  targetCtx.globalAlpha =
    selectedPillars.length === 0 || selectedPillars.includes("cheap")
      ? 1
      : 0.45;
  targetCtx.beginPath();
  targetCtx.arc(
    PILLARS.cheap.center.x,
    PILLARS.cheap.center.y,
    PILLARS.cheap.radius,
    0,
    Math.PI * 2
  );
  targetCtx.fillStyle =
    themeId === "editorial-light"
      ? "rgba(132, 204, 22, 0.11)"
      : "rgba(190, 242, 100, 0.12)";
  targetCtx.fill();
  targetCtx.strokeStyle = theme.cheapStroke;
  targetCtx.lineWidth = selectedPillars.includes("cheap") ? 3.5 : 2.4;
  targetCtx.stroke();
  targetCtx.restore();

  // 4. Quality (dashed)
  targetCtx.save();
  targetCtx.globalAlpha =
    selectedPillars.length === 0 || selectedPillars.includes("quality")
      ? 1
      : 0.45;
  targetCtx.beginPath();
  targetCtx.arc(
    PILLARS.quality.center.x,
    PILLARS.quality.center.y,
    PILLARS.quality.radius,
    0,
    Math.PI * 2
  );
  targetCtx.fillStyle =
    themeId === "editorial-light"
      ? "rgba(30, 41, 59, 0.06)"
      : "rgba(15, 23, 42, 0.28)";
  targetCtx.fill();
  targetCtx.setLineDash([8, 6]);
  targetCtx.strokeStyle = theme.qualityStroke;
  targetCtx.lineWidth = selectedPillars.includes("quality") ? 3.5 : 2.4;
  targetCtx.stroke();
  targetCtx.restore();

  // Exact boolean intersection highlight via scratch canvas
  if (selectedPillars.length > 0 && typeof document !== "undefined") {
    const scratch = document.createElement("canvas");
    scratch.width = 640;
    scratch.height = 480;
    const sctx = scratch.getContext("2d");
    if (sctx) {
      const first = PILLARS[selectedPillars[0]];
      sctx.fillStyle = activeOutcome.canvasAccent;
      sctx.globalAlpha = 0.34;
      sctx.beginPath();
      sctx.arc(first.center.x, first.center.y, first.radius, 0, Math.PI * 2);
      sctx.fill();

      sctx.globalAlpha = 1;
      sctx.globalCompositeOperation = "destination-in";
      for (let i = 1; i < selectedPillars.length; i++) {
        const p = PILLARS[selectedPillars[i]];
        sctx.beginPath();
        sctx.arc(p.center.x, p.center.y, p.radius, 0, Math.PI * 2);
        sctx.fill();
      }

      sctx.globalCompositeOperation = "destination-out";
      for (const pid of PILLAR_ORDER) {
        if (!selectedPillars.includes(pid)) {
          const p = PILLARS[pid];
          sctx.beginPath();
          sctx.arc(p.center.x, p.center.y, p.radius, 0, Math.PI * 2);
          sctx.fill();
        }
      }

      targetCtx.drawImage(scratch, 0, 0);
    }
  }

  // Circle Titles
  const outerLabels: { id: PillarId; x: number; y: number }[] = [
    { id: "free", x: 96, y: 344 },
    { id: "fast", x: 226, y: 92 },
    { id: "cheap", x: 496, y: 122 },
    { id: "quality", x: 374, y: 392 },
  ];

  outerLabels.forEach(({ id, x, y }) => {
    const isSelected = selectedPillars.includes(id);
    targetCtx.save();
    targetCtx.font =
      "800 26px Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";
    targetCtx.fillStyle = isSelected
      ? id === "cheap"
        ? theme.cheapStroke
        : theme.textPrimary
      : theme.textMuted;
    targetCtx.globalAlpha =
      isSelected || selectedPillars.length === 0 ? 1 : 0.65;
    targetCtx.fillText(PILLARS[id].label, x, y);
    targetCtx.restore();
  });

  // 7 Intersection Badges
  const intersectionIds: OutcomeId[] = [
    "crappy",
    "diy",
    "not-a-thing",
    "expensive",
    "sloppy",
    "slow",
    "dream-on",
  ];

  intersectionIds.forEach((oid) => {
    const item = OUTCOMES[oid];
    const isActive = oid === activeOutcomeId;
    const isDreamOn = oid === "dream-on";
    const { x, y, multiline } = item.labelPos;

    if (isActive || isDreamOn) {
      const bw = multiline ? 60 : item.badge.length > 7 ? 70 : 76;
      const bh = multiline ? 32 : 24;
      targetCtx.save();
      drawRoundedRect(targetCtx, x - bw / 2, y - bh / 2, bw, bh, 6);
      targetCtx.fillStyle = isActive ? item.canvasAccent : theme.badgeBg;
      targetCtx.globalAlpha = isActive ? 0.96 : 0.85;
      targetCtx.fill();
      targetCtx.restore();
    }

    targetCtx.save();
    const fontSize = multiline
      ? oid === "not-a-thing"
        ? 9.2
        : 10.2
      : item.badge.length > 7
        ? 8.5
        : 10.2;
    targetCtx.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";
    targetCtx.fillStyle = isActive
      ? item.canvasTextOnAccent
      : isDreamOn
        ? theme.badgeText
        : theme.textPrimary;
    targetCtx.globalAlpha = isActive ? 1 : 0.88;

    if (multiline) {
      targetCtx.fillText(multiline[0], x, y - 5.5);
      targetCtx.fillText(multiline[1], x, y + 5.5);
    } else {
      targetCtx.fillText(item.badge, x, y);
    }
    targetCtx.restore();
  });

  targetCtx.restore();
}

export function renderShareCardCanvas(options: {
  selectedPillars: PillarId[];
  activeOutcomeId: OutcomeId;
  title: string;
  note: string;
  themeId: CardThemeId;
  aspect: CardAspectRatio;
}): HTMLCanvasElement {
  const { selectedPillars, activeOutcomeId, title, note, themeId, aspect } =
    options;
  const theme = VENN_THEMES[themeId];
  const outcome = OUTCOMES[activeOutcomeId];

  const width = aspect === "16:9" ? 1200 : 1080;
  const height = aspect === "16:9" ? 675 : 1080;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, theme.canvasBgStart);
  grad.addColorStop(1, theme.canvasBgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Top Header Strip
  const pad = 48;
  ctx.save();
  drawRoundedRect(ctx, pad, 34, 240, 32, 16);
  ctx.fillStyle =
    themeId === "editorial-light"
      ? "rgba(2, 132, 199, 0.12)"
      : "rgba(190, 242, 100, 0.14)";
  ctx.fill();
  ctx.font =
    "700 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = theme.brandAccent;
  ctx.textBaseline = "middle";
  ctx.fillText("PROJECT REALITY MATRIX", pad + 16, 50);
  ctx.restore();

  // Top-right URL badge
  ctx.save();
  ctx.font = "600 14px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("clinikkit.web.app/freelancing", width - pad, 50);
  ctx.restore();

  const cardTitle =
    title.trim() || "Free · Fast · Cheap · Quality";

  if (aspect === "16:9") {
    // Left Column: Venn Diagram (580 x 435)
    drawVennIntoBox(
      ctx,
      pad,
      92,
      590,
      445,
      selectedPillars,
      activeOutcomeId,
      themeId
    );

    // Right Column: Outcome Story & Trade-off Bars
    const rx = pad + 622;
    const rw = width - rx - pad;

    // Outcome Pill
    ctx.save();
    drawRoundedRect(ctx, rx, 98, 178, 36, 10);
    ctx.fillStyle = outcome.canvasAccent;
    ctx.fill();
    ctx.font = "800 15px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = outcome.canvasTextOnAccent;
    ctx.textBaseline = "middle";
    ctx.fillText(outcome.badge, rx + 16, 116);
    ctx.restore();

    // Active pillars formula
    const formulaText =
      outcome.pillars.length > 0
        ? outcome.pillars.map((p) => PILLARS[p].label).join(" + ")
        : "Pick Constraints";
    ctx.save();
    ctx.font = "700 14px Inter, system-ui, sans-serif";
    ctx.fillStyle = theme.brandAccent;
    ctx.textBaseline = "middle";
    ctx.fillText(formulaText.toUpperCase(), rx + 192, 116);
    ctx.restore();

    // Custom Title
    ctx.save();
    ctx.font = "800 30px Inter, system-ui, sans-serif";
    ctx.fillStyle = theme.textPrimary;
    const titleLines = wrapTextLines(ctx, cardTitle, rw, 2);
    let cy = 172;
    titleLines.forEach((line) => {
      ctx.fillText(line, rx, cy);
      cy += 38;
    });
    ctx.restore();

    // Tagline
    ctx.save();
    ctx.font = "500 17px Inter, system-ui, sans-serif";
    ctx.fillStyle = theme.textMuted;
    const subLines = wrapTextLines(ctx, outcome.tagline, rw, 3);
    let sy = cy + 6;
    subLines.forEach((line) => {
      ctx.fillText(line, rx, sy);
      sy += 24;
    });
    ctx.restore();

    // 4 Metric Bars
    const metrics = [
      { label: "Delivery Speed", val: outcome.metrics.speed },
      { label: "Craft & Quality", val: outcome.metrics.quality },
      { label: "Budget Required", val: outcome.metrics.budgetRequired },
      { label: "Tech Debt Risk", val: outcome.metrics.riskAndDebt },
    ];
    let my = Math.max(sy + 18, 326);
    metrics.forEach((m) => {
      ctx.save();
      ctx.font = "600 13px Inter, system-ui, sans-serif";
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(m.label, rx, my);
      ctx.textAlign = "right";
      ctx.fillStyle = theme.textPrimary;
      ctx.fillText(`${m.val}%`, rx + rw, my);

      // Bar track
      drawRoundedRect(ctx, rx, my + 8, rw, 8, 4);
      ctx.fillStyle =
        themeId === "editorial-light"
          ? "rgba(15,23,42,0.1)"
          : "rgba(255,255,255,0.1)";
      ctx.fill();

      // Bar fill
      drawRoundedRect(ctx, rx, my + 8, Math.max(10, (rw * m.val) / 100), 8, 4);
      ctx.fillStyle = outcome.canvasAccent;
      ctx.fill();
      ctx.restore();
      my += 40;
    });

    // Bottom divider + Footer Note
    ctx.save();
    ctx.strokeStyle =
      themeId === "editorial-light"
        ? "rgba(15,23,42,0.12)"
        : "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad, height - 86);
    ctx.lineTo(width - pad, height - 86);
    ctx.stroke();

    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.fillStyle = theme.textPrimary;
    const footerNote =
      note.trim() ||
      "Shared via Clinikkit — Free, client-side tools crafted by Krishna KK";
    const clippedNote =
      wrapTextLines(ctx, footerNote, width - pad * 2 - 200, 1)[0] ?? "";
    ctx.fillText(clippedNote, pad, height - 48);

    ctx.textAlign = "right";
    ctx.font = "700 14px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = theme.brandAccent;
    ctx.fillText("CLINIKKIT.WEB.APP", width - pad, height - 48);
    ctx.restore();
  } else {
    // 1:1 Square Social Card (1080 x 1080)
    // Title at top
    ctx.save();
    ctx.font = "800 36px Inter, system-ui, sans-serif";
    ctx.fillStyle = theme.textPrimary;
    const titleLines = wrapTextLines(ctx, cardTitle, width - pad * 2, 2);
    let ty = 114;
    titleLines.forEach((line) => {
      ctx.fillText(line, pad, ty);
      ty += 44;
    });
    ctx.restore();

    // Large Venn Diagram centered
    const vennY = ty + 10;
    drawVennIntoBox(
      ctx,
      pad,
      vennY,
      width - pad * 2,
      540,
      selectedPillars,
      activeOutcomeId,
      themeId
    );

    // Outcome Summary Card at bottom
    const boxY = vennY + 564;
    ctx.save();
    drawRoundedRect(ctx, pad, boxY, width - pad * 2, height - boxY - 90, 22);
    ctx.fillStyle = theme.surfaceBg;
    ctx.fill();
    ctx.strokeStyle = outcome.canvasAccent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Badge
    drawRoundedRect(ctx, pad + 24, boxY + 22, 168, 34, 9);
    ctx.fillStyle = outcome.canvasAccent;
    ctx.fill();
    ctx.font = "800 14px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = outcome.canvasTextOnAccent;
    ctx.textBaseline = "middle";
    ctx.fillText(outcome.badge, pad + 40, boxY + 39);

    ctx.font = "700 15px Inter, system-ui, sans-serif";
    ctx.fillStyle = theme.brandAccent;
    ctx.fillText(
      outcome.pillars.map((p) => PILLARS[p].label).join(" + ").toUpperCase(),
      pad + 208,
      boxY + 39
    );

    ctx.font = "500 19px Inter, system-ui, sans-serif";
    ctx.fillStyle = theme.textPrimary;
    const lines = wrapTextLines(ctx, outcome.tagline, width - pad * 2 - 48, 3);
    let ly = boxY + 86;
    lines.forEach((l) => {
      ctx.fillText(l, pad + 24, ly);
      ly += 27;
    });
    ctx.restore();

    // Footer
    ctx.save();
    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.fillStyle = theme.textMuted;
    const squareFooterNote =
      note.trim() || "Crafted by Krishna KK • Interactive scope explorer";
    const clippedSquareNote =
      wrapTextLines(ctx, squareFooterNote, width - pad * 2 - 200, 1)[0] ?? "";
    ctx.fillText(clippedSquareNote, pad, height - 42);
    ctx.textAlign = "right";
    ctx.font = "700 15px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = theme.brandAccent;
    ctx.fillText("CLINIKKIT.WEB.APP", width - pad, height - 42);
    ctx.restore();
  }

  return canvas;
}

export function downloadPngFromCanvas(
  canvas: HTMLCanvasElement,
  filename: string
) {
  const url = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

export function downloadSvgElement(
  svgElement: SVGSVGElement,
  filename: string
) {
  const serializer = new XMLSerializer();
  let source = serializer.serializeToString(svgElement);
  if (!source.includes("xmlns=")) {
    source = source.replace(
      "<svg",
      '<svg xmlns="http://www.w3.org/2000/svg"'
    );
  }
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

