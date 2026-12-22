import { admin, cors, getUser, hmacHex, json, rateLimited, rzpAuth, safeEqual } from "../_shared/lib.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  try {
    const user = await getUser(req);
    if (!user) return json(req, { error: "Unauthorized" }, 401);
    if (rateLimited(`vp:${user.id}`, 20)) return json(req, { error: "Too many requests" }, 429);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) return json(req, { error: "Bad request" }, 400);

    const db = admin();
    const { data: order } = await db.from("orders").select("id,customer_id,payment_status").eq("razorpay_order_id", razorpay_order_id).maybeSingle();
    if (!order || order.customer_id !== user.id) return json(req, { error: "Order not found" }, 404);
    if (order.payment_status === "paid") return json(req, { status: "paid", orderId: order.id });

    const expected = await hmacHex(Deno.env.get("RAZORPAY_KEY_SECRET")!, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (!safeEqual(expected, razorpay_signature)) return json(req, { error: "Signature verification failed" }, 400);

    // Double-check with Razorpay itself that the payment is captured and for this order.
    const pr = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, { headers: { Authorization: rzpAuth() } });
    const pay = await pr.json();
    if (!pr.ok || pay.order_id !== razorpay_order_id || pay.status !== "captured")
      return json(req, { error: "Payment not captured" }, 400);

    const { error } = await db.rpc("fulfill_order", {
      p_rzp_order_id: razorpay_order_id, p_rzp_payment_id: razorpay_payment_id,
      p_amount_paise: pay.amount, p_method: pay.method, p_raw: pay });
    if (error) { console.error(error); return json(req, { error: "Could not complete order" }, 500); }
    return json(req, { status: "paid", orderId: order.id });
  } catch (e) { console.error(e); return json(req, { error: "Something went wrong" }, 500); }
});

// deployed via Bolt
