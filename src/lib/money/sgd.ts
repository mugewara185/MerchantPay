export const DEFAULT_CURRENCY = "SGD" as const;

export interface PricedOrderItemInput {
  itemName: string;
  quantity: number;
  unitPriceCents: number;
}

export interface CalculatedOrderItem extends PricedOrderItemInput {
  lineTotalCents: number;
}

export interface CalculatedOrderTotals {
  items: CalculatedOrderItem[];
  subtotalCents: number;
  totalAmountCents: number;
}

export function calculateLineTotalCents(
  quantity: number,
  unitPriceCents: number,
): number {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError("Quantity must be a positive integer");
  }
  if (!Number.isInteger(unitPriceCents) || unitPriceCents < 0) {
    throw new RangeError("Unit price in cents must be a non-negative integer");
  }

  return quantity * unitPriceCents;
}

export function calculateOrderTotals(
  items: ReadonlyArray<PricedOrderItemInput>,
): CalculatedOrderTotals {
  const calculatedItems: CalculatedOrderItem[] = items.map((item) => ({
    itemName: item.itemName,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    lineTotalCents: calculateLineTotalCents(item.quantity, item.unitPriceCents),
  }));

  const subtotalCents = calculatedItems.reduce(
    (sum, item) => sum + item.lineTotalCents,
    0,
  );

  return {
    items: calculatedItems,
    subtotalCents,
    totalAmountCents: subtotalCents,
  };
}

const sgdNumberFormatter = new Intl.NumberFormat("en-SG", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatSgdFromCents(cents: number): string {
  const isNegative = cents < 0;
  const formatted = sgdNumberFormatter.format(Math.abs(cents) / 100);
  return isNegative ? `-S$${formatted}` : `S$${formatted}`;
}
