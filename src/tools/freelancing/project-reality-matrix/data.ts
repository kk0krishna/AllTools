import {
  OutcomeId,
  OutcomeSpec,
  PillarId,
  PillarMeta,
  PresetOption,
  VennThemeSpec,
  CardThemeId,
  CardAspectRatio,
} from "./types";

export const SITE_CANONICAL_PATH = "/tools/freelancing/project-reality-matrix";
export const SITE_CANONICAL_URL = `https://clinikkit.web.app${SITE_CANONICAL_PATH}`;

export const PILLARS: Record<PillarId, PillarMeta> = {
  free: {
    id: "free",
    label: "Free",
    shortDesc: "$0 budget — zero financial outlay",
    center: { x: 158, y: 306 },
    radius: 135,
    accentHex: "#10B981",
  },
  fast: {
    id: "fast",
    label: "Fast",
    shortDesc: "Tight turnaround & immediate delivery",
    center: { x: 262, y: 155 },
    radius: 138,
    accentHex: "#38BDF8",
  },
  cheap: {
    id: "cheap",
    label: "Cheap",
    shortDesc: "Low budget — minimal rate or fixed micro-fee",
    center: { x: 454, y: 162 },
    radius: 138,
    accentHex: "#BEF264",
  },
  quality: {
    id: "quality",
    label: "Quality",
    shortDesc: "Clean architecture, UX craft, testing & longevity",
    center: { x: 355, y: 312 },
    radius: 140,
    accentHex: "#F8FAFC",
  },
};

export const PILLAR_ORDER: PillarId[] = ["free", "fast", "cheap", "quality"];

