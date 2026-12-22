import { admin, cors, getUser, json, rateLimited } from "../_shared/lib.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  try {
    const user = await getUser(req);
    if (!user) return json(req, { error: "Please sign in." }, 401);
    if (rateLimited(`dl:${user.id}`, 20)) return json(req, { error: "Too many requests" }, 429);
    const { productId } = await req.json();
    const db = admin();
    const { data: access } = await db.from("digital_product_access").select("id,download_count")
      .eq("user_id", user.id).eq("product_id", productId).is("revoked_at", null).maybeSingle();
    if (!access) return json(req, { error: "You haven't purchased this product." }, 403);
    const [{ data: s }, { data: p }] = await Promise.all([
      db.from("store_settings").select("download_limit,signed_url_seconds").eq("id", 1).single(),
      db.from("products").select("name,digital_file_path").eq("id", productId).single()]);
    if (!p?.digital_file_path) return json(req, { error: "This product's file is not available yet. Please contact support." }, 404);
    if (s!.download_limit > 0 && access.download_count >= s!.download_limit) return json(req, { error: "Download limit reached. Please contact support." }, 403);
    const fileName = p.digital_file_path.split("/").pop();
    const { data: signed, error } = await db.storage.from("product-files").createSignedUrl(p.digital_file_path, s!.signed_url_seconds, { download: fileName });
    if (error) { console.error(error); return json(req, { error: "File unavailable" }, 500); }
    await db.from("digital_product_access").update({ download_count: access.download_count + 1, last_download_at: new Date().toISOString() }).eq("id", access.id);
    return json(req, { url: signed.signedUrl });
  } catch (e) { console.error(e); return json(req, { error: "Something went wrong" }, 500); }
});

// deployed via Bolt
