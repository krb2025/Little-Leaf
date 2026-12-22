import { admin, cors, getUser, json, rateLimited, rzpAuth, rzpConfigured } from "../_shared/lib.ts";

// Prices, offers and totals are computed INSIDE Postgres (create_pending_order). The browser sends only an optional coupon code.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  try {
    const user = await getUser(req);
    if (!user) return json(req, { error: "Please sign in." }, 401);
    if (rateLimited(`co:${user.id}`)) return json(req, { error: "Too many requests" }, 429);
    if (!rzpConfigured()) return json(req, { error: "Online payments are not enabled yet." }, 503);
    const { couponCode } = await req.json().catch(() => ({}));
    const db = admin();
    const { data: open } = await db.from("store_settings").select("store_open,closed_message").eq("id", 1).single();
    if (open && !open.store_open) return json(req, { error: open.closed_message }, 403);

    const { data, error } = await db.rpc("create_pending_order", { p_user: user.id, p_code: couponCode ?? null });
    if (error) return json(req, { error: error.message }, 400);        // e.g. invalid coupon, empty cart, already owned
    const order = data[0];

    const rzp = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST", headers: { Authorization: rzpAuth(), "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Math.round(Number(order.total) * 100), currency: "INR", receipt: order.order_number,
        notes: { order_id: order.order_id } }),
    });
    const ro = await rzp.json();
    if (!rzp.ok) { await db.from("orders").update({ payment_status: "failed" }).eq("id", order.order_id); return json(req, { error: "Could not start payment" }, 502); }
    await db.from("orders").update({ razorpay_order_id: ro.id }).eq("id", order.order_id);
    const { data: prof } = await db.from("profiles").select("full_name,email").eq("id", user.id).single();
    return json(req, { razorpayOrderId: ro.id, amount: ro.amount, currency: "INR", keyId: Deno.env.get("RAZORPAY_KEY_ID"),
      orderNumber: order.order_number, prefill: { name: prof?.full_name, email: prof?.email ?? user.email } });
  } catch (e) { console.error(e); return json(req, { error: "Something went wrong" }, 500); }
});

// deployed via Bolt
