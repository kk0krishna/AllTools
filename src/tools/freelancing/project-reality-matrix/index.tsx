"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Check,
  Clock,
  Code2,
  Copy,
  Layers,
  MessageSquareQuote,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  OUTCOMES,
  PILLAR_ORDER,
  PILLARS,
  PRESETS,
  SITE_CANONICAL_PATH,
  decodeMatrixShareQuery,
  encodeMatrixShareQuery,
  resolveOutcomeId,
  togglePillarWithExclusivity,
} from "./data";
import { PillarId, ShareConfig } from "./types";
import { VennDiagram } from "./components/VennDiagram";
import { ShareStudioPanel } from "./components/ShareStudioPanel";
import { QuoteCalculator } from "./components/QuoteCalculator";

const DEFAULT_PILLARS: PillarId[] = ["fast", "cheap", "quality"];

const DEFAULT_SHARE_CONFIG: ShareConfig = {
  title: "Free · Fast · Cheap · Quality",
  note: "Crafted by Krishna KK • clinikkit.web.app",
  theme: "emerald-studio",
  aspect: "16:9",
};

const SHOWCASE_TOOLS = [
  {
    name: "OmniDrop P2P",
    desc: "Direct WebRTC file & clipboard bridge across devices with zero cloud servers.",
    href: "/tools/everyday/send-to-pc",
  },
  {
    name: "WHO MEC Wheel",
    desc: "Interactive 5th Edition clinical contraceptive eligibility wheel with PDF guide.",
    href: "/tools/obstetrics/who-mec-wheel",
  },
  {
    name: "Feelings Wheel",
    desc: "Multi-layer D3 emotion compass with URL-shareable mood snapshots.",
    href: "/tools/psychology/emotion-compass",
  },
  {
    name: "Voice & Spectrum Studio",
    desc: "Browser-local FFT spectrogram verifier & natural speech audio exporter.",
    href: "/tools/audio/audio-spectrum-analyzer",
  },
];

