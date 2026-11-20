"use client";

import React, { useId } from "react";
import {
  OUTCOMES,
  PILLAR_ORDER,
  PILLARS,
  VENN_THEMES,
} from "../data";
import { CardThemeId, OutcomeId, PillarId } from "../types";

interface VennDiagramProps {
  selectedPillars: PillarId[];
  activeOutcomeId: OutcomeId;
  themeId: CardThemeId;
  onTogglePillar: (pillar: PillarId) => void;
  onSelectOutcome: (pillars: PillarId[]) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

const INTERSECTION_IDS: OutcomeId[] = [
  "crappy",
  "diy",
  "not-a-thing",
  "expensive",
  "sloppy",
  "slow",
  "dream-on",
];

function wrapNestedClips(
  pillars: PillarId[],
  idPrefix: string,
  leaf: React.ReactNode
): React.ReactNode {
  return pillars.reduceRight<React.ReactNode>(
    (acc, pillar) => (
      <g clipPath={`url(#${idPrefix}-clip-${pillar})`}>{acc}</g>
    ),
    leaf
  );
}

export function VennDiagram({
  selectedPillars,
  activeOutcomeId,
  themeId,
  onTogglePillar,
  onSelectOutcome,
  svgRef,
}: VennDiagramProps) {
  const uid = useId().replace(/:/g, "");
  const theme = VENN_THEMES[themeId];
  const activeOutcome = OUTCOMES[activeOutcomeId];
  const inactivePillars = PILLAR_ORDER.filter(
    (p) => !selectedPillars.includes(p)
  );

  const handleKeyActivate = (
    e: React.KeyboardEvent,
    callback: () => void
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      callback();
    }
  };

  return (
    <div
      className="relative w-full overflow-hidden rounded-3xl border border-border/70 shadow-lg transition-colors duration-300"
      style={{
        background: `radial-gradient(circle at 25% 20%, ${theme.surfaceBg}, ${theme.canvasBgEnd})`,
      }}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 640 480"
        className="w-full h-auto block select-none"
        role="img"
        aria-label="Interactive 4-circle Venn diagram comparing Free, Fast, Cheap, and Quality project outcomes"
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.canvasBgStart} />
            <stop offset="100%" stopColor={theme.canvasBgEnd} />
          </linearGradient>

          <filter id={`${uid}-glow`} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {PILLAR_ORDER.map((id) => {
            const p = PILLARS[id];
            return (
              <clipPath key={id} id={`${uid}-clip-${id}`}>
                <circle cx={p.center.x} cy={p.center.y} r={p.radius} />
              </clipPath>
            );
          })}

          <mask id={`${uid}-exclude-mask`}>
            <rect x="0" y="0" width="640" height="480" fill="white" />
            {inactivePillars.map((id) => {
              const p = PILLARS[id];
              return (
                <circle
                  key={id}
                  cx={p.center.x}
                  cy={p.center.y}
                  r={p.radius}
                  fill="black"
                />
              );
            })}
          </mask>
        </defs>

        {/* Background */}
        <rect x="0" y="0" width="640" height="480" fill={`url(#${uid}-bg)`} />

        {/* Subtle grid dots for engineering precision */}
        <g opacity={themeId === "editorial-light" ? 0.16 : 0.12}>
          {[80, 160, 240, 320, 400, 480, 560].map((gx) =>
            [80, 160, 240, 320, 400].map((gy) => (
              <circle
                key={`${gx}-${gy}`}
                cx={gx}
                cy={gy}
                r="1.4"
                fill={theme.textMuted}
              />
            ))
          )}
        </g>

        {/* Base circles (clickable) */}
        {/* 1. FREE (solid translucent emerald bottom-left) */}
        <circle
          cx={PILLARS.free.center.x}
          cy={PILLARS.free.center.y}
          r={PILLARS.free.radius}
          fill={theme.freeFill}
          stroke={theme.freeStroke}
          strokeWidth={selectedPillars.includes("free") ? 3.2 : 1.8}
          opacity={
            selectedPillars.length === 0 || selectedPillars.includes("free")
              ? 1
              : 0.45
          }
          className="cursor-pointer transition-all duration-300"
          onClick={() => onTogglePillar("free")}
        />

