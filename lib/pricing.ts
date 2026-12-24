export const PRICING = {
  yearOneCents: 29700,
  courseUpfrontCents: 19700,
  toolAnnualCents: 10000,
  defaultToolMonths: 12,
  refundDays: 14,
  legalEntity: "Photo Dad Sports Photography",
  productName: "The Lazy Man's Guide to Volume Photography",
  courseProductSlug: "lazy-mans-guide",
  renewalProductSlug: "tool-renewal",
} as const;

export type PurchaseKind = "course" | "tool_renewal";

export function toolAccessMonths(): number {
  const raw = process.env.TOOL_ACCESS_MONTHS;
  if (!raw) return PRICING.defaultToolMonths;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 120) return PRICING.defaultToolMonths;
  return n;
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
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

export function stripePriceEnv(kind: "course_upfront" | "tool_annual"): string {
  return kind === "course_upfront" ? "STRIPE_PRICE_COURSE_UPFRONT" : "STRIPE_PRICE_TOOL_ANNUAL";
}

export function readStripePriceId(kind: "course_upfront" | "tool_annual"): string | null {
  const value = process.env[stripePriceEnv(kind)]?.trim();
  return value || null;
}

export function checkoutConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      readStripePriceId("course_upfront") &&
      readStripePriceId("tool_annual"),
  );
}

export function yearOneTotalCents(): number {
  return PRICING.courseUpfrontCents + PRICING.toolAnnualCents;
}