export const OUTCOMES: Record<OutcomeId, OutcomeSpec> = {
  "dream-on": {
    id: "dream-on",
    badge: "DREAM ON",
    title: "Fast + Cheap + Quality = Dream On",
    pillars: ["fast", "cheap", "quality"],
    tagline: "The classic freelancing mirage: senior craft at rush speed for a bargain rate.",
    summary:
      "Every freelancer sees this brief: an urgent deadline, production-grade polish, and a micro-budget. Something always gives—usually the engineer's sleep, hidden technical debt, or scope silently vanishing after kickoff.",
    verdictTone: "impossible",
    accentBg: "bg-lime-400/15",
    accentText: "text-lime-700 dark:text-lime-300",
    accentBorder: "border-lime-500/40",
    canvasAccent: "#D9F99D",
    canvasTextOnAccent: "#14532D",
    labelPos: { x: 358, y: 204, multiline: ["DREAM", "ON"] },
    metrics: {
      speed: 92,
      quality: 92,
      budgetRequired: 20,
      riskAndDebt: 98,
    },
    breakdown: {
      timeline: "Unrealistic sprint window that forces parallel compromises.",
      craftAndCode: "True senior architecture cannot be compressed into bargain-rate hours.",
      qaAndReliability: "Edge cases, mobile responsiveness, and error handling get dropped first.",
      hiddenTradeoff: "High probability of abandoned milestones, scope disputes, or rebuilding twice.",
    },
    clientScript:
      "I'd love to help you hit high quality here. To keep the codebase reliable without cutting corners, we can either ship a focused Phase-1 MVP fast within your current budget, keep the full scope on a relaxed timeline (Slow), or allocate dedicated sprint budget for immediate full delivery (Expensive). Which lever matters most for launch?",
    socialCaption:
      "You can't order Fast + Cheap + Quality on the same invoice. Explore the 4-Circle Project Reality Matrix (Free · Fast · Cheap · Quality) and share clear scope trade-offs with clients:",
  },
  expensive: {
    id: "expensive",
    badge: "EXPENSIVE",
    title: "Fast + Quality = Expensive",
    pillars: ["fast", "quality"],
    tagline: "Priority bandwidth, senior engineering, and zero shortcuts command real investment.",
    summary:
      "When a project must launch quickly without sacrificing reliability, security, or UX polish, you are buying dedicated senior focus and cleared calendars. It is the cleanest path to launch—and it is priced accordingly.",
    verdictTone: "premium",
    accentBg: "bg-sky-500/15",
    accentText: "text-sky-700 dark:text-sky-300",
    accentBorder: "border-sky-500/35",
    canvasAccent: "#38BDF8",
    canvasTextOnAccent: "#082F49",
    labelPos: { x: 320, y: 262 },
    metrics: {
      speed: 95,
      quality: 96,
      budgetRequired: 94,
      riskAndDebt: 15,
    },
    breakdown: {
      timeline: "Dedicated full-time sprint with immediate feedback loops.",
      craftAndCode: "Clean modular components, typed APIs, accessibility, and documented handoff.",
      qaAndReliability: "Cross-device testing, edge-case coverage, and production monitoring.",
      hiddenTradeoff: "Requires upfront capital—your budget absorbs the speed premium.",
    },
    clientScript:
      "This timeline and quality bar are totally achievable. Because it requires dedicated priority bandwidth and full QA coverage, I've structured a fixed-sprint investment that protects both the launch date and long-term maintainability.",
    socialCaption:
      "Fast + Quality isn't overpriced—it's priority engineering without technical debt. Breakdown via the Project Reality Matrix:",
  },
  slow: {
    id: "slow",
    badge: "SLOW",
    title: "Cheap + Quality = Slow",
    pillars: ["cheap", "quality"],
    tagline: "High craft on a lean budget is possible when you pay with patience instead of rush fees.",
    summary:
      "Great freelancers can often deliver top-tier work at a friendlier rate if the deadline is flexible. The project fits naturally into off-peak slots, phased milestones, or async iteration without rush-hour overhead.",
    verdictTone: "sustainable",
    accentBg: "bg-emerald-500/15",
    accentText: "text-emerald-700 dark:text-emerald-300",
    accentBorder: "border-emerald-500/35",
    canvasAccent: "#34D399",
    canvasTextOnAccent: "#022C22",
    labelPos: { x: 422, y: 248 },
    metrics: {
      speed: 25,
      quality: 90,
      budgetRequired: 35,
      riskAndDebt: 22,
    },
    breakdown: {
      timeline: "Multi-week or phased delivery scheduled around primary retainers.",
      craftAndCode: "Thoughtful design and solid engineering executed steadily without panic.",
      qaAndReliability: "Careful review cycles spread over longer async checkpoints.",
      hiddenTradeoff: "Requires patience; rush revisions or sudden deadline changes break the budget.",
    },
    clientScript:
      "We can definitely hit this quality standard inside your budget if we keep the schedule flexible. I'll slot milestones across a relaxed 4–6 week window with async check-ins so you get flagship craft without rush premiums.",
    socialCaption:
      "Bootstrapping? Cheap + Quality actually works—as long as you trade away urgency for patience. Interactive Project Reality Matrix:",
  },
  sloppy: {
    id: "sloppy",
    badge: "SLOPPY",
    title: "Fast + Cheap = Sloppy",
    pillars: ["fast", "cheap"],
    tagline: "Rush speed on a bargain budget guarantees duct-tape architecture and rework.",
    summary:
      "If a deliverable has to ship tomorrow for minimal cost, there is only time to stitch templates, skip validation, and ignore edge cases. It may look passable in a screenshot, yet fractures as soon as real users arrive.",
    verdictTone: "warning",
    accentBg: "bg-amber-500/15",
    accentText: "text-amber-700 dark:text-amber-300",
    accentBorder: "border-amber-500/35",
    canvasAccent: "#FBBF24",
    canvasTextOnAccent: "#451A03",
    labelPos: { x: 358, y: 134 },
    metrics: {
      speed: 90,
      quality: 22,
      budgetRequired: 25,
      riskAndDebt: 90,
    },
    breakdown: {
      timeline: "Rapid throwaway assembly measured in hours or days.",
      craftAndCode: "Hardcoded shortcuts, fragile dependencies, and zero documentation.",
      qaAndReliability: "Happy-path only; breaks on mobile viewports, slow networks, or bad input.",
      hiddenTradeoff: "You pay twice: once for the rushed build, and again to rewrite it properly.",
    },
    clientScript:
      "If we need something live this week within a tight budget, I recommend labeling it explicitly as a disposable validation prototype—not production software—so we don't accidentally build your business on brittle scaffolding.",
    socialCaption:
      "Nothing gets more expensive than a Fast + Cheap build that has to be rewritten six weeks later. Interactive Project Reality Matrix:",
  },
  crappy: {
    id: "crappy",
    badge: "CRAPPY",
    title: "Free + Fast = Crappy",
    pillars: ["free", "fast"],
    tagline: "Instant and $0 usually means unvetted copy-paste, adware traps, or broken output.",
    summary:
      "When something demands zero money and zero time investment, nobody is accountable for edge cases, security, or user respect. In software, that looks like scraper spam, bloated ad-filled utilities, or hallucinated unreviewed code.",
    verdictTone: "warning",
    accentBg: "bg-rose-500/15",
    accentText: "text-rose-700 dark:text-rose-300",
    accentBorder: "border-rose-500/35",
    canvasAccent: "#FB7185",
    canvasTextOnAccent: "#4C0519",
    labelPos: { x: 196, y: 222 },
    metrics: {
      speed: 88,
      quality: 12,
      budgetRequired: 0,
      riskAndDebt: 95,
    },
    breakdown: {
      timeline: "Instant download or vibe-coded one-shot output.",
      craftAndCode: "Unreviewed boilerplate with hidden bugs and brittle dependencies.",
      qaAndReliability: "Little to no verification; silent calculation errors or privacy leaks.",
      hiddenTradeoff: "Your users or clients pay with frustration, lost trust, or leaked data.",
    },
    clientScript:
      "Free + instant tools and templates rarely survive real customer workflows. Even a brief investment in verification or thoughtful DIY engineering makes the difference between a demo and a dependable product.",
    socialCaption:
      "Free + Fast almost always equals Crappy—unless someone quietly paid the engineering cost behind the scenes. Explore the Reality Matrix:",
  },
  diy: {
    id: "diy",
    badge: "DIY",
    title: "Free + Quality = DIY",
    pillars: ["free", "quality"],
    tagline: "Zero financial cost plus real quality means you are paying with your own craft and hours.",
    summary:
      "You can absolutely build something genuinely great for $0 in vendor fees—if you invest your own nights, curiosity, and engineering discipline. That is the exact soul of open-source software and independent browser tools like Clinikkit.",
    verdictTone: "diy",
    accentBg: "bg-teal-500/15",
    accentText: "text-teal-700 dark:text-teal-300",
    accentBorder: "border-teal-500/35",
    canvasAccent: "#2DD4BF",
    canvasTextOnAccent: "#042F2E",
    labelPos: { x: 254, y: 330 },
    metrics: {
      speed: 32,
      quality: 88,
      budgetRequired: 0,
      riskAndDebt: 28,
    },
    breakdown: {
      timeline: "Measured in your own evenings, weekends, and steady iteration.",
      craftAndCode: "Owned end-to-end; clean architecture with zero external agency markup.",
      qaAndReliability: "Dogfooded directly by the builder until every detail feels right.",
      hiddenTradeoff: "Time is the currency: you trade your calendar instead of your wallet.",
    },
    clientScript:
      "If budget is $0 right now, the smartest path to high quality isn't outsourcing for free—it's DIY using proven open tools, static architecture, and iterative learning until revenue justifies hiring.",
    socialCaption:
      "Want Free + Quality without compromises? That's DIY craft—paying with your own curiosity and hours instead of cash. Interactive Matrix:",
  },
  "not-a-thing": {
    id: "not-a-thing",
    badge: "NOT A THING",
    title: "Free + Fast + Quality = Not a Thing",
    pillars: ["free", "fast", "quality"],
    tagline: "Conservation of engineering energy: someone always pays in cash or uncompensated time.",
    summary:
      "Asking an external builder for $0 cost, overnight delivery, and flagship quality violates basic economics. When a public website feels free, fast, and high-quality to users (like Clinikkit), it is only because the creator already paid the DIY time bill upfront.",
    verdictTone: "impossible",
    accentBg: "bg-red-500/15",
    accentText: "text-red-700 dark:text-red-300",
    accentBorder: "border-red-500/35",
    canvasAccent: "#F87171",
    canvasTextOnAccent: "#450A0A",
    labelPos: { x: 256, y: 262, multiline: ["NOT A", "THING"] },
    metrics: {
      speed: 95,
      quality: 95,
      budgetRequired: 0,
      riskAndDebt: 100,
    },
    breakdown: {
      timeline: "Demands instant execution with zero paid runway.",
      craftAndCode: "Expects bespoke senior craftsmanship at zero compensation.",
      qaAndReliability: "Zero margin for testing, revisions, or long-term support.",
      hiddenTradeoff: "Only exists as a myth in client briefs—or as finished open-source tools already built by someone else.",
    },
    clientScript:
      "Quality work requires dedicated time and testing, which can't happen both instantaneously and at zero cost. Let's pick two constraints we can realistically optimize around—either Quality + Speed (funded sprint) or Quality + Lean Budget (phased timeline).",
    socialCaption:
      "Free + Fast + Quality as a custom service is literally 'Not a Thing'. Even the best free web tools exist because someone invested DIY craft first:",
  },
  "only-free": {
    id: "only-free",
    badge: "ZERO BUDGET",
    title: "Only Free Selected",
    pillars: ["free"],
    tagline: "A $0 constraint by itself needs a second pillar—will you trade Time (DIY) or Quality (Crappy)?",
    summary:
      "Zero budget removes cash from the equation, leaving only two realistic paths: invest your own learning and evenings to build quality (DIY), or accept rushed disposable shortcuts (Crappy).",
    verdictTone: "neutral",
    accentBg: "bg-emerald-500/10",
    accentText: "text-emerald-700 dark:text-emerald-300",
    accentBorder: "border-emerald-500/30",
    canvasAccent: "#10B981",
    canvasTextOnAccent: "#022C22",
    labelPos: { x: 126, y: 338 },
    metrics: { speed: 40, quality: 50, budgetRequired: 0, riskAndDebt: 55 },
    breakdown: {
      timeline: "Undefined until paired with either Fast or Quality.",
      craftAndCode: "Ranges from throwaway scripts to passionate open-source craftsmanship.",
      qaAndReliability: "Entirely dependent on how much personal effort goes into testing.",
      hiddenTradeoff: "Pick Quality next to see DIY, or Fast to see why rushed free work breaks.",
    },
    clientScript:
      "When financial budget is $0, the real currency becomes personal time or open-source tooling. Let's clarify whether speed or polish is the secondary priority.",
    socialCaption:
      "Starting from $0? Toggle Fast or Quality in the interactive Project Reality Matrix to see what happens next:",
  },
  "only-fast": {
    id: "only-fast",
    badge: "RUSH SPRINT",
    title: "Only Fast Selected",
    pillars: ["fast"],
    tagline: "Speed is locked in—now decide whether you fund Quality (Expensive) or slash cost (Sloppy).",
    summary:
      "Demanding fast delivery compresses calendars and raises opportunity cost. Pair Fast with Quality for a funded priority sprint, or with Cheap/Free for fragile shortcuts.",
    verdictTone: "neutral",
    accentBg: "bg-sky-500/10",
    accentText: "text-sky-700 dark:text-sky-300",
    accentBorder: "border-sky-500/30",
    canvasAccent: "#38BDF8",
    canvasTextOnAccent: "#082F49",
    labelPos: { x: 240, y: 104 },
    metrics: { speed: 95, quality: 50, budgetRequired: 65, riskAndDebt: 50 },
    breakdown: {
      timeline: "Compressed delivery schedule.",
      craftAndCode: "Quality scales directly with how much senior bandwidth is funded.",
      qaAndReliability: "Needs automated checks or focused scope to remain stable.",
      hiddenTradeoff: "Add Quality or Cheap/Free to reveal the exact project outcome.",
    },
    clientScript:
      "We can definitely prioritize speed. Let's pair this timeline with a lean focused MVP scope or dedicated sprint budget so quality stays intact.",
    socialCaption:
      "Need it fast? Your next choice decides whether you ship Expensive craft or Sloppy tech debt:",
  },
  "only-cheap": {
    id: "only-cheap",
    badge: "LEAN BUDGET",
    title: "Only Cheap Selected",
    pillars: ["cheap"],
    tagline: "A tight budget works cleanly when paired with Quality + Patience (Slow)—never with Rush.",
    summary:
      "Small budgets aren't automatically doomed. When clients respect a freelancer's calendar and allow a flexible timeline, cheap can still produce clean, reliable deliverables.",
    verdictTone: "neutral",
    accentBg: "bg-lime-500/10",
    accentText: "text-lime-700 dark:text-lime-300",
    accentBorder: "border-lime-500/30",
    canvasAccent: "#A3E635",
    canvasTextOnAccent: "#1A2E05",
    labelPos: { x: 488, y: 126 },
    metrics: { speed: 40, quality: 55, budgetRequired: 25, riskAndDebt: 45 },
    breakdown: {
      timeline: "Must stay flexible if quality matters.",
      craftAndCode: "Works best with modular templates or phased MVPs.",
      qaAndReliability: "Protected only when rush pressure is removed.",
      hiddenTradeoff: "Select Quality to see Slow, or Fast to see Sloppy.",
    },
    clientScript:
      "Working with a lean budget is totally doable if we protect quality by keeping the delivery timeline flexible or scoping down to core features first.",
    socialCaption:
      "Low budget doesn't have to mean low quality—if you drop the rush deadline. Explore the Project Reality Matrix:",
  },
  "only-quality": {
    id: "only-quality",
    badge: "HIGH CRAFT",
    title: "Only Quality Selected",
    pillars: ["quality"],
    tagline: "Every great product begins with Quality—then chooses Cash (Expensive), Patience (Slow), or Sweat Equity (DIY).",
    summary:
      "Anchoring on Quality first is the healthiest way to scope any freelance project. Once you commit to clean architecture and reliable UX, the remaining question is simply whether you fund speed, schedule patience, or build it yourself.",
    verdictTone: "premium",
    accentBg: "bg-indigo-500/15",
    accentText: "text-indigo-700 dark:text-indigo-300",
    accentBorder: "border-indigo-500/35",
    canvasAccent: "#818CF8",
    canvasTextOnAccent: "#1E1B4B",
    labelPos: { x: 368, y: 366 },
    metrics: { speed: 55, quality: 96, budgetRequired: 60, riskAndDebt: 12 },
    breakdown: {
      timeline: "Driven by whether budget buys acceleration or patience.",
      craftAndCode: "Accessible, maintainable, responsive, and resilient under real traffic.",
      qaAndReliability: "Verified edge cases, clean error states, and privacy-respecting design.",
      hiddenTradeoff: "Quality is non-negotiable for flagship products—only speed and cost flex around it.",
    },
    clientScript:
      "Let's keep Quality locked in as our anchor. From there, you choose the pace: dedicated sprint (Fast + Funded) or phased milestones (Lean Budget + Patient Timeline).",
    socialCaption:
      "Start every project brief by locking in Quality—then choose Expensive (Fast), Slow (Cheap), or DIY (Free):",
  },
  none: {
    id: "none",
    badge: "SELECT PILLARS",
    title: "Choose Your Project Constraints",
    pillars: [],
    tagline: "Toggle any combination of Free, Fast, Cheap, and Quality on the diagram.",
    summary:
      "Click directly on the circles, intersection labels, or constraint pills to simulate real-world freelancing and product trade-offs, then export a shareable card for clients or social media.",
    verdictTone: "neutral",
    accentBg: "bg-muted/60",
    accentText: "text-foreground",
    accentBorder: "border-border",
    canvasAccent: "#94A3B8",
    canvasTextOnAccent: "#0F172A",
    labelPos: { x: 320, y: 240 },
    metrics: { speed: 0, quality: 0, budgetRequired: 0, riskAndDebt: 0 },
    breakdown: {
      timeline: "Select at least one pillar above.",
      craftAndCode: "Explore how scope constraints interact.",
      qaAndReliability: "Compare all 7 classic intersection outcomes.",
      hiddenTradeoff: "Export custom scope cards with one click.",
    },
    clientScript:
      "Here's an interactive matrix showing how Speed, Budget, and Quality interact on software and design projects.",
    socialCaption:
      "Free · Fast · Cheap · Quality — interactive Venn diagram & client scope guide on Clinikkit:",
  },
};