        {/* 2. FAST (top-center-left solid outline) */}
        <circle
          cx={PILLARS.fast.center.x}
          cy={PILLARS.fast.center.y}
          r={PILLARS.fast.radius}
          fill={
            themeId === "editorial-light"
              ? "rgba(2, 132, 199, 0.08)"
              : "rgba(255, 255, 255, 0.04)"
          }
          stroke={theme.fastStroke}
          strokeWidth={selectedPillars.includes("fast") ? 3.2 : 2}
          opacity={
            selectedPillars.length === 0 || selectedPillars.includes("fast")
              ? 1
              : 0.45
          }
          className="cursor-pointer transition-all duration-300"
          onClick={() => onTogglePillar("fast")}
        />

        {/* 3. CHEAP (top-right lime-yellow outline) */}
        <circle
          cx={PILLARS.cheap.center.x}
          cy={PILLARS.cheap.center.y}
          r={PILLARS.cheap.radius}
          fill={
            themeId === "editorial-light"
              ? "rgba(132, 204, 22, 0.11)"
              : "rgba(190, 242, 100, 0.12)"
          }
          stroke={theme.cheapStroke}
          strokeWidth={selectedPillars.includes("cheap") ? 3.4 : 2.2}
          opacity={
            selectedPillars.length === 0 || selectedPillars.includes("cheap")
              ? 1
              : 0.45
          }
          className="cursor-pointer transition-all duration-300"
          onClick={() => onTogglePillar("cheap")}
        />

        {/* 4. QUALITY (bottom-center-right dashed outline, honoring Untitled.png) */}
        <circle
          cx={PILLARS.quality.center.x}
          cy={PILLARS.quality.center.y}
          r={PILLARS.quality.radius}
          fill={
            themeId === "editorial-light"
              ? "rgba(30, 41, 59, 0.06)"
              : "rgba(15, 23, 42, 0.28)"
          }
          stroke={theme.qualityStroke}
          strokeWidth={selectedPillars.includes("quality") ? 3.2 : 2.2}
          strokeDasharray="7 6"
          opacity={
            selectedPillars.length === 0 || selectedPillars.includes("quality")
              ? 1
              : 0.45
          }
          className="cursor-pointer transition-all duration-300"
          onClick={() => onTogglePillar("quality")}
        />

        {/* Exact mathematical boolean highlight for the currently selected intersection */}
        {selectedPillars.length > 0 &&
          wrapNestedClips(
            selectedPillars,
            uid,
            <rect
              x="0"
              y="0"
              width="640"
              height="480"
              mask={`url(#${uid}-exclude-mask)`}
              fill={activeOutcome.canvasAccent}
              fillOpacity={themeId === "editorial-light" ? 0.3 : 0.28}
              className="pointer-events-none transition-all duration-300"
            />
          )}

