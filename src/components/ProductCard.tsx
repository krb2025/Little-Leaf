import { Eye, EyeOff, Heart, IndianRupee, Loader2, Pencil, ShoppingBag, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import type { Product } from "../lib/types";
import { formatINR } from "../lib/currency";
import ProductImage from "./ProductImage";
import { useApp } from "./AppContext";

interface Props { p: Product; mode?: "customer" | "owner"; onToggleStatus?: (p: Product) => void; onEdit?: (p: Product) => void; onDelete?: (p: Product) => void; }
export default function ProductCard({ p, mode = "customer", onToggleStatus, onEdit, onDelete }: Props) {
  const { wish, cart, toggleWish, addCart, quick, toast } = useApp();
  const liked = wish.includes(p.id), inCart = cart.includes(p.id);
  const [buying, setBuying] = useState(false);
  const buyNow = async () => {
    if (buying) return; setBuying(true);
    try { const { payForProduct } = await import("../lib/checkout");
      const r = await payForProduct(p.id);
      toast(r === "paid" ? "Payment successful! Your file is in My Downloads." : "Payment cancelled — nothing was charged.");
    } catch (e) { toast((e as Error).message); } finally { setBuying(false); }
  };
  const off = p.original_price && p.original_price > p.price ? Math.round((1 - p.price / p.original_price) * 100) : 0;
  return (
    <motion.article layout className="card card-hover flex flex-col overflow-hidden">
      <div className="relative aspect-[4/3] border-b-2 border-ink bg-cream">
        <ProductImage src={p.image_url} alt={p.name} />
        {off > 0 && <span className="chip absolute left-2 top-2 bg-leaf">{off}% off</span>}
        {mode === "customer" && (
          <motion.button whileTap={{ scale: 1.35 }} onClick={() => toggleWish(p)} aria-pressed={liked} aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
            className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-white hover:bg-leaf-light">
            <Heart size={18} fill={liked ? "#F0707E" : "none"} stroke="#202020" /></motion.button>)}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <span className="chip w-fit bg-leaf-light">{p.category}</span>
        <h3 className="text-sm font-extrabold leading-snug">{p.name}</h3>
        <p className="flex items-baseline gap-2"><span className="text-base font-extrabold">{formatINR(p.price)}</span>
          {off > 0 && <s className="text-xs font-semibold text-text/50">{formatINR(p.original_price)}</s>}
          {mode === "owner" && <span className={`chip ml-auto ${p.status === "published" ? "bg-leaf" : "bg-white"}`}>{p.status}</span>}</p>
        <div className="mt-auto flex gap-2 pt-1">
          <button className="btn-ghost flex-1 !px-2" onClick={() => quick(p)}><Eye size={15} />View</button>
          {mode === "owner" ? <>
            <button className="btn-ghost !px-2.5" onClick={() => onEdit?.(p)} aria-label={`Edit ${p.name}`}><Pencil size={15} /></button>
            <button className="btn-ghost !px-2.5" onClick={() => onToggleStatus?.(p)} aria-label={p.status === "published" ? "Unpublish" : "Publish"}>{p.status === "published" ? <EyeOff size={15} /> : <Eye size={15} />}</button>
            <button className="btn-ghost !px-2.5" onClick={() => onDelete?.(p)} aria-label={`Delete ${p.name}`}><Trash2 size={15} /></button></>
            : <>
              <button className="btn-ghost !px-2.5" aria-label={`Buy ${p.name} now`} disabled={buying} onClick={buyNow}>{buying ? <Loader2 size={15} className="animate-spin" /> : <IndianRupee size={15} />}</button>
              <button className="btn-primary flex-1 !px-2" disabled={inCart} onClick={() => addCart(p)}><ShoppingBag size={15} />{inCart ? "In cart" : "Add"}</button></>}
        </div>
      </div>
    </motion.article>);
}
