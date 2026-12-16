export const CATALOG = Object.freeze({
  "WC-COURSE-00": {
    name: "Master Ip Solo Wing Chun Course (Full Access)",
    unitAmountCents: 4900,
    type: "digital"
  },
  "WC-WALLPAD-01": {
    name: "40x40 cm Cotton Canvas Wall Bag (Unfilled)",
    unitAmountCents: 2900,
    type: "physical",
    grams: 180,
    baseCents: { CA: 795, US: 895, GB: 1195, AU: 1295, OTHER: 1395 },
    expressCents: 800,
    freeThresholdCents: 6500
  },
  "WC-RATTAN-03": {
    name: "Traditional Wing Chun Rattan Ring (22 cm)",
    unitAmountCents: 2400,
    type: "physical",
    grams: 240,
    baseCents: { CA: 850, US: 950, GB: 1250, AU: 1350, OTHER: 1450 },
    expressCents: 900,
    freeThresholdCents: 6500
  },
  "WC-REFLEX-04": {
    name: "Centerline Reflex Ball Kit",
    unitAmountCents: 1800,
    type: "physical",
    grams: 140,
    baseCents: { CA: 595, US: 695, GB: 995, AU: 1095, OTHER: 1095 },
    expressCents: 650,
    freeThresholdCents: 6500
  },
  "WC-WRAPS-05": {
    name: 'Elastic Wrist & Hand Wraps (180")',
    unitAmountCents: 1400,
    type: "physical",
    grams: 160,
    baseCents: { CA: 595, US: 695, GB: 995, AU: 1095, OTHER: 1095 },
    expressCents: 650,
    freeThresholdCents: 6500
  },
  "WC-BUNDLE-06": {
    name: "Solo Practitioner Gear Bundle",
    unitAmountCents: 4900,
    type: "physical",
    grams: 580,
    baseCents: { CA: 995, US: 1095, GB: 1495, AU: 1595, OTHER: 1695 },
    expressCents: 1100,
    freeThresholdCents: 7500
  }
});

export function sanitizeItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 25) {
    return null;
  }
  const merged = new Map();
  for (const item of rawItems) {
    if (!item || typeof item.sku !== "string") return null;
    if (!Object.prototype.hasOwnProperty.call(CATALOG, item.sku)) return null;
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) return null;
    const product = CATALOG[item.sku];
    const nextQty = product.type === "digital" ? 1 : Math.min(20, (merged.get(item.sku) || 0) + qty);
    merged.set(item.sku, nextQty);
  }
  return Array.from(merged.entries()).map(([sku, qty]) => ({
    sku,
    qty,
    product: CATALOG[sku]
  }));
}

export function calculateShippingCents(items, countryCode, method) {
  const physical = items.filter((i) => i.product.type === "physical");
  if (physical.length === 0) {
    return { cents: 0, eta: "Instant email access", grams: 0 };
  }

  const allowedCountries = new Set(["CA", "US", "GB", "AU", "OTHER"]);
  const country = allowedCountries.has(countryCode) ? countryCode : "OTHER";
  const speed = method === "express" ? "express" : "standard";

  let highestBase = 0;
  let additionalQty = 0;
  let maxThreshold = 6500;
  let expressAdd = 800;
  let physicalSubtotalCents = 0;
  let grams = 0;

  for (const { qty, product } of physical) {
    physicalSubtotalCents += product.unitAmountCents * qty;
    grams += product.grams * qty;
    const base = product.baseCents[country] ?? product.baseCents.OTHER;
    if (base > highestBase) {
      highestBase = base;
      expressAdd = product.expressCents;
    }
    if (typeof product.freeThresholdCents === "number" && product.freeThresholdCents > maxThreshold) {
      maxThreshold = product.freeThresholdCents;
    }
    additionalQty += Math.max(0, qty - 1);
  }

  const extraCount = Math.max(0, physical.length - 1 + additionalQty);
  let cents = highestBase + extraCount * 200;

  if (speed === "express") {
    cents += expressAdd;
  } else if (physicalSubtotalCents >= maxThreshold) {
    cents = 0;
  }

  const eta =
    speed === "express"
      ? "3–6 business days (Priority Tracked)"
      : country === "CA" || country === "US"
        ? "6–11 business days (Tracked)"
        : "8–14 business days (Tracked)";

  return { cents, eta, grams };
}
