import { FormEvent, useEffect, useMemo, useState } from "react";
import { ImagePlus, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { Modal, useApp } from "../components/AppContext";
import ImageCropperModal, { ACCEPT, validateImage } from "../components/ImageCropperModal";
import ProductCard from "../components/ProductCard";
import ProductImage from "../components/ProductImage";
import LeafMascot from "../components/LeafMascot";
import { Section } from "../components/Bits";
import { deleteProduct, listCategories, listProducts, saveProduct, setProductStatus } from "../lib/api";
import { useAsync } from "../lib/hooks";
import type { Product, ProductStatus } from "../lib/types";

const MAX_FILE_MB = 100;
function ProductForm({ open, product, categories, onClose, onSaved }: { open: boolean; product: Product | null; categories: string[]; onClose: () => void; onSaved: (p: Product) => void }) {
  const { toast } = useApp();
  const [f, setF] = useState({ name: "", description: "", category: categories[0] ?? "", price: "", original: "", format: "", status: "draft" as ProductStatus });
  const [img, setImg] = useState<Blob | null>(null); const [preview, setPreview] = useState<string | null>(null); const [removeImg, setRemoveImg] = useState(false);
  const [crop, setCrop] = useState<File | null>(null); const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { if (!open) return; setErr(""); setImg(null); setFile(null); setRemoveImg(false); setPreview(product?.image_url ?? null);
    setF({ name: product?.name ?? "", description: product?.description ?? "", category: product?.category ?? categories[0] ?? "", price: product ? String(product.price) : "", original: product?.original_price ? String(product.original_price) : "", format: product?.file_format ?? "", status: product?.status ?? "draft" }); }, [open, product, categories]);
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const pick = (file: File | undefined) => { if (!file) return; const m = validateImage(file); if (m) return setErr(m); setErr(""); setCrop(file); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    const price = Number(f.price), orig = f.original.trim() ? Number(f.original) : null;
    if (f.name.trim().length < 2) return setErr("Please enter a product name.");
    if (!(price > 0)) return setErr("Selling price must be greater than ₹0.");
    if (orig !== null && !(orig > price)) return setErr("Original price must be higher than the selling price (or leave it empty).");
    if (f.description.length > 5000) return setErr("Description is too long (max 5000 characters).");
    if (file && file.size > MAX_FILE_MB * 1024 * 1024) return setErr(`Digital file must be under ${MAX_FILE_MB} MB.`);
    if (f.status === "published" && !img && !(preview && !removeImg)) return setErr("Add a cover image before publishing.");
    setBusy(true);
    try {
      const saved = await saveProduct({ name: f.name.trim(), description: f.description.trim(), category: f.category, price, original_price: orig, file_format: f.format.trim(), status: f.status },
        { existing: product ?? undefined, image: img, removeImage: removeImg && !img, file });
      toast(product ? "Product updated" : "Product added"); onSaved(saved); onClose();
    } catch (x) { setErr((x as Error).message); toast("Couldn't save the product. Nothing was changed."); } finally { setBusy(false); }
  };
  return (<>
    <Modal open={open} onClose={() => !busy && onClose()} title={product ? "Edit product" : "Add new product"}>
      <form onSubmit={submit} className="space-y-3">
        <div className="flex items-center gap-3"><div className="card h-24 w-32 shrink-0 overflow-hidden bg-cream"><ProductImage src={removeImg ? null : preview} alt="Cover preview" /></div>
          <div className="space-y-2"><label className="btn-ghost cursor-pointer"><ImagePlus size={16} />{preview && !removeImg ? "Replace image" : "Upload image"}
            <input type="file" accept={ACCEPT.join(",")} className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
            {preview && !removeImg && <button type="button" className="btn-ghost !min-h-[36px] text-xs" onClick={() => { setRemoveImg(true); setImg(null); }}><Trash2 size={14} />Remove</button>}</div></div>
        <input className="input" placeholder="Product name" value={f.name} onChange={set("name")} maxLength={160} required />
        <textarea className="input !py-2" rows={4} placeholder="Description" value={f.description} onChange={set("description")} maxLength={5000} />
        <div className="grid grid-cols-2 gap-2"><select className="input" value={f.category} onChange={set("category")} aria-label="Category">{categories.map((c) => <option key={c}>{c}</option>)}</select>
          <input className="input" placeholder="File format, e.g. PDF" value={f.format} onChange={set("format")} /></div>
        <div className="grid grid-cols-2 gap-2"><input className="input" type="number" min="1" step="0.01" placeholder="Selling price (₹)" value={f.price} onChange={set("price")} required />
          <input className="input" type="number" min="1" step="0.01" placeholder="Original price (₹), optional" value={f.original} onChange={set("original")} /></div>
        <label className="block text-xs font-bold">Digital file (private — only buyers can download){product?.digital_file_path && !file ? " · a file is already uploaded" : ""}
          <input type="file" className="input !py-2 mt-1" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <select className="input" value={f.status} onChange={set("status")} aria-label="Status"><option value="draft">Draft (hidden)</option><option value="published">Published</option><option value="archived">Archived (hidden)</option></select>
        {err && <p role="alert" className="text-sm font-bold text-[#B3261E]">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}{busy ? "Saving…" : "Save product"}</button>
      </form></Modal>
    <ImageCropperModal file={crop} onCancel={() => setCrop(null)} onDone={(b) => { setImg(b); setRemoveImg(false); setPreview(URL.createObjectURL(b)); setCrop(null); }} />
  </>);
}