export const PRESETS: PresetOption[] = [
  {
    id: "dream-on",
    label: "Client's Dream",
    pillars: ["fast", "cheap", "quality"],
    hint: "Fast + Cheap + Quality",
  },
  {
    id: "expensive",
    label: "Agency Sprint",
    pillars: ["fast", "quality"],
    hint: "Fast + Quality",
  },
  {
    id: "slow",
    label: "Bootstrapped",
    pillars: ["cheap", "quality"],
    hint: "Cheap + Quality",
  },
  {
    id: "sloppy",
    label: "Rush Bargain",
    pillars: ["fast", "cheap"],
    hint: "Fast + Cheap",
  },
  {
    id: "diy",
    label: "Weekend Builder",
    pillars: ["free", "quality"],
    hint: "Free + Quality",
  },
  {
    id: "crappy",
    label: "Zero-Effort Hack",
    pillars: ["free", "fast"],
    hint: "Free + Fast",
  },
  {
    id: "not-a-thing",
    label: "Free Unicorn",
    pillars: ["free", "fast", "quality"],
    hint: "Free + Fast + Quality",
  },
];

export const VENN_THEMES: Record<CardThemeId, VennThemeSpec> = {
  "emerald-studio": {
    id: "emerald-studio",
    name: "Studio Emerald",
    description: "Inspired by the classic forest-green & electric-lime Venn diagram",
    canvasBgStart: "#0B1D16",
    canvasBgEnd: "#07110D",
    surfaceBg: "#11281E",
    textPrimary: "#F8FAFC",
    textMuted: "#94A3B8",
    freeFill: "rgba(16, 85, 55, 0.72)",
    freeStroke: "rgba(110, 231, 183, 0.55)",
    fastStroke: "rgba(241, 245, 249, 0.85)",
    cheapStroke: "#BEF264",
    qualityStroke: "rgba(248, 250, 252, 0.88)",
    highlightFill: "rgba(190, 242, 100, 0.30)",
    highlightStroke: "#BEF264",
    badgeBg: "#D9F99D",
    badgeText: "#14532D",
    brandAccent: "#A3E635",
  },
  "clinikkit-midnight": {
    id: "clinikkit-midnight",
    name: "Clinikkit Midnight",
    description: "Deep slate & cyan accents matching Clinikkit's signature dark mode",
    canvasBgStart: "#090D16",
    canvasBgEnd: "#0F172A",
    surfaceBg: "#131C2E",
    textPrimary: "#F8FAFC",
    textMuted: "#94A3B8",
    freeFill: "rgba(16, 185, 129, 0.25)",
    freeStroke: "rgba(52, 211, 153, 0.75)",
    fastStroke: "rgba(56, 189, 248, 0.90)",
    cheapStroke: "#FACC15",
    qualityStroke: "rgba(226, 232, 240, 0.85)",
    highlightFill: "rgba(56, 189, 248, 0.28)",
    highlightStroke: "#38BDF8",
    badgeBg: "#38BDF8",
    badgeText: "#082F49",
    brandAccent: "#38BDF8",
  },
  "editorial-light": {
    id: "editorial-light",
    name: "Editorial Light",
    description: "Clean print-ready light canvas for client proposals & docs",
    canvasBgStart: "#FAFBFC",
    canvasBgEnd: "#F1F5F9",
    surfaceBg: "#FFFFFF",
    textPrimary: "#0F172A",
    textMuted: "#475569",
    freeFill: "rgba(16, 185, 129, 0.16)",
    freeStroke: "#059669",
    fastStroke: "#0284C7",
    cheapStroke: "#65A30D",
    qualityStroke: "#1E293B",
    highlightFill: "rgba(132, 204, 22, 0.28)",
    highlightStroke: "#4D7C0F",
    badgeBg: "#BEF264",
    badgeText: "#14532D",
    brandAccent: "#0284C7",
  },
};

