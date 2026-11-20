"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Image as ImageIcon,
  Link2,
  Printer,
  Share2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  OUTCOMES,
  SITE_CANONICAL_PATH,
  SITE_CANONICAL_URL,
  encodeMatrixShareQuery,
} from "../data";
import {
  CardAspectRatio,
  CardThemeId,
  OutcomeId,
  PillarId,
  ShareConfig,
} from "../types";
import {
  downloadPngFromCanvas,
  downloadSvgElement,
  renderShareCardCanvas,
} from "../utils/cardExporter";

interface ShareStudioPanelProps {
  selectedPillars: PillarId[];
  activeOutcomeId: OutcomeId;
  shareConfig: ShareConfig;
  onChangeShareConfig: (next: Partial<ShareConfig>) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
}

export function ShareStudioPanel({
  selectedPillars,
  activeOutcomeId,
  shareConfig,
  onChangeShareConfig,
  svgRef,
}: ShareStudioPanelProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const outcome = OUTCOMES[activeOutcomeId];

  // Live preview render whenever state changes
  useEffect(() => {
    const rendered = renderShareCardCanvas({
      selectedPillars,
      activeOutcomeId,
      title: shareConfig.title,
      note: shareConfig.note,
      themeId: shareConfig.theme,
      aspect: shareConfig.aspect,
    });

    const target = previewCanvasRef.current;
    if (!target) return;
    target.width = rendered.width;
    target.height = rendered.height;
    const ctx = target.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, rendered.width, rendered.height);
      ctx.drawImage(rendered, 0, 0);
    }
  }, [
    selectedPillars,
    activeOutcomeId,
    shareConfig.title,
    shareConfig.note,
    shareConfig.theme,
    shareConfig.aspect,
  ]);

  const getShareUrl = (absoluteForSocial: boolean) => {
    const qs = encodeMatrixShareQuery({
      pillars: selectedPillars,
      title: shareConfig.title,
      note: shareConfig.note,
      theme: shareConfig.theme,
      aspect: shareConfig.aspect,
    });
    if (absoluteForSocial || typeof window === "undefined") {
      return `${SITE_CANONICAL_URL}/${qs}`;
    }
    return `${window.location.origin}${SITE_CANONICAL_PATH}/${qs}`;
  };

  const handleDownloadPng = () => {
    const canvas = renderShareCardCanvas({
      selectedPillars,
      activeOutcomeId,
      title: shareConfig.title,
      note: shareConfig.note,
      themeId: shareConfig.theme,
      aspect: shareConfig.aspect,
    });
    downloadPngFromCanvas(
      canvas,
      `clinikkit-reality-matrix-${activeOutcomeId}-${shareConfig.aspect.replace(":", "x")}.png`
    );
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    downloadSvgElement(
      svgRef.current,
      `clinikkit-venn-${activeOutcomeId}.svg`
    );
  };

  const handleCopyLink = async () => {
    const url = getShareUrl(false);
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleCopySocialCaption = async () => {
    const url = getShareUrl(true);
    const fullPost = `${outcome.socialCaption}\n\n${url}\n\n#Freelancing #ProductEngineering #WebDevelopment #Clinikkit`;
    await navigator.clipboard.writeText(fullPost);
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2200);
  };

  const handleNativeShare = async () => {
    const url = getShareUrl(false);
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: shareConfig.title.trim() || outcome.title,
          text: outcome.tagline,
          url,
        });
        return;
      } catch {
        // User cancelled share dialog; fallback to copy
      }
    }
    await handleCopyLink();
  };

  return (
    <section
      aria-label="Shareable Card Studio"
      className="rounded-3xl border border-border/70 bg-card/70 backdrop-blur-xl p-5 sm:p-7 shadow-sm space-y-6 no-print"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            Shareable Card &amp; Client Deck Studio
          </div>
          <h2 className="text-lg sm:text-xl font-bold font-heading text-foreground">
            Export High-Res Social Cards &amp; Custom Links
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Personalize the headline and footer credit, preview live, then download a crisp PNG for LinkedIn, X, WhatsApp, or client proposals—100% rendered in your browser.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-muted/60 border border-border/60 shrink-0 self-start">
          {(["16:9", "1:1"] as CardAspectRatio[]).map((ar) => (
            <button
              key={ar}
              type="button"
              onClick={() => onChangeShareConfig({ aspect: ar })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                shareConfig.aspect === ar
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {ar === "16:9" ? "16:9 Wide (1200×675)" : "1:1 Square (1080×1080)"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Customization Inputs & Action Buttons */}
        <div className="lg:col-span-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="share-card-title" className="text-xs font-semibold">
              Card Headline / Project Scope Title
            </Label>
            <Input
              id="share-card-title"
              value={shareConfig.title}
              onChange={(e) => onChangeShareConfig({ title: e.target.value })}
              placeholder="e.g. Why Quality Engineering Takes Budget or Time"
              maxLength={80}
              className="rounded-xl bg-background/80"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="share-card-note" className="text-xs font-semibold">
              Footer Credit / Client Note
            </Label>
            <Input
              id="share-card-note"
              value={shareConfig.note}
              onChange={(e) => onChangeShareConfig({ note: e.target.value })}
              placeholder="Crafted by Krishna KK • clinikkit.web.app"
              maxLength={100}
              className="rounded-xl bg-background/80"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Visual Card Theme</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "emerald-studio", label: "Studio Emerald" },
                  { id: "clinikkit-midnight", label: "Midnight Cyan" },
                  { id: "editorial-light", label: "Editorial Light" },
                ] as { id: CardThemeId; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeShareConfig({ theme: t.id })}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition-all text-center ${
                    shareConfig.theme === t.id
                      ? "border-primary bg-primary/10 text-primary shadow-xs"
                      : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Export Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            <Button
              type="button"
              onClick={handleDownloadPng}
              className="rounded-xl font-bold gap-2 shadow-sm"
            >
              <Download className="w-4 h-4" />
              Download PNG Card
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={handleCopyLink}
              className="rounded-xl font-bold gap-2"
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4 text-emerald-500" />
                  Link Copied!
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4" />
                  Copy Interactive Link
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleCopySocialCaption}
              className="rounded-xl font-semibold gap-2"
            >
              {copiedCaption ? (
                <>
                  <Check className="w-4 h-4 text-emerald-500" />
                  Caption Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy LinkedIn / X Post
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadSvg}
              className="rounded-xl font-semibold gap-2"
            >
              <FileCode2 className="w-4 h-4" />
              Download SVG Vector
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleNativeShare}
              className="rounded-xl text-xs gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <Share2 className="w-3.5 h-3.5" />
              Device Share Sheet
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => window.print()}
              className="rounded-xl text-xs gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF Sheet
            </Button>
          </div>
        </div>

        {/* Live Rendered PNG Preview */}
        <div className="lg:col-span-7 space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ImageIcon className="w-3.5 h-3.5 text-primary" />
              Live Export Preview ({shareConfig.aspect === "16:9" ? "1200×675 px" : "1080×1080 px"})
            </span>
            <span className="font-mono text-[11px]">Zero server upload</span>
          </div>
          <div className="rounded-2xl border border-border/80 bg-muted/30 p-2 sm:p-3 overflow-hidden flex items-center justify-center">
            <canvas
              ref={previewCanvasRef}
              className={`w-full h-auto rounded-xl shadow-md block ${
                shareConfig.aspect === "1:1" ? "max-w-[420px]" : "max-w-full"
              }`}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

