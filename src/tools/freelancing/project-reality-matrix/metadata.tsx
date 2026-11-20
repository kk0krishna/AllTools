import React from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronDown,
  Compass,
  Layers,
  Scale,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { ToolEntry } from "@/tools/registry";
import { ProjectRealityMatrixTool } from "./index";

export const projectRealityMatrixEntry: ToolEntry = {
  metadata: {
    name: "Project Reality Matrix (Free · Fast · Cheap · Quality)",
    description: "Interactive 4-circle freelancing Venn diagram exploring Free, Fast, Cheap, and Quality trade-offs—with client reply scripts, shareable PNG/SVG cards, and field guides.",
    category: "freelancing",
    slug: "project-reality-matrix",
    keywords: [
      "fast cheap quality venn diagram",
      "free fast cheap quality",
      "freelancing project triangle",
      "iron triangle scope management",
      "dream on venn diagram",
      "client pricing negotiation guide",
      "software estimation tradeoffs",
      "freelancer scope matrix",
      "pick two project management",
      "shareable client scope card",
      "diy free quality software",
      "clinikkit freelancing tools",
    ],
    hideHeader: true,
  },
  component: ProjectRealityMatrixTool,
  content: () => (
    <div className="space-y-12">
      {/* Article 1: Origin & Mental Model */}
      <section className="space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
          <BookOpen className="w-4 h-4" />
          Article 01 • The Scope Physics Framework
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold font-heading tracking-tight mt-0">
          Beyond the Iron Triangle: Why &ldquo;Free&rdquo; Changed Every Project Conversation
        </h2>
        <p className="text-muted-foreground leading-relaxed">
          For decades, engineering and design teams relied on the classic <strong>Project Management Iron Triangle</strong>: <em>Fast, Cheap, and Quality—pick two.</em> In modern freelancing, SaaS, and AI-assisted building, a fourth expectation keeps showing up in client briefs and online discussions: <strong>Free</strong>.
        </p>
        <p className="text-muted-foreground leading-relaxed">
          The four-circle Venn diagram solves that tension cleanly. Notice why <strong>Free ($0)</strong> and <strong>Cheap (low budget)</strong> sit on opposite corners without overlapping: you cannot spend both &ldquo;zero dollars&rdquo; and &ldquo;some dollars&rdquo; at the same time. That geometric split creates <strong>seven real-world project zones</strong>—ranging from sustainable client engagements (<em>Expensive</em> and <em>Slow</em>) to honest warnings (<em>Sloppy</em>, <em>Crappy</em>, <em>Not a Thing</em>, and <em>Dream On</em>) and the misunderstood power of <em>DIY</em>.
        </p>
      </section>

      <hr />

      {/* Article 2: Deep Dive Into All 7 Intersections */}
      <section className="space-y-6">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          <Compass className="w-4 h-4" />
          Article 02 • All 7 Intersections Decoded
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold font-heading tracking-tight mt-0">
          What Actually Happens Inside Every Overlap
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 not-prose">
          <div className="p-5 rounded-2xl border border-lime-500/40 bg-lime-500/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-lime-300 text-lime-950 font-mono text-xs font-extrabold">
                DREAM ON
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                Fast + Cheap + Quality
              </span>
            </div>
            <h3 className="text-base font-bold text-foreground">
              The #1 Impossible Brief
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Asking for senior architecture, responsive polish, and next-week launch at a bargain rate forces hidden failure. Something always breaks silently—automated tests are skipped, edge cases fail in production, or the freelancer burns out mid-sprint.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-sky-500/35 bg-sky-500/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-sky-400 text-sky-950 font-mono text-xs font-extrabold">
                EXPENSIVE
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                Fast + Quality
              </span>
            </div>
            <h3 className="text-base font-bold text-foreground">
              Priority Sprint Engineering
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Speed plus craftsmanship requires cleared schedules, deep domain experience, and disciplined QA. Clients pay not just for hours typed, but for avoiding costly architectural mistakes under deadline pressure.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-400 text-emerald-950 font-mono text-xs font-extrabold">
                SLOW
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                Cheap + Quality
              </span>
            </div>
            <h3 className="text-base font-bold text-foreground">
              Patient, Phased Craft
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Tight budgets and high quality <em>can</em> coexist when urgency is removed. Async communication, off-peak scheduling, and milestone-by-milestone releases let builders maintain standards without rush premiums.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-amber-500/35 bg-amber-500/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-amber-950 font-mono text-xs font-extrabold">
                SLOPPY
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                Fast + Cheap
              </span>
            </div>
            <h3 className="text-base font-bold text-foreground">
              The &ldquo;Pay Twice&rdquo; Trap
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Copy-pasted templates, fragile state handling, and skipped security validation ship quickly for a low price—only to fracture under real traffic and cost far more to rewrite two months later.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-rose-500/35 bg-rose-500/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-rose-400 text-rose-950 font-mono text-xs font-extrabold">
                CRAPPY
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                Free + Fast
              </span>
            </div>
            <h3 className="text-base font-bold text-foreground">
              Zero Investment, Zero Accountability
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Instant $0 generators and rushed wrappers optimize for clicks or speed over accuracy. On the web, this looks like ad-choked utilities that upload your private files to unknown servers.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-teal-500/35 bg-teal-500/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-teal-400 text-teal-950 font-mono text-xs font-extrabold">
                DIY
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                Free + Quality
              </span>
            </div>
            <h3 className="text-base font-bold text-foreground">
              Sweat Equity &amp; Open Engineering
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              High quality with $0 external spend happens when you pay with your own evenings, research, and technical rigor. That is how open-source tools and independent platforms are born.
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-red-500/35 bg-red-500/10 space-y-2 not-prose">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-red-400 text-red-950 font-mono text-xs font-extrabold">
              NOT A THING
            </span>
            <span className="text-xs font-semibold text-muted-foreground">
              Free + Fast + Quality
            </span>
          </div>
          <h3 className="text-base font-bold text-foreground">
            The Conservation Law of Engineering Effort
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Complexity never disappears into thin air. When an app feels completely free, blazing fast, and reliable to end users, it is only because the creator paid the <strong>DIY</strong> time cost beforehand and engineered an architecture with near-zero marginal hosting cost.
          </p>
        </div>

        {/* Comparison Matrix Table */}
        <div className="overflow-x-auto rounded-2xl border border-border/70 not-prose">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-muted/60 border-b border-border">
                <th className="p-3.5 font-bold text-foreground">Outcome</th>
                <th className="p-3.5 font-bold text-foreground">Constraints</th>
                <th className="p-3.5 font-bold text-foreground">Best Use Case</th>
                <th className="p-3.5 font-bold text-foreground">Hidden Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-muted-foreground">
              <tr>
                <td className="p-3.5 font-bold text-foreground">EXPENSIVE</td>
                <td className="p-3.5">Fast + Quality</td>
                <td className="p-3.5">Funded product launches, tight deadlines</td>
                <td className="p-3.5">Higher upfront cash commitment</td>
              </tr>
              <tr>
                <td className="p-3.5 font-bold text-foreground">SLOW</td>
                <td className="p-3.5">Cheap + Quality</td>
                <td className="p-3.5">Bootstrapped founders, flexible timelines</td>
                <td className="p-3.5">Urgent scope changes break estimates</td>
              </tr>
              <tr>
                <td className="p-3.5 font-bold text-foreground">DIY</td>
                <td className="p-3.5">Free + Quality</td>
                <td className="p-3.5">Open-source utilities, indie builders</td>
                <td className="p-3.5">Paid in personal hours &amp; deep focus</td>
              </tr>
              <tr>
                <td className="p-3.5 font-bold text-foreground">SLOPPY</td>
                <td className="p-3.5">Fast + Cheap</td>
                <td className="p-3.5">Disposable smoke-test demos only</td>
                <td className="p-3.5">Expensive rewrite under real users</td>
              </tr>
              <tr>
                <td className="p-3.5 font-bold text-foreground">CRAPPY</td>
                <td className="p-3.5">Free + Fast</td>
                <td className="p-3.5">Avoid for client or clinical workflows</td>
                <td className="p-3.5">Data leaks, broken edge cases, bloat</td>
              </tr>
              <tr>
                <td className="p-3.5 font-bold text-foreground">DREAM ON</td>
                <td className="p-3.5">Fast + Cheap + Quality</td>
                <td className="p-3.5">Re-scope into MVP or phased timeline</td>
                <td className="p-3.5">Burnout, disputes, unfinished delivery</td>
              </tr>
              <tr>
                <td className="p-3.5 font-bold text-foreground">NOT A THING</td>
                <td className="p-3.5">Free + Fast + Quality</td>
                <td className="p-3.5">Impossible as a custom hired service</td>
                <td className="p-3.5">Zero viable delivery path without equity/DIY</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <hr />

      {/* Article 3: Freelancer Scope Playbook */}
      <section className="space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
          <Scale className="w-4 h-4" />
          Article 03 • Negotiation Playbook
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold font-heading tracking-tight mt-0">
          How to Turn a &ldquo;Dream On&rdquo; Brief Into a Signed Contract
        </h2>
        <p className="text-muted-foreground leading-relaxed">
          Sending a client a snarky meme rarely closes a deal—sending them a clear visual trade-off card with constructive options builds immediate authority. Whenever a prospect asks for enterprise quality on an urgent timeline and a micro-budget, walk through these four steps:
        </p>
        <ol className="space-y-3 text-muted-foreground">
          <li>
            <strong>1. Anchor on Quality as Non-Negotiable:</strong> Frame reliability, clean UI, and security as the baseline you protect on every project—so the conversation becomes about <em>scope size</em> and <em>timeline</em> rather than cutting corners.
          </li>
          <li>
            <strong>2. Offer Two Healthy Options Side by Side:</strong> Present Option A (<strong>Fast + Quality</strong> = dedicated sprint fee) next to Option B (<strong>Lean Budget + Quality</strong> = phased 4–6 week timeline). Let the client choose which lever fits their reality.
          </li>
          <li>
            <strong>3. Shrink Scope, Not Standards:</strong> If both timeline and budget are fixed, cut the feature list to a razor-sharp Phase-1 MVP. Shipping three dependable workflows beats shipping ten half-broken screens.
          </li>
          <li>
            <strong>4. Share a Visual Scope Card Before Kickoff:</strong> Use the Share Studio above to download a 16:9 PNG or copy a pre-configured matrix link right into your proposal PDF or Notion brief so everyone agrees on trade-offs from day one.
          </li>
        </ol>
      </section>

      <hr />

      {/* Article 4: Connecting to Clinikkit */}
      <section className="space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
          <Wrench className="w-4 h-4" />
          Article 04 • Engineering Case Study
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold font-heading tracking-tight mt-0">
          Why Clinikkit Looks &ldquo;Free + Fast + Quality&rdquo;—and the DIY Architecture Behind It
        </h2>
        <p className="text-muted-foreground leading-relaxed">
          If you read the diagram literally, <strong>Free + Fast + Quality</strong> sits inside <em>Not a Thing</em>. Yet every tool on <strong>Clinikkit</strong> is free to use, opens instantaneously, has zero intrusive ads, and works without an account. How does that square with the matrix?
        </p>
        <p className="text-muted-foreground leading-relaxed">
          The secret is moving from outsourced service economics into the <strong>DIY = Free + Quality</strong> quadrant and pairing it with static-first browser engineering:
        </p>
        <ul className="space-y-2 text-muted-foreground">
          <li>
            <strong>Zero Server Compute Costs:</strong> Tools like{" "}
            <Link href="/tools/everyday/send-to-pc">OmniDrop P2P File Transfer</Link>{" "}
            and our{" "}
            <Link href="/tools/audio/audio-spectrum-analyzer">Audio Spectrum Analyzer</Link>{" "}
            run via browser WebRTC, Web Audio, and Canvas APIs directly on your device. Because nothing is uploaded to expensive cloud buckets, keeping tools free costs almost nothing at scale.
          </li>
          <li>
            <strong>Static Export Architecture:</strong> Built with Next.js static HTML generation, tools like the{" "}
            <Link href="/tools/obstetrics/who-mec-wheel">WHO MEC Wheel</Link>,{" "}
            <Link href="/tools/obstetrics/india-mec-wheel">India-Adapted MEC Wheel</Link>, and{" "}
            <Link href="/tools/pulmonology/abg-analyzer">ABG Analyzer</Link>{" "}
            load immediately even on spotty hospital Wi-Fi.
          </li>
          <li>
            <strong>Shareable Craft Over Dark Patterns:</strong> Just like this Project Reality Matrix exports clean PNG cards and URL snapshots, tools like the{" "}
            <Link href="/tools/psychology/emotion-compass">Feelings Wheel</Link>{" "}
            and{" "}
            <Link href="/tools/audio/text-to-speech">Natural Voice Studio</Link>{" "}
            focus on genuine utility rather than paywalling basic export buttons.
          </li>
        </ul>
      </section>

      <hr />

      {/* Interactive FAQs */}
      <section className="space-y-4 not-prose">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="text-xl sm:text-2xl font-bold font-heading text-foreground">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          <details className="group rounded-2xl border bg-card/60 overflow-hidden shadow-xs">
            <summary className="cursor-pointer p-4 sm:p-5 flex items-center justify-between font-heading font-bold text-sm sm:text-base text-foreground hover:bg-muted/40 transition-colors list-none select-none">
              <span>Why can&apos;t I select both &ldquo;Free&rdquo; and &ldquo;Cheap&rdquo; at the same time?</span>
              <ChevronDown className="size-5 text-muted-foreground group-open:rotate-180 transition-transform duration-300 shrink-0 ml-2" />
            </summary>
            <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/20">
              In the 4-circle Venn diagram, <strong>Free</strong> ($0) and <strong>Cheap</strong> (low paid rate) represent mutually exclusive budget tiers positioned on opposite sides so they never overlap. Selecting one automatically switches from the other, preserving the exact 7 intersections shown in the classic diagram.
            </div>
          </details>

          <details className="group rounded-2xl border bg-card/60 overflow-hidden shadow-xs">
            <summary className="cursor-pointer p-4 sm:p-5 flex items-center justify-between font-heading font-bold text-sm sm:text-base text-foreground hover:bg-muted/40 transition-colors list-none select-none">
              <span>Can AI tools make &ldquo;Fast + Cheap + Quality&rdquo; possible?</span>
              <ChevronDown className="size-5 text-muted-foreground group-open:rotate-180 transition-transform duration-300 shrink-0 ml-2" />
            </summary>
            <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/20">
              AI dramatically lowers prototyping boilerplate and accelerates experienced builders, shifting the baseline upward. However, it does not eliminate architecture decisions, security audits, accessibility, domain nuance, or edge-case testing. Unreviewed AI output delivered fast and cheap still lands squarely in <strong>Sloppy</strong> or <strong>Crappy</strong> without skilled human engineering.
            </div>
          </details>

          <details className="group rounded-2xl border bg-card/60 overflow-hidden shadow-xs">
            <summary className="cursor-pointer p-4 sm:p-5 flex items-center justify-between font-heading font-bold text-sm sm:text-base text-foreground hover:bg-muted/40 transition-colors list-none select-none">
              <span>How do I share a customized scenario with a client or on LinkedIn?</span>
              <ChevronDown className="size-5 text-muted-foreground group-open:rotate-180 transition-transform duration-300 shrink-0 ml-2" />
            </summary>
            <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/20">
              Pick the scenario on the Venn diagram, enter a custom headline and note in the <strong>Shareable Card Studio</strong> above, and either click <strong>Download PNG Card</strong> (for LinkedIn, X, WhatsApp, or pitch decks) or <strong>Copy Interactive Link</strong>—which encodes your exact selected circles, theme, and custom text right into the URL.
            </div>
          </details>

          <details className="group rounded-2xl border bg-card/60 overflow-hidden shadow-xs">
            <summary className="cursor-pointer p-4 sm:p-5 flex items-center justify-between font-heading font-bold text-sm sm:text-base text-foreground hover:bg-muted/40 transition-colors list-none select-none">
              <span>Are my custom project titles or notes uploaded to a server?</span>
              <ChevronDown className="size-5 text-muted-foreground group-open:rotate-180 transition-transform duration-300 shrink-0 ml-2" />
            </summary>
            <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/20 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>
                No. Like every Clinikkit utility, all Venn rendering, Canvas PNG generation, SVG export, and URL state encoding happen 100% locally inside your browser memory. Nothing is saved to any backend database.
              </span>
            </div>
          </details>
        </div>
      </section>

      <div className="p-6 rounded-3xl bg-primary/5 border border-primary/20 flex flex-col sm:flex-row items-center justify-between gap-4 not-prose">
        <div className="space-y-1 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
            <Layers className="w-4 h-4" />
            Explore All 30+ Free Browser Utilities
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Discover clinical calculators, psychology wheels, developer tools, and OmniDrop P2P transfer crafted by Krishna KK.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground px-6 py-2.5 text-xs sm:text-sm font-bold shadow-sm hover:opacity-90 transition-opacity shrink-0"
        >
          Browse Clinikkit Directory
        </Link>
      </div>
    </div>
  ),
};

export default projectRealityMatrixEntry;

