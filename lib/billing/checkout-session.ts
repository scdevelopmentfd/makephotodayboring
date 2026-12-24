import { PRICING, type PurchaseKind } from "@/lib/pricing";

export type CheckoutPriceIds = {
  courseUpfront: string;
  toolAnnual: string;
};

export type CheckoutLineItem = {
  price: string;
  quantity: 1;
  amountCents: number;
  recurring: boolean;
};

export function checkoutLineItems(
  purchase: PurchaseKind,
  prices: CheckoutPriceIds,
): CheckoutLineItem[] {
  if (purchase === "course") {
    return [
      {
        price: prices.courseUpfront,
        quantity: 1,
        amountCents: PRICING.courseUpfrontCents,
        recurring: false,
      },
      {
        price: prices.toolAnnual,
        quantity: 1,
        amountCents: PRICING.toolAnnualCents,
        recurring: true,
      },
    ];
  }
  return [
    {
      price: prices.toolAnnual,
      quantity: 1,
      amountCents: PRICING.toolAnnualCents,
      recurring: true,
    },
  ];
}

export function checkoutAmountDueCents(purchase: PurchaseKind): number {
  return checkoutLineItems(purchase, { courseUpfront: "price_upfront", toolAnnual: "price_annual" }).reduce(
    (sum, item) => sum + item.amountCents,
    0,
  );
}

export function stripeCheckoutLineItems(purchase: PurchaseKind, prices: CheckoutPriceIds) {
  return checkoutLineItems(purchase, prices).map((item) => ({
    price: item.price,
    quantity: item.quantity,
  }));
}
