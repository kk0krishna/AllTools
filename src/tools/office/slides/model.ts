/** Slide deck data model, themes and shared helpers for the Slides tool. */

export type Layout = "title" | "content" | "section";

export interface Slide {
  id: string;
  layout: Layout;
  title: string;
  /** One line per paragraph; lines starting with "- " or "* " become bullets. */
  body: string;
  notes: string;
}

export interface Deck { title: string; theme: ThemeId; slides: Slide[] }

export const THEMES = {
  paper: { label: "Paper", bg: "#FFFFFF", fg: "#1A1A1A", accent: "#D94F30", font: "Georgia" },
  night: { label: "Night", bg: "#14161C", fg: "#F2F2F2", accent: "#7CC4FF", font: "Arial" },
  forest: { label: "Forest", bg: "#10302A", fg: "#EAF4EF", accent: "#F2C14E", font: "Georgia" },
  sand: { label: "Sand", bg: "#F4EBDD", fg: "#2B2118", accent: "#2E6F95", font: "Arial" },
} as const;

export type ThemeId = keyof typeof THEMES;

export const newId = () => Math.random().toString(36).slice(2, 10);

export const blankSlide = (layout: Layout = "content"): Slide => ({
  id: newId(), layout, title: layout === "title" ? "Presentation title" : "Slide title", body: "", notes: "",
});

export interface BodyLine { text: string; bullet: boolean }

export function bodyLines(body: string): BodyLine[] {
  return body.split("\n").filter((l) => l.trim() !== "").map((l) => {
    const m = l.match(/^\s*[-*•]\s+(.*)$/);
    return m ? { text: m[1], bullet: true } : { text: l.trim(), bullet: false };
  });
}

export const STARTER_DECK: Deck = {
  title: "Untitled presentation",
  theme: "paper",
  slides: [
    { id: "s1", layout: "title", title: "Presentation title", body: "Subtitle or your name", notes: "" },
    { id: "s2", layout: "content", title: "Agenda", body: "- Where we are\n- What we learned\n- What we do next", notes: "Keep this under a minute." },
    { id: "s3", layout: "section", title: "Thank you", body: "Questions?", notes: "" },
  ],
};
