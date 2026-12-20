import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Heart, IndianRupee, Loader2, ShoppingBag, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { formatINR } from "../lib/currency";
import type { Product } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import ProductImage from "./ProductImage";
import { payForCart, payForProduct } from "../lib/checkout";

interface Ctx { toast: (m: string) => void; wish: string[]; cart: string[]; viewed: string[]; known: Record<string, Product>; register: (p: Product[]) => void;
  toggleWish: (p: Product) => void; addCart: (p: Product) => void; removeCart: (id: string) => void; quick: (p: Product) => void; openCart: () => void; reloadLists: () => void; }
const C = createContext<Ctx>(null!);
export const useApp = () => useContext(C);
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => { if (!open) return; const h = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [open, onClose]);
  return (
    <AnimatePresence>{open && (
      <motion.div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-3 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} initial={{ y: 40, scale: .96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 40, opacity: 0 }}
          className="card max-h-[92vh] w-full max-w-lg overflow-y-auto p-5 shadow-[4px_4px_0_#202020]">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-extrabold">{title}</h2>
            <button className="btn-ghost !min-h-[40px] !px-2" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
          {children}
        </motion.div>
      </motion.div>)}</AnimatePresence>
  );
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, role } = useAuth();
  const [toasts, setToasts] = useState<{ id: number; m: string }[]>([]);
  const [wish, setWish] = useState<string[]>([]); const [cart, setCart] = useState<string[]>([]); const [viewed, setViewed] = useState<string[]>([]);
  const [known, setKnown] = useState<Record<string, Product>>({});
  const [qv, setQv] = useState<Product | null>(null); const [qvImg, setQvImg] = useState(0); const [cartOpen, setCartOpen] = useState(false);
  const [summary, setSummary] = useState<{ subtotal: number; discount: number; total: number; error: string | null; offer_code: string | null } | null>(null);
  const [code, setCode] = useState(""); const [busy, setBusy] = useState(false);
  const toast = useCallback((m: string) => { const id = Date.now() + Math.random(); setToasts((t) => [...t, { id, m }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200); }, []);
  const register = useCallback((ps: Product[]) => setKnown((k) => ({ ...k, ...Object.fromEntries(ps.map((p) => [p.id, p])) })), []);

  const reloadLists = useCallback(async () => {
    if (!user || role !== "customer") { setWish([]); setCart([]); return; }
    const [w, c] = await Promise.all([supabase.from("wishlists").select("product_id"), supabase.from("cart_items").select("product_id")]);
    setWish((w.data ?? []).map((r) => r.product_id)); setCart((c.data ?? []).map((r) => r.product_id));
  }, [user, role]);
  useEffect(() => { reloadLists(); }, [reloadLists]);

  // Cart/wishlist are written to the database first; the UI updates only after the write succeeds.
  const toggleWish = async (p: Product) => {
    if (!user) return toast("Please log in first.");
    const has = wish.includes(p.id);
    const { error } = has ? await supabase.from("wishlists").delete().eq("user_id", user.id).eq("product_id", p.id) : await supabase.from("wishlists").insert({ user_id: user.id, product_id: p.id });
    if (error) return toast("Couldn't update your wishlist. Please try again.");
    setWish(has ? wish.filter((i) => i !== p.id) : [...wish, p.id]); register([p]); toast(has ? `Removed “${p.name}” from wishlist` : `Saved “${p.name}” to wishlist`);
  };
  const addCart = async (p: Product) => {
    if (!user) return toast("Please log in first.");
    if (cart.includes(p.id)) return toast("Already in your cart — digital items are one per order");
    const { error } = await supabase.from("cart_items").insert({ user_id: user.id, product_id: p.id });
    if (error) return toast(error.code === "23505" ? "Already in your cart" : "Couldn't add to cart. Please try again.");
    setCart([...cart, p.id]); register([p]); toast(`Added “${p.name}” to cart`);
  };
  const removeCart = async (id: string) => {
    if (!user) return; const { error } = await supabase.from("cart_items").delete().eq("user_id", user.id).eq("product_id", id);
    if (error) return toast("Couldn't remove the item."); setCart(cart.filter((i) => i !== id));
  };
  const quick = (p: Product) => { setQv(p); setQvImg(0); register([p]); setViewed((v) => [p.id, ...v.filter((i) => i !== p.id)].slice(0, 12)); };

  const loadSummary = useCallback(async (c: string) => {
    const { data, error } = await supabase.rpc("cart_summary", { p_code: c || null });
    if (!error) setSummary(data);
  }, []);
  useEffect(() => { if (cartOpen) loadSummary(code); /* eslint-disable-next-line */ }, [cartOpen, cart.length]);

  const items = cart.map((id) => known[id]).filter(Boolean);
  const gallery = useMemo(() => (qv ? [qv.image_url, ...(qv.preview_images ?? []).map((p) => p.url)].filter((x): x is string => !!x) : []), [qv]);
  const off = qv?.original_price && qv.original_price > qv.price ? Math.round((1 - qv.price / qv.original_price) * 100) : 0;
  const checkout = async () => {
    setBusy(true);
    try { const r = await payForCart(code || null); if (r === "paid") { toast("Payment successful! Your files are in My Downloads."); setCartOpen(false); reloadLists(); } else if (r === "cancelled") toast("Payment cancelled — your cart is saved."); }
    catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };
  const buyNow = async (p: Product) => {
    if (busy) return; setBusy(true);
    try { const r = await payForProduct(p.id); if (r === "paid") { toast("Payment successful! Your file is in My Downloads."); setQv(null); reloadLists(); } else toast("Payment cancelled — nothing was charged."); }
    catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <C.Provider value={{ toast, wish, cart, viewed, known, register, toggleWish, addCart, removeCart, quick, openCart: () => setCartOpen(true), reloadLists }}>
      {children}
      <Modal open={!!qv} onClose={() => setQv(null)} title={qv?.name ?? ""}>
        {qv && <div className="space-y-4">
          <div className="card aspect-[4/3] overflow-hidden bg-cream"><ProductImage src={gallery[qvImg] ?? qv.image_url} alt={qv.name} /></div>
          {gallery.length > 1 && <div className="flex flex-wrap gap-2">
            {gallery.map((g, i) => <button key={i} onClick={() => setQvImg(i)} aria-label={`Show image ${i + 1} of ${qv.name}`} aria-pressed={qvImg === i}
              className={`h-14 w-16 overflow-hidden rounded-lg border-2 transition ${qvImg === i ? "border-ink bg-leaf" : "border-ink/40 hover:border-ink"}`}><ProductImage src={g} alt="" /></button>)}
          </div>}
          <div className="flex flex-wrap items-center gap-2"><span className="chip bg-leaf-light">{qv.category}</span>
            <span className="text-xl font-extrabold">{formatINR(qv.price)}</span>
            {off > 0 && <><s className="text-sm font-semibold text-text/50">{formatINR(qv.original_price)}</s><span className="chip bg-leaf">{off}% off</span></>}
            {qv.file_format && <span className="chip bg-white">{qv.file_format}</span>}
            {role !== "customer" && <span className="chip bg-[#FFE9A8]">{qv.status === "published" ? "Live preview" : "Not published yet"}</span>}</div>
          <p className="whitespace-pre-line text-sm text-text/80">{qv.description || "No description yet."}</p>
          {role === "customer" && <>
            <button className="btn-primary w-full" disabled={busy} onClick={() => buyNow(qv)}>{busy ? <Loader2 size={16} className="animate-spin" /> : <IndianRupee size={16} />}{busy ? "Opening payment…" : `Buy Now · ${formatINR(qv.price)}`}</button>
            <div className="flex gap-2"><button className="btn-primary flex-1" disabled={cart.includes(qv.id)} onClick={() => addCart(qv)}><ShoppingBag size={16} />{cart.includes(qv.id) ? "In cart" : "Add to cart"}</button>
              <button className="btn-ghost" onClick={() => toggleWish(qv)} aria-label={wish.includes(qv.id) ? "Remove from wishlist" : "Add to wishlist"}><Heart size={16} fill={wish.includes(qv.id) ? "#F0707E" : "none"} /></button></div>
          </>}
        </div>}
      </Modal>
      <Modal open={cartOpen} onClose={() => setCartOpen(false)} title={`Your cart (${cart.length})`}>
        {cart.length === 0 ? <p className="py-6 text-center text-sm font-semibold">Your cart is empty — add a little creation!</p> : <div className="space-y-3">
          {items.map((p) => <div key={p.id} className="card flex items-center gap-3 p-2"><div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg border-2 border-ink"><ProductImage src={p.image_url} alt={p.name} /></div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{p.name}</p><p className="text-xs">{formatINR(p.price)}</p></div>
            <button className="btn-ghost !min-h-[40px] !px-2" onClick={() => removeCart(p.id)} aria-label={`Remove ${p.name}`}><X size={16} /></button></div>)}
          <div className="flex gap-2"><input className="input uppercase" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} />
            <button className="btn-ghost" onClick={() => loadSummary(code)}>Apply</button></div>
          {summary?.error && <p role="alert" className="text-sm font-bold text-[#B3261E]">{summary.error}</p>}
          {summary && <div className="space-y-1 border-t-2 border-ink pt-3 text-sm font-bold"><div className="flex justify-between"><span>Subtotal</span><span>{formatINR(summary.subtotal)}</span></div>
            {summary.discount > 0 && <div className="flex justify-between"><span>Coupon {summary.offer_code}</span><span>− {formatINR(summary.discount)}</span></div>}
            <div className="flex justify-between text-base font-extrabold"><span>Total</span><span>{formatINR(summary.total)}</span></div></div>}
          <button className="btn-primary w-full" disabled={busy} onClick={checkout}>{busy && <Loader2 size={16} className="animate-spin" />}Pay securely with Razorpay</button></div>}
      </Modal>
      <div className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[min(92vw,22rem)] flex-col gap-2" aria-live="polite">
        <AnimatePresence>{toasts.map((t) => (
          <motion.div key={t.id} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} className="card pointer-events-auto flex items-center gap-2 bg-leaf px-3 py-2.5 text-sm font-bold shadow-[3px_3px_0_#202020]">
            <CheckCircle2 size={18} className="shrink-0" />{t.m}</motion.div>))}</AnimatePresence>
      </div>
    </C.Provider>
  );
}
