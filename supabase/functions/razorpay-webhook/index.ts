import { admin, hmacHex, safeEqual } from "../_shared/lib.ts";

// Deploy with: supabase functions deploy razorpay-webhook --no-verify-jwt
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const raw = await req.text();                       // signature is over the RAW body
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  const expected = await hmacHex(Deno.env.get("RAZORPAY_WEBHOOK_SECRET")!, raw);
  if (!safeEqual(expected, sig)) return new Response("Invalid signature", { status: 400 });

  const evt = JSON.parse(raw);
  const db = admin();
  try {
    if (evt.event === "payment.captured" || evt.event === "order.paid") {
      const p = evt.payload.payment.entity;
      const { error } = await db.rpc("fulfill_order", {
        p_rzp_order_id: p.order_id, p_rzp_payment_id: p.id,
        p_amount_paise: p.amount, p_method: p.method, p_raw: p });
      if (error) { console.error(error); return new Response("retry", { status: 500 }); }
    } else if (evt.event === "refund.processed" || evt.event === "refund.created") {
      const r = evt.payload.refund.entity;
      const { data: pay } = await db.from("payments").select("refunded_amount").eq("razorpay_payment_id", r.payment_id).maybeSingle();
      if (pay) await db.rpc("record_refund", { p_rzp_payment_id: r.payment_id, p_refunded: Number(pay.refunded_amount) + r.amount / 100 });
    } else if (evt.event === "payment.failed") {
      const p = evt.payload.payment.entity;
      await db.from("orders").update({ payment_status: "failed" }).eq("razorpay_order_id", p.order_id).eq("payment_status", "pending");
    }
  } catch (e) { console.error(e); return new Response("retry", { status: 500 }); }
  return new Response("ok");                          // fulfil_order is idempotent, so retries are safe
});

// deployed via Bolt
