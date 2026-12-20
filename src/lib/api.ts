import { supabase } from "./supabase";
import type { BrandSettings, OrderRow, OrderStatus, PreviewImage, Product, ProductStatus, StoreSettings } from "./types";

type Res<T> = { data: T | null; error: { message: string } | null };
const must = <T,>(r: Res<T>): T => { if (r.error) throw new Error(r.error.message); return r.data as T; };

export const listProducts = async () => must<Product[]>(await supabase.from("products").select("*").order("created_at", { ascending: false }));
export const searchProducts = async (q: string) => must<Product[]>(await supabase.rpc("search_products", { p_query: q }));
export const listCategories = async () => must<{ id: string; name: string }[]>(await supabase.from("categories").select("id,name").order("sort_order"));

const ext = (t: string) => (t === "image/png" ? "png" : t === "image/jpeg" ? "jpg" : "webp");
async function upload(bucket: string, path: string, body: Blob | File) {
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: body.type || undefined, cacheControl: "31536000", upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);
}
const publicUrl = (bucket: string, path: string) => supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
const removeQuiet = (bucket: string, path?: string | null) => (path ? supabase.storage.from(bucket).remove([path]).then(() => undefined, () => undefined) : Promise.resolve());

export interface ProductInput { name: string; description: string; category: string; price: number; original_price: number | null; file_format: string; status: ProductStatus; }
export interface ProductExtras { existing?: Product; image?: Blob | null; removeImage?: boolean; file?: File | null; previews?: { keep: PreviewImage[]; add: File[]; removePaths: string[] }; onProgress?: (pct: number) => void; }
const totalBytes = (blobs: (Blob | File)[]) => blobs.reduce((n, b) => n + Math.max(b.size, 1), 0);
/** Uploads several blobs sequentially while reporting combined progress. */
async function uploadMany(bucket: string, mkPath: (i: number, b: Blob | File) => string, blobs: (Blob | File)[], onProgress?: (pct: number) => void) {
  const done: { url?: string; path: string }[] = []; let sent = 0;
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i], path = mkPath(i, b);
    const { error } = await supabase.storage.from(bucket).upload(path, b, { contentType: b.type || undefined, cacheControl: "31536000", upsert: false });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    done.push(bucket === "product-images" ? { url: publicUrl(bucket, path), path } : { path });
    sent += Math.max(b.size, 1); onProgress?.(Math.round((sent / totalBytes(blobs)) * 100));
  }
  return done;
}
export async function saveProduct(input: ProductInput, o: ProductExtras = {}) {
  const id = o.existing?.id ?? crypto.randomUUID();
  const patch: Record<string, unknown> = { ...input };
  let newImg: string | undefined; const newPreviews: string[] = []; let newFile: string | undefined;
  const step = (pct: number) => o.onProgress?.(Math.min(99, Math.round(pct)));
  try {
    if (o.image) { newImg = `${id}/${Date.now()}.${ext(o.image.type)}`; await upload("product-images", newImg, o.image); patch.image_path = newImg; patch.image_url = publicUrl("product-images", newImg); }
    else if (o.removeImage) { patch.image_path = null; patch.image_url = null; }
    if (o.previews && (o.previews.add.length || o.previews.removePaths.length)) {
      const added = await uploadMany("product-images", (i, b) => `${id}/prev-${Date.now()}-${i}.${ext(b.type)}`, o.previews.add, (p) => step(p * 0.6));
      newPreviews.push(...added.map((a) => a.path));
      const removedSet = new Set(o.previews.removePaths);
      patch.preview_images = [...o.previews.keep, ...added].filter((p) => !removedSet.has(p.path));
    }
    if (o.file) { newFile = `${id}/${Date.now()}-${o.file.name.replace(/[^\w.\-]+/g, "_")}`; await upload("product-files", newFile, o.file); patch.digital_file_path = newFile; }
    step(90);
    const q = o.existing ? supabase.from("products").update(patch).eq("id", id) : supabase.from("products").insert({ id, ...patch });
    const saved = must<Product>(await q.select().single());
    if (o.image || o.removeImage) await removeQuiet("product-images", o.existing?.image_path);
    if (o.file) await removeQuiet("product-files", o.existing?.digital_file_path);
    if (o.previews) for (const p of o.previews.removePaths) await removeQuiet("product-images", p);
    o.onProgress?.(100);
    return saved;
  } catch (e) {                                   // never leave orphans; existing product row is untouched on failure
    await removeQuiet("product-images", newImg); for (const p of newPreviews) await removeQuiet("product-images", p); await removeQuiet("product-files", newFile); throw e;
  }
}
export const setProductStatus = async (id: string, status: ProductStatus) => must<Product>(await supabase.from("products").update({ status }).eq("id", id).select().single());
export async function deleteProduct(p: Product) {
  must(await supabase.from("products").delete().eq("id", p.id).select("id"));
  await removeQuiet("product-images", p.image_path); await removeQuiet("product-files", p.digital_file_path);
}

