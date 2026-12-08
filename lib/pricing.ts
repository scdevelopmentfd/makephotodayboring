export const PRICING = {
  courseRegularCents: 29700,
  courseFoundingCents: 19700,
  toolRenewalCents: 9900,
  defaultFoundingCap: 40,
  defaultToolMonths: 12,
  refundDays: 14,
  legalEntity: "Photo Dad Sports Photography",
  productName: "The Lazy Man's Guide to Volume Photography",
  courseProductSlug: "lazy-mans-guide",
  renewalProductSlug: "tool-renewal",
} as const;

export type CourseTier = "founding" | "regular";

export function foundingCap(): number {
  const raw = process.env.FOUNDING_CAP;
  if (!raw) return PRICING.defaultFoundingCap;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 100000) {
    return PRICING.defaultFoundingCap;
  }
  return n;
}

export function toolAccessMonths(): number {
  const raw = process.env.TOOL_ACCESS_MONTHS;
  if (!raw) return PRICING.defaultToolMonths;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 120) return PRICING.defaultToolMonths;
  return n;
}

export function selectCourseTier(spotsTaken: number, cap: number): CourseTier {
  if (!Number.isFinite(spotsTaken) || spotsTaken < 0) return "founding";
  return spotsTaken < cap ? "founding" : "regular";
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function courseCents(tier: CourseTier): number {
  return tier === "founding" ? PRICING.courseFoundingCents : PRICING.courseRegularCents;
}

export function legalEntity(): string {
  return process.env.LEGAL_ENTITY?.trim() || PRICING.legalEntity;
}

export function supportEmail(): string {
  return process.env.SUPPORT_EMAIL?.trim() || "hello@makephotodayboring.com";
}

export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

export function stripePriceEnv(tier: CourseTier | "renewal"): string {
  if (tier === "founding") return "STRIPE_PRICE_COURSE_FOUNDING";
  if (tier === "regular") return "STRIPE_PRICE_COURSE_REGULAR";
  return "STRIPE_PRICE_TOOL_RENEWAL";
}

export function readStripePriceId(tier: CourseTier | "renewal"): string | null {
  const value = process.env[stripePriceEnv(tier)]?.trim();
  return value || null;
}

export function checkoutConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      readStripePriceId("founding") &&
      readStripePriceId("regular") &&
      readStripePriceId("renewal"),
  );
}
