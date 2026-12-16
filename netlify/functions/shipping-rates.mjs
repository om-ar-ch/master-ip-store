import { sanitizeItems, calculateShippingCents } from "./_catalog.mjs";

export default async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await req.json();
    const items = sanitizeItems(body?.items);
    if (!items) {
      return Response.json({ error: "Invalid cart items" }, { status: 400 });
    }

    const quote = calculateShippingCents(items, body?.country, body?.method);
    return Response.json({
      amount: Number((quote.cents / 100).toFixed(2)),
      currency: "USD",
      eta: quote.eta,
      weightKg: Number((quote.grams / 1000).toFixed(2))
    });
  } catch {
    return Response.json({ error: "Invalid request payload" }, { status: 400 });
  }
};

export const config = {
  path: "/api/shipping-rates"
};
