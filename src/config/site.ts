/**
 * Site identity and copy that appears in more than one place.
 * Environment-specific values (URL, verification tokens) come from `env.ts`.
 */
import { env } from "./env";

export const siteConfig = {
  name: "Clinikkit",
  url: env.siteUrl,
  tagline: "Clinical tools that open instantly.",
  description:
    "Free clinical calculators, contraceptive eligibility wheels, scoring systems and everyday utilities that run in your browser. No install, no account, no ads.",
  ogImage: "/images/opengraph-image.png",
  locale: "en_US",
  author: {
    name: "Krishna KK",
    github: "https://github.com/kk0krishna",
  },
  links: {
    github: "https://github.com/kk0krishna",
    twitter: "https://twitter.com/kk0krishna",
  },
  verification: {
    google: env.googleSiteVerification,
  },
  about: {
    title: "Made by Krishna KK",
    description:
      "Clinikkit is built by Krishna KK as an alternative to online tools that hide behind ads, paywalls or slow servers. Every tool loads fast, works offline once installed, and keeps what you type on your own device.",
  },
  assets: {
    logo: "/logo.svg",
  },
} as const;

/** Primary navigation, in display order. */
export const primaryNav = [
  { href: "/#index", label: "Index" },
  { href: "/#specialties", label: "Specialties" },
  { href: "/categories/games", label: "Games" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Suggest a tool" },
] as const;

export const legalNav = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/disclaimer", label: "Medical disclaimer" },
] as const;

export type SiteConfig = typeof siteConfig;
