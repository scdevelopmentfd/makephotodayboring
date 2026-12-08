function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function idOf(value: unknown): string | null {
  const direct = asString(value);
  if (direct) return direct;
  const record = asRecord(value);
  return record ? asString(record.id) : null;
}

function metadataOf(value: unknown): Record<string, string> {
  const record = asRecord(value);
  if (!record) return {};
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(record)) {
    if (typeof item === "string") out[key] = item;
  }
  return out;
}

export type CheckoutSessionFields = {
  id: string;
  paymentStatus: string;
  clientReferenceId: string | null;
  customerId: string | null;
  paymentIntentId: string | null;
  metadata: Record<string, string>;
};

export function readCheckoutSession(object: Record<string, unknown>): CheckoutSessionFields {
  return {
    id: asString(object.id) ?? "",
    paymentStatus: asString(object.payment_status) ?? "",
    clientReferenceId: asString(object.client_reference_id),
    customerId: idOf(object.customer),
    paymentIntentId: idOf(object.payment_intent),
    metadata: metadataOf(object.metadata),
  };
}

export type ChargeFields = {
  paymentIntentId: string | null;
  amount: number;
  amountRefunded: number;
};

export function readCharge(object: Record<string, unknown>): ChargeFields {
  return {
    paymentIntentId: idOf(object.payment_intent),
    amount: asNumber(object.amount) ?? 0,
    amountRefunded: asNumber(object.amount_refunded) ?? 0,
  };
}

export function readDispute(object: Record<string, unknown>): { paymentIntentId: string | null } {
  return { paymentIntentId: idOf(object.payment_intent) };
}