        {/* Outer Circle Labels (Interactive toggles) */}
        {(
          [
            { id: "free", x: 96, y: 344, anchor: "middle" },
            { id: "fast", x: 226, y: 92, anchor: "middle" },
            { id: "cheap", x: 496, y: 122, anchor: "middle" },
            { id: "quality", x: 374, y: 392, anchor: "middle" },
          ] as const
        ).map((lbl) => {
          const isSelected = selectedPillars.includes(lbl.id);
          const pillar = PILLARS[lbl.id];
          return (
            <g
              key={lbl.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`Toggle ${pillar.label} constraint`}
              className="cursor-pointer outline-none group"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePillar(lbl.id);
              }}
              onKeyDown={(e) =>
                handleKeyActivate(e, () => onTogglePillar(lbl.id))
              }
            >
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor={lbl.anchor}
                fill={
                  isSelected
                    ? lbl.id === "cheap"
                      ? theme.cheapStroke
                      : theme.textPrimary
                    : theme.textMuted
                }
                fontSize="26"
                fontWeight="800"
                fontFamily="system-ui, -apple-system, sans-serif"
                letterSpacing="-0.02em"
                style={{
                  transition: "all 200ms ease",
                  opacity: isSelected || selectedPillars.length === 0 ? 1 : 0.65,
                }}
              >
                {pillar.label}
              </text>
              {isSelected && (
                <circle
                  cx={lbl.x}
                  cy={lbl.y + 12}
                  r="3.5"
                  fill={pillar.accentHex}
                />
              )}
            </g>
          );
        })}

        {/* The 7 Intersection Labels (Clickable directly!) */}
        {INTERSECTION_IDS.map((outcomeId) => {
          const item = OUTCOMES[outcomeId];
          const isActive = activeOutcomeId === outcomeId;
          const isDreamOn = outcomeId === "dream-on";
          const { x, y, multiline } = item.labelPos;

          return (
            <g
              key={outcomeId}
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              aria-label={`Inspect ${item.badge}: ${item.pillars.join(" + ")}`}
              className="cursor-pointer outline-none"
              onClick={(e) => {
                e.stopPropagation();
                onSelectOutcome(item.pillars);
              }}
              onKeyDown={(e) =>
                handleKeyActivate(e, () => onSelectOutcome(item.pillars))
              }
              filter={isActive ? `url(#${uid}-glow)` : undefined}
            >
              {/* Signature highlight box on DREAM ON or currently active intersection */}
              {(isDreamOn || isActive) && (
                <rect
                  x={x - (multiline ? 30 : item.badge.length > 7 ? 35 : 38)}
                  y={y - (multiline ? 16 : 12)}
                  width={multiline ? 60 : item.badge.length > 7 ? 70 : 76}
                  height={multiline ? 32 : 24}
                  rx="6"
                  fill={
                    isActive
                      ? item.canvasAccent
                      : isDreamOn
                        ? theme.badgeBg
                        : "transparent"
                  }
                  fillOpacity={isActive ? 0.96 : 0.85}
                  stroke={
                    isActive
                      ? theme.textPrimary
                      : isDreamOn
                        ? theme.cheapStroke
                        : "none"
                  }
                  strokeOpacity={isActive ? 0.45 : 0.35}
                  strokeWidth={isActive ? 1.5 : 1}
                />
              )}

              {multiline ? (
                <text
                  x={x}
                  y={y - 3}
                  textAnchor="middle"
                  fill={
                    isActive
                      ? item.canvasTextOnAccent
                      : isDreamOn
                        ? theme.badgeText
                        : theme.textPrimary
                  }
                  fontSize={outcomeId === "not-a-thing" ? "9.2" : "10.2"}
                  fontWeight="800"
                  letterSpacing="0.05em"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  <tspan x={x} dy="0">
                    {multiline[0]}
                  </tspan>
                  <tspan x={x} dy="11">
                    {multiline[1]}
                  </tspan>
                </text>
              ) : (
                <text
                  x={x}
                  y={y + 3}
                  textAnchor="middle"
                  fill={
                    isActive
                      ? item.canvasTextOnAccent
                      : theme.textPrimary
                  }
                  fillOpacity={isActive ? 1 : 0.88}
                  fontSize={item.badge.length > 7 ? "8.5" : "10.2"}
                  fontWeight="800"
                  letterSpacing="0.04em"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {item.badge}
                </text>
              )}
            </g>
          );
        })}

        {/* Subtle Brand Footer inside SVG */}
        <text
          x="22"
          y="460"
          fill={theme.textMuted}
          fillOpacity="0.65"
          fontSize="10"
          fontWeight="600"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          CLINIKKIT.WEB.APP • PROJECT REALITY MATRIX
        </text>
        <text
          x="618"
          y="460"
          textAnchor="end"
          fill={theme.textMuted}
          fillOpacity="0.65"
          fontSize="10"
          fontWeight="600"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          CLICK ANY CIRCLE OR ZONE
        </text>
      </svg>
    </div>
  );
}