export function ProjectRealityMatrixTool() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.toString();

  const [selectedPillars, setSelectedPillars] = useState<PillarId[]>(() => {
    const decoded = decodeMatrixShareQuery(initialQuery);
    return decoded.pillars ?? DEFAULT_PILLARS;
  });
  const [shareConfig, setShareConfig] = useState<ShareConfig>(() => {
    const decoded = decodeMatrixShareQuery(initialQuery);
    return {
      title: decoded.title ?? DEFAULT_SHARE_CONFIG.title,
      note: decoded.note ?? DEFAULT_SHARE_CONFIG.note,
      theme: decoded.theme ?? DEFAULT_SHARE_CONFIG.theme,
      aspect: decoded.aspect ?? DEFAULT_SHARE_CONFIG.aspect,
    };
  });
  const [budgetNotice, setBudgetNotice] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const matrixRef = useRef<HTMLDivElement | null>(null);

  // Keep URL query synchronized quietly as user explores
  useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = encodeMatrixShareQuery({
      pillars: selectedPillars,
      title: shareConfig.title,
      note: shareConfig.note,
      theme: shareConfig.theme,
      aspect: shareConfig.aspect,
    });
    const nextUrl = `${SITE_CANONICAL_PATH}/${qs}`;
    window.history.replaceState(null, "", nextUrl);
  }, [selectedPillars, shareConfig]);

  const activeOutcomeId = useMemo(
    () => resolveOutcomeId(selectedPillars),
    [selectedPillars]
  );
  const activeOutcome = OUTCOMES[activeOutcomeId];

  const handleTogglePillar = (pillar: PillarId) => {
    const { next, switchedBudgetNote } = togglePillarWithExclusivity(
      selectedPillars,
      pillar
    );
    setSelectedPillars(next);
    setBudgetNotice(switchedBudgetNote);
  };

  const handleSelectPreset = (pillars: PillarId[]) => {
    setSelectedPillars(pillars);
    setBudgetNotice(null);
  };

  const handleReset = () => {
    setSelectedPillars(DEFAULT_PILLARS);
    setShareConfig(DEFAULT_SHARE_CONFIG);
    setBudgetNotice(null);
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(activeOutcome.clientScript);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2200);
    } catch {
      // clipboard blocked (insecure context / permissions): the script stays visible to copy by hand
    }
  };

  const showOnMatrix = (pillars: PillarId[]) => {
    handleSelectPreset(pillars);
    matrixRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const updateShareConfig = (patch: Partial<ShareConfig>) => {
    setShareConfig((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <header className="text-center space-y-3 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider">
          <Briefcase className="w-3.5 h-3.5" />
          <span>Freelancing &amp; Product Scope Explorer</span>
        </div>

        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold font-heading tracking-tight text-foreground leading-[1.12]">
          Project Reality Matrix:{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 via-lime-500 to-sky-500">
            Free · Fast · Cheap · Quality
          </span>
        </h1>

        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          Click any circle or intersection on the 4-set Venn diagram to decode why
          certain client requests fail, copy diplomatic scope scripts, and export
          shareable PNG cards or links directly from Clinikkit.
        </p>
      </header>

      {/* Quick Scenario Presets */}
      <div className="flex flex-wrap items-center justify-center gap-2 no-print">
        <span className="text-xs font-semibold text-muted-foreground mr-1">
          Scenarios:
        </span>
        {PRESETS.map((preset) => {
          const isMatch =
            preset.pillars.length === selectedPillars.length &&
            preset.pillars.every((p) => selectedPillars.includes(p));
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.pillars)}
              title={preset.hint}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                isMatch
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card/70 hover:bg-card border-border/70 text-foreground hover:border-primary/40"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          title="Reset to default Dream On state"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Main 2-Column Interactive Workspace */}
      <div ref={matrixRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start scroll-mt-24">
        {/* Left: Pillar Toggles + Interactive SVG Venn Diagram */}
        <div className="lg:col-span-7 space-y-4">
          {/* 4 Constraint Toggle Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 no-print">
            {PILLAR_ORDER.map((id) => {
              const p = PILLARS[id];
              const isSelected = selectedPillars.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTogglePillar(id)}
                  aria-pressed={isSelected}
                  className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between gap-1 ${
                    isSelected
                      ? "bg-card border-primary shadow-sm ring-2 ring-primary/20"
                      : "bg-card/50 border-border/70 hover:border-primary/40 hover:bg-card/80 opacity-85"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold font-heading text-sm text-foreground flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: p.accentHex }}
                      />
                      {p.label}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                        isSelected
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {isSelected ? "ON" : "OFF"}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground leading-snug">
                    {p.shortDesc}
                  </span>
                </button>
              );
            })}
          </div>

          {budgetNotice && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-medium text-amber-700 dark:text-amber-300">
              {budgetNotice}
            </div>
          )}

          {/* Interactive SVG Venn Diagram */}
          <VennDiagram
            selectedPillars={selectedPillars}
            activeOutcomeId={activeOutcomeId}
            themeId={shareConfig.theme}
            onTogglePillar={handleTogglePillar}
            onSelectOutcome={handleSelectPreset}
            svgRef={svgRef}
          />
        </div>

        {/* Right: Dynamic Outcome Reality Inspector */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="rounded-3xl border-border/70 bg-card/80 backdrop-blur-xl shadow-md overflow-hidden">
            <CardContent className="p-5 sm:p-6 space-y-5">
              {/* Verdict Header */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge
                    variant="outline"
                    className={`px-3 py-1 text-xs font-mono font-extrabold tracking-wider ${activeOutcome.accentBg} ${activeOutcome.accentText} ${activeOutcome.accentBorder}`}
                  >
                    {activeOutcome.badge}
                  </Badge>
                  <span className="text-xs font-semibold text-muted-foreground">
                    {activeOutcome.pillars.length > 0
                      ? activeOutcome.pillars
                          .map((p) => PILLARS[p].label)
                          .join(" + ")
                      : "No pillars selected"}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-extrabold font-heading text-foreground tracking-tight">
                  {activeOutcome.title}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-primary/90">
                  {activeOutcome.tagline}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {activeOutcome.summary}
                </p>
              </div>

              {/* Trade-off Meters */}
              <div className="space-y-2.5 pt-2 border-t border-border/50">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Scope Physics Snapshot
                </div>
                {[
                  {
                    label: "Delivery Speed",
                    value: activeOutcome.metrics.speed,
                    barClass: "bg-sky-500",
                  },
                  {
                    label: "Craft & Longevity",
                    value: activeOutcome.metrics.quality,
                    barClass: "bg-emerald-500",
                  },
                  {
                    label: "Client Budget Needed",
                    value: activeOutcome.metrics.budgetRequired,
                    barClass: "bg-lime-500",
                  },
                  {
                    label: "Technical Debt & Friction Risk",
                    value: activeOutcome.metrics.riskAndDebt,
                    barClass: "bg-rose-500",
                  },
                ].map((meter) => (
                  <div key={meter.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground">
                        {meter.label}
                      </span>
                      <span className="font-mono font-bold text-foreground">
                        {meter.value}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${meter.barClass}`}
                        style={{ width: `${meter.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Real-world breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-border/50">
                <div className="p-3 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                    <Clock className="w-3.5 h-3.5 text-sky-500" />
                    Timeline
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {activeOutcome.breakdown.timeline}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                    <Code2 className="w-3.5 h-3.5 text-emerald-500" />
                    Craft &amp; Code
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {activeOutcome.breakdown.craftAndCode}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                    QA &amp; Reliability
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {activeOutcome.breakdown.qaAndReliability}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                    Hidden Trade-off
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {activeOutcome.breakdown.hiddenTradeoff}
                  </p>
                </div>
              </div>

              {/* Ready-to-send Freelancer Client Script */}
              <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                    <MessageSquareQuote className="w-4 h-4" />
                    Diplomatic Client Reply Script
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleCopyScript}
                    className="h-7 px-2.5 rounded-lg text-[11px] font-bold gap-1 no-print"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy Reply
                      </>
                    )}
                  </Button>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed italic">
                  &ldquo;{activeOutcome.clientScript}&rdquo;
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Practical pricing: turns a real request into numbers and offers */}
      <QuoteCalculator onShowOnMatrix={showOnMatrix} />

      {/* Shareable Card & Custom Link Studio */}
      <ShareStudioPanel
        selectedPillars={selectedPillars}
        activeOutcomeId={activeOutcomeId}
        shareConfig={shareConfig}
        onChangeShareConfig={updateShareConfig}
        svgRef={svgRef}
      />

      {/* Clinikkit Proof of Craft Showcase */}
      <section className="rounded-3xl border border-border/70 bg-gradient-to-br from-primary/5 via-card/60 to-emerald-500/5 p-5 sm:p-7 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Wrench className="w-3.5 h-3.5" />
              From the &ldquo;DIY = Free + Quality&rdquo; Quadrant
            </div>
            <h2 className="text-lg sm:text-xl font-bold font-heading text-foreground">
              How Clinikkit Delivers Free, Fast &amp; Quality Tools Without Ads
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-3xl">
              Public utilities only feel &ldquo;Free + Fast + Quality&rdquo; when
              the builder invests real DIY engineering upfront—using static exports
              and 100% client-side browser processing so zero server fees are passed
              to you. Explore live examples built by Krishna KK:
            </p>
          </div>
          <Link
            href="/about"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline shrink-0"
          >
            <Layers className="w-3.5 h-3.5" />
            About Clinikkit Craft
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SHOWCASE_TOOLS.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="group p-4 rounded-2xl bg-card/70 hover:bg-card border border-border/70 hover:border-primary/50 transition-all flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                    {tool.name}
                  </span>
                  <Sparkles className="w-3.5 h-3.5 text-primary/70 shrink-0" />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {tool.desc}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-primary pt-1">
                Open Tool <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
