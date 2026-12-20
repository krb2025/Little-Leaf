import { supabase } from "./supabase";

declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, f: () => void) => void } } }
const loadRzp = () => new Promise<void>((res, rej) => {
  if (window.Razorpay) return res();
  const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => res(); s.onerror = () => rej(new Error("Could not load the payment window. Check your connection."));
  document.head.appendChild(s);
});

/** The browser sends only a coupon code. Prices, discount and payment verification all happen server-side. */
export async function payForCart(couponCode: string | null): Promise<"paid" | "cancelled"> {
  const { data, error } = await supabase.functions.invoke("create-order", { body: { couponCode } });
  if (error || !data || data.error) {
    let msg = data?.error as string | undefined;
    if (!msg && error && "context" in error) { try { msg = (await (error as { context: Response }).context.json()).error; } catch { /* ignore */ } }
    throw new Error(msg ?? "Could not start payment.");
  }
  await loadRzp();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: data.keyId, amount: data.amount, currency: "INR", order_id: data.razorpayOrderId, name: "Little Leaf", description: `Order ${data.orderNumber}`, prefill: data.prefill,
      theme: { color: "#C8F29A" },
      handler: async (r: Record<string, string>) => {
        const v = await supabase.functions.invoke("verify-payment", { body: r });
        if (v.error || v.data?.status !== "paid") return reject(new Error("We couldn't confirm your payment yet. If money was debited, your files will unlock shortly."));
        resolve("paid");
      },
      modal: { ondismiss: () => resolve("cancelled") },
    });
    rzp.on("payment.failed", () => reject(new Error("Payment failed. You have not been charged for this order.")));
    rzp.open();
  });
}

/** Buy Now: pays for a single product immediately, leaving the rest of the cart untouched. */
export async function payForProduct(productId: string): Promise<"paid" | "cancelled"> {
  const { data: cart, error: cErr } = await supabase.from("cart_items").select("product_id");
  if (cErr) throw new Error("Couldn't read your cart.");
  const already = (cart ?? []).some((c) => c.product_id === productId);
  if (!already) {
    const { error: addErr } = await supabase.from("cart_items").insert({ product_id: productId });
    if (addErr) throw new Error(addErr.code === "23505" ? "You already own this product." : "Couldn't start checkout. Please try again.");
  }
  try {
    const r = await payForCart(null);
    if (r !== "paid" && !already) await supabase.from("cart_items").delete().eq("user_id", (await supabase.auth.getUser()).data.user?.id).eq("product_id", productId).then(() => undefined, () => undefined);
    return r;
  } catch (e) {
    if (!already) await supabase.from("cart_items").delete().eq("user_id", (await supabase.auth.getUser()).data.user?.id).eq("product_id", productId).then(() => undefined, () => undefined);
    throw e;
  }
}