export function resolveOutcomeId(selected: PillarId[]): OutcomeId {
  const has = (p: PillarId) => selected.includes(p);
  const free = has("free");
  const fast = has("fast");
  const cheap = has("cheap");
  const quality = has("quality");

  if (fast && cheap && quality) return "dream-on";
  if (free && fast && quality) return "not-a-thing";
  if (fast && quality) return "expensive";
  if (cheap && quality) return "slow";
  if (fast && cheap) return "sloppy";
  if (free && fast) return "crappy";
  if (free && quality) return "diy";
  if (free) return "only-free";
  if (fast) return "only-fast";
  if (cheap) return "only-cheap";
  if (quality) return "only-quality";
  return "none";
}

export function togglePillarWithExclusivity(
  current: PillarId[],
  pillar: PillarId
): { next: PillarId[]; switchedBudgetNote: string | null } {
  if (current.includes(pillar)) {
    return {
      next: current.filter((p) => p !== pillar),
      switchedBudgetNote: null,
    };
  }

  let next = [...current, pillar];
  let switchedBudgetNote: string | null = null;

  if (pillar === "free" && current.includes("cheap")) {
    next = next.filter((p) => p !== "cheap");
    switchedBudgetNote =
      "Switched budget tier from Cheap ($) to Free ($0) — both sit on opposite sides of the matrix.";
  } else if (pillar === "cheap" && current.includes("free")) {
    next = next.filter((p) => p !== "free");
    switchedBudgetNote =
      "Switched budget tier from Free ($0) to Cheap ($) — both sit on opposite sides of the matrix.";
  }

  return { next, switchedBudgetNote };
}

