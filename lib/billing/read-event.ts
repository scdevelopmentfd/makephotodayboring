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

function asBoolean(value: unknown): boolean {
  return value === true;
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

function unixToDate(value: unknown): Date | null {
  const seconds = asNumber(value);
  if (seconds === null) return null;
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
}

function periodEndFromItems(value: unknown): Date | null {
  const record = asRecord(value);
  const data = record && Array.isArray(record.data) ? record.data : Array.isArray(value) ? value : null;
  if (!data) return null;
  let latest: Date | null = null;
  for (const item of data) {
    const row = asRecord(item);
    const end = unixToDate(row?.current_period_end);
    if (end && (!latest || end > latest)) latest = end;
  }
  return latest;
}

function periodEndFromLines(value: unknown): Date | null {
  const record = asRecord(value);
  const data = record && Array.isArray(record.data) ? record.data : null;
  if (!data) return null;
  let latest: Date | null = null;
  for (const item of data) {
    const row = asRecord(item);
    const period = asRecord(row?.period);
    const end = unixToDate(period?.end);
    if (end && (!latest || end > latest)) latest = end;
  }
  return latest;
}

export function readPeriodEnd(object: Record<string, unknown>): Date | null {
  return (
    unixToDate(object.current_period_end) ||
    periodEndFromItems(object.items) ||
    unixToDate(object.period_end) ||
    periodEndFromLines(object.lines)
  );
}

function paymentIntentFromInvoice(object: Record<string, unknown>): string | null {
  const direct = idOf(object.payment_intent);
  if (direct) return direct;
  const payments = asRecord(object.payments);
  const rows = payments && Array.isArray(payments.data) ? payments.data : [];
  for (const row of rows) {
    const payment = asRecord(asRecord(row)?.payment);
    const intent = idOf(payment?.payment_intent) || idOf(asRecord(row)?.payment_intent);
    if (intent) return intent;
  }
  return null;
}

function subscriptionIdFromInvoice(object: Record<string, unknown>): string | null {
  const direct = idOf(object.subscription);
  if (direct) return direct;
  const parent = asRecord(object.parent);
  const details = asRecord(parent?.subscription_details);
  return idOf(details?.subscription);
}

export type CheckoutSessionFields = {
  id: string;
  paymentStatus: string;
  clientReferenceId: string | null;
  customerId: string | null;
  paymentIntentId: string | null;
  subscriptionId: string | null;
  invoiceId: string | null;
  periodEnd: Date | null;
  metadata: Record<string, string>;
};

export function readCheckoutSession(object: Record<string, unknown>): CheckoutSessionFields {
  const subscription = asRecord(object.subscription);
  return {
    id: asString(object.id) ?? "",
    paymentStatus: asString(object.payment_status) ?? "",
    clientReferenceId: asString(object.client_reference_id),
    customerId: idOf(object.customer),
    paymentIntentId: idOf(object.payment_intent),
    subscriptionId: idOf(object.subscription),
    invoiceId: idOf(object.invoice),
    periodEnd: subscription ? readPeriodEnd(subscription) : readPeriodEnd(object),
    metadata: {
      ...metadataOf(subscription?.metadata),
      ...metadataOf(object.metadata),
    },
  };
}

export type ChargeFields = {
  paymentIntentId: string | null;
  customerId: string | null;
  amount: number;
  amountRefunded: number;
};

export function readCharge(object: Record<string, unknown>): ChargeFields {
  return {
    paymentIntentId: idOf(object.payment_intent),
    customerId: idOf(object.customer),
    amount: asNumber(object.amount) ?? 0,
    amountRefunded: asNumber(object.amount_refunded) ?? 0,
  };
}

export function readDispute(object: Record<string, unknown>): {
  paymentIntentId: string | null;
  customerId: string | null;
} {
  return {
    paymentIntentId: idOf(object.payment_intent),
    customerId: idOf(object.customer),
  };
}

export type InvoiceFields = {
  id: string;
  customerId: string | null;
  subscriptionId: string | null;
  paymentIntentId: string | null;
  billingReason: string | null;
  paid: boolean;
  periodEnd: Date | null;
  metadata: Record<string, string>;
};

export function readInvoice(object: Record<string, unknown>): InvoiceFields {
  const parent = asRecord(object.parent);
  const details = asRecord(parent?.subscription_details);
  return {
    id: asString(object.id) ?? "",
    customerId: idOf(object.customer),
    subscriptionId: subscriptionIdFromInvoice(object),
    paymentIntentId: paymentIntentFromInvoice(object),
    billingReason: asString(object.billing_reason),
    paid: object.paid === true || asString(object.status) === "paid",
    periodEnd: readPeriodEnd(object),
    metadata: {
      ...metadataOf(details?.metadata),
      ...metadataOf(object.metadata),
    },
  };
}

export type SubscriptionFields = {
  id: string;
  customerId: string | null;
  status: string;
  cancelAtPeriodEnd: boolean;
  periodEnd: Date | null;
  metadata: Record<string, string>;
};

export function readSubscription(object: Record<string, unknown>): SubscriptionFields {
  return {
    id: asString(object.id) ?? "",
    customerId: idOf(object.customer),
    status: asString(object.status) ?? "",
    cancelAtPeriodEnd: asBoolean(object.cancel_at_period_end),
    periodEnd: readPeriodEnd(object),
    metadata: metadataOf(object.metadata),
  };
}
