import Stripe from "stripe";
import crypto from "node:crypto";
import { sanitizeItems, calculateShippingCents } from "./_catalog.mjs";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await req.json();
    const items = sanitizeItems(body?.items);
    if (!items) {
      return Response.json({ error: "Invalid order items" }, { status: 400 });
    }

    const email = String(body?.customer?.email || "").trim();
    const name = String(body?.customer?.name || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || name.length < 2) {
      return Response.json({ error: "Valid name and email are required" }, { status: 400 });
    }

    const hasPhysical = items.some((i) => i.product.type === "physical");
    const shipping = body?.shipping || null;
    if (hasPhysical) {
      if (!shipping?.address || !shipping?.city || !shipping?.region || !shipping?.postal) {
        return Response.json({ error: "Complete shipping address required" }, { status: 400 });
      }
    }

    const shippingQuote = calculateShippingCents(
      items,
      shipping?.country || body?.shippingQuote?.country,
      body?.shippingQuote?.method
    );

    const line_items = items.map(({ qty, product }) => ({
      price_data: {
        currency: "usd",
        product_data: { name: product.name },
        unit_amount: product.unitAmountCents
      },
      quantity: qty
    }));

    if (hasPhysical && shippingQuote.cents > 0) {
      line_items.push({
        price_data: {
          currency: "usd",
          product_data: { name: `Shipping (${shippingQuote.eta})` },
          unit_amount: shippingQuote.cents
        },
        quantity: 1
      });
    }

    const orderId = "ord_" + crypto.randomBytes(6).toString("hex");
    const origin = new URL(req.url).origin;

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: email,
      line_items,
      success_url: `${origin}/?order=${orderId}&status=success`,
      cancel_url: `${origin}/#checkout`,
      metadata: {
        orderId,
        customerName: name,
        itemsSummary: items.map((i) => `${i.sku}x${i.qty}`).join(","),
        shippingAddress: shipping
          ? `${shipping.address}, ${shipping.city}, ${shipping.region}, ${shipping.postal}, ${shipping.country}`
          : "DIGITAL_ONLY"
      }
    });

    return Response.json({ checkoutUrl: session.url, orderId });
  } catch (err) {
    console.error("Checkout session error:", err);
    return Response.json({ error: "Unable to create checkout session" }, { status: 500 });
  }
};

export const config = {
  path: "/api/create-checkout-session"
};