export function encodeMatrixShareQuery(params: {
  pillars: PillarId[];
  title: string;
  note: string;
  theme: CardThemeId;
  aspect: CardAspectRatio;
}): string {
  const sp = new URLSearchParams();
  if (params.pillars.length > 0) {
    sp.set("p", params.pillars.join(","));
  }
  if (params.title.trim()) {
    sp.set("t", params.title.trim().slice(0, 80));
  }
  if (params.note.trim()) {
    sp.set("n", params.note.trim().slice(0, 100));
  }
  if (params.theme !== "emerald-studio") {
    sp.set("th", params.theme);
  }
  if (params.aspect !== "16:9") {
    sp.set("ar", params.aspect);
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export function decodeMatrixShareQuery(search: string): Partial<{
  pillars: PillarId[];
  title: string;
  note: string;
  theme: CardThemeId;
  aspect: CardAspectRatio;
}> {
  try {
    const sp = new URLSearchParams(search);
    const result: Partial<{
      pillars: PillarId[];
      title: string;
      note: string;
      theme: CardThemeId;
      aspect: CardAspectRatio;
    }> = {};

    const pRaw = sp.get("p");
    if (pRaw) {
      const valid = pRaw
        .split(",")
        .filter((x): x is PillarId =>
          ["free", "fast", "cheap", "quality"].includes(x)
        );
      // Enforce free/cheap exclusivity
      const hasFree = valid.includes("free");
      const hasCheap = valid.includes("cheap");
      result.pillars =
        hasFree && hasCheap ? valid.filter((x) => x !== "cheap") : valid;
    }

    const tRaw = sp.get("t");
    if (tRaw) result.title = tRaw.slice(0, 80);

    const nRaw = sp.get("n");
    if (nRaw) result.note = nRaw.slice(0, 100);

    const thRaw = sp.get("th");
    if (
      thRaw &&
      ["emerald-studio", "clinikkit-midnight", "editorial-light"].includes(thRaw)
    ) {
      result.theme = thRaw as CardThemeId;
    }

    const arRaw = sp.get("ar");
    if (arRaw && (arRaw === "16:9" || arRaw === "1:1")) {
      result.aspect = arRaw;
    }

    return result;
  } catch {
    return {};
  }
}