export default function ProductsPage({ q, openAdd, onAddHandled }: { q: string; openAdd: boolean; onAddHandled: () => void }) {
  const { toast, register } = useApp();
  const prods = useAsync(listProducts, []); const cats = useAsync(listCategories, []);
  const [edit, setEdit] = useState<Product | null>(null); const [form, setForm] = useState(false); const [del, setDel] = useState<Product | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { if (openAdd) { setEdit(null); setForm(true); onAddHandled(); } }, [openAdd, onAddHandled]);
  useEffect(() => { if (prods.data) register(prods.data); }, [prods.data, register]);
  const ql = q.toLowerCase();
  const shown = useMemo(() => (prods.data ?? []).filter((p) => !ql || `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(ql)), [prods.data, ql]);
  const upsert = (p: Product) => prods.setData((d) => (d ? (d.some((x) => x.id === p.id) ? d.map((x) => (x.id === p.id ? p : x)) : [p, ...d]) : [p]));
  const toggle = async (p: Product) => { try { upsert(await setProductStatus(p.id, p.status === "published" ? "draft" : "published")); toast(p.status === "published" ? "Product unpublished" : "Product published"); } catch { toast("Couldn't change the status."); } };
  const remove = async () => { if (!del) return; setBusy(true); try { await deleteProduct(del); prods.setData((d) => (d ?? []).filter((x) => x.id !== del.id)); toast("Product deleted"); setDel(null); } catch { toast("Couldn't delete the product."); } finally { setBusy(false); } };
  return (
    <Section title={`Products${prods.data ? ` (${shown.length})` : ""}`} action={<button className="btn-primary" onClick={() => { setEdit(null); setForm(true); }}><Plus size={16} />Add product</button>}>
      {prods.loading ? <p className="card p-6 text-center font-bold">Loading products…</p>
        : prods.error ? <div className="card p-6 text-center"><p className="font-bold">Couldn't load products: {prods.error}</p><button className="btn-primary mt-3" onClick={prods.reload}>Try again</button></div>
        : !prods.data?.length ? <div className="card flex flex-col items-center gap-2 p-8 text-center"><LeafMascot size={100} /><p className="font-extrabold">No products yet</p><button className="btn-primary" onClick={() => setForm(true)}><Plus size={16} />Add your first product</button></div>
        : !shown.length ? <p className="card p-6 text-center font-bold">No products match “{q}”.</p>
        : <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{shown.map((p) => <ProductCard key={p.id} p={p} mode="owner" onToggleStatus={toggle} onEdit={(x) => { setEdit(x); setForm(true); }} onDelete={setDel} />)}</div>}
      <ProductForm open={form} product={edit} categories={(cats.data ?? []).map((c) => c.name)} onClose={() => setForm(false)} onSaved={upsert} />
      <Modal open={!!del} onClose={() => setDel(null)} title="Delete product?">
        <p className="mb-4 text-sm font-medium">“{del?.name}” and its files will be permanently removed. Past orders keep their record.</p>
        <div className="flex gap-2"><button className="btn-ghost flex-1" onClick={() => setDel(null)}>Cancel</button><button className="btn-primary flex-1 !bg-[#F7C9D4]" disabled={busy} onClick={remove}>{busy && <Loader2 size={16} className="animate-spin" />}Delete</button></div></Modal>
    </Section>);
}