export const getBrand = async () => must<BrandSettings>(await supabase.from("brand_settings").select("*").eq("id", 1).single());
export const getStore = async () => must<StoreSettings>(await supabase.from("store_settings").select("*").eq("id", 1).single());
export async function saveBrand(patch: Partial<BrandSettings>, logo?: Blob | null, old?: string | null) {
  const p: Record<string, unknown> = { ...patch }; let np: string | undefined;
  try {
    if (logo) { np = `logo/${Date.now()}.${ext(logo.type)}`; await upload("brand-assets", np, logo); p.brand_logo_path = np; p.brand_logo_url = publicUrl("brand-assets", np); }
    const saved = must<BrandSettings>(await supabase.from("brand_settings").update(p).eq("id", 1).select().single());
    if (logo) await removeQuiet("brand-assets", old);
    return saved;
  } catch (e) { await removeQuiet("brand-assets", np); throw e; }
}
export const saveStore = async (patch: Partial<StoreSettings>) => must<StoreSettings>(await supabase.from("store_settings").update(patch).eq("id", 1).select().single());

const statusMap: Record<string, OrderStatus> = { paid: "Paid", pending: "Pending", failed: "Failed", refunded: "Refunded" };
interface OrderDb { id: string; order_number: string | null; customer_id: string; total_amount: number; payment_status: string; created_at: string; order_items: { product_name: string }[]; }
export async function listOrders(all: boolean): Promise<OrderRow[]> {
  const rows = must<OrderDb[]>(await supabase.from("orders").select("id,order_number,customer_id,total_amount,payment_status,created_at,order_items(product_name)").order("created_at", { ascending: false }).limit(200));
  let names: Record<string, string> = {};
  if (all && rows.length) {
    const ids = [...new Set(rows.map((r) => r.customer_id))];
    names = Object.fromEntries(must<{ id: string; full_name: string; email: string }[]>(await supabase.from("profiles").select("id,full_name,email").in("id", ids)).map((p) => [p.id, p.full_name || p.email]));
  }
  return rows.map((r) => ({ id: r.order_number ?? r.id.slice(0, 8), customer: names[r.customer_id] ?? "", product: r.order_items.map((i) => i.product_name).join(", "),
    amount: Number(r.total_amount), date: new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }), status: statusMap[r.payment_status] ?? "Pending" }));
}
export const ownerStats = async () => must<{ revenue: number; paid_orders: number; products: number; published_products: number; customers: number; best_sellers: { name: string; sales: number; revenue: number }[] }>(await supabase.rpc("owner_stats"));
export const revenueSeries = async (range: string) => must<{ label: string; revenue: number }[]>(await supabase.rpc("revenue_series", { p_range: range }));
export const listCustomers = async () => must<{ id: string; full_name: string; email: string; created_at: string }[]>(await supabase.from("profiles").select("id,full_name,email,created_at").order("created_at", { ascending: false }).limit(200));
export const myAccess = async () => must<{ product_id: string; download_count: number; products: Product }[]>((await supabase.from("digital_product_access").select("product_id,download_count,products(*)").is("revoked_at", null).order("granted_at", { ascending: false })) as unknown as Res<{ product_id: string; download_count: number; products: Product }[]>);
export const myMessages = async () => must<{ id: string; title: string; body: string; created_at: string; is_read: boolean }[]>(await supabase.from("customer_messages").select("*").order("created_at", { ascending: false }).limit(30));
export const markMessagesRead = async () => { await supabase.from("customer_messages").update({ is_read: true }).eq("is_read", false); };

export interface Note { t: string; s: string; time: string; unread: boolean }
const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export async function myNotes(owner: boolean): Promise<Note[]> {
  if (owner) return must<{ title: string; body: string | null; created_at: string; is_read: boolean }[]>(await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(20))
    .map((n) => ({ t: n.title, s: n.body ?? "", time: when(n.created_at), unread: !n.is_read }));
  return (await myMessages()).map((n) => ({ t: n.title, s: n.body, time: when(n.created_at), unread: !n.is_read }));
}
export async function readAllNotes(owner: boolean) { if (owner) await supabase.from("notifications").update({ is_read: true }).eq("is_read", false); else await markMessagesRead(); }
