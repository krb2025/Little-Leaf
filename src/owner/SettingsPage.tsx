import { FormEvent, useEffect, useState } from "react";
import { ImagePlus, Loader2, Save } from "lucide-react";
import { Section } from "../components/Bits";
import { useApp } from "../components/AppContext";
import ImageCropperModal, { ACCEPT, validateImage } from "../components/ImageCropperModal";
import { getBrand, getStore, saveBrand, saveStore } from "../lib/api";
import { useAsync } from "../lib/hooks";
import type { BrandSettings, StoreSettings } from "../lib/types";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/; const PHONE = /^[+\d][\d\s\-()]{6,18}$/;
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="block text-xs font-bold">{label}<div className="mt-1">{children}</div></label>;

export default function SettingsPage() {
  const { toast } = useApp();
  const brand = useAsync(getBrand, []); const store = useAsync(getStore, []);
  const [b, setB] = useState<BrandSettings | null>(null); const [s, setS] = useState<StoreSettings | null>(null);
  const [logo, setLogo] = useState<Blob | null>(null); const [logoPrev, setLogoPrev] = useState<string | null>(null); const [crop, setCrop] = useState<File | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { if (brand.data) { setB(brand.data); setLogoPrev(brand.data.brand_logo_url); } }, [brand.data]);
  useEffect(() => { if (store.data) setS(store.data); }, [store.data]);
  if (brand.loading || store.loading) return <p className="card p-6 text-center font-bold">Loading settings…</p>;
  if (brand.error || store.error || !b || !s) return <div className="card p-6 text-center"><p className="font-bold">Couldn't load settings: {brand.error || store.error}</p><button className="btn-primary mt-3" onClick={() => { brand.reload(); store.reload(); }}>Try again</button></div>;
  const sb = (k: keyof BrandSettings) => (e: { target: { value: string } }) => setB({ ...b, [k]: e.target.value });
  const ss = (k: keyof StoreSettings) => (e: { target: { value: string } }) => setS({ ...s, [k]: e.target.value });

  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (b.brand_name.trim().length < 2) return setErr("Brand name is required.");
    for (const [l, v] of [["Brand email", b.brand_email], ["Support email", b.support_email]] as const) if (v && !EMAIL.test(v)) return setErr(`${l} doesn't look like a valid email.`);
    if (b.phone_number && !PHONE.test(b.phone_number)) return setErr("Enter a valid phone number, e.g. +91 98765 43210.");
    if (!(Number(s.download_limit) >= 0) || !(Number(s.signed_url_seconds) >= 10 && Number(s.signed_url_seconds) <= 600)) return setErr("Download link expiry must be 10–600 seconds and the download limit 0 or more.");
    setBusy(true);
    try {
      const { id, updated_at, brand_logo_url, brand_logo_path, ...bp } = b; void id; void updated_at; void brand_logo_url;
      const nb = await saveBrand({ ...bp, brand_name: b.brand_name.trim() }, logo, brand_logo_path);
      const { id: i2, updated_at: u2, currency, ...sp } = s; void i2; void u2; void currency;
      const ns = await saveStore({ ...sp, download_limit: Number(s.download_limit), signed_url_seconds: Number(s.signed_url_seconds) });
      setB(nb); setS(ns); setLogo(null); setLogoPrev(nb.brand_logo_url); toast("Settings saved");
    } catch (x) { setErr((x as Error).message); toast("Couldn't save settings. Please try again."); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={save} className="space-y-6">
      <Section title="Brand details"><div className="card space-y-3 p-4">
        <div className="flex items-center gap-3"><div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border-2 border-ink bg-mint">{logoPrev ? <img src={logoPrev} alt="Brand logo" className="h-full w-full object-cover" /> : <span className="text-xs font-bold">No logo</span>}</div>
          <label className="btn-ghost cursor-pointer"><ImagePlus size={16} />{logoPrev ? "Replace logo" : "Upload logo (optional)"}<input type="file" accept={ACCEPT.join(",")} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const m = validateImage(f); if (m) return setErr(m); setCrop(f); }} /></label></div>
        <Field label="Brand name"><input className="input" value={b.brand_name} onChange={sb("brand_name")} maxLength={80} required /></Field>
        <Field label="Tagline"><input className="input" value={b.tagline} onChange={sb("tagline")} maxLength={160} /></Field>
        <Field label="Brand description"><textarea className="input !py-2" rows={5} value={b.brand_description} onChange={sb("brand_description")} maxLength={1500} /></Field>
        <Field label="Brand email"><input className="input" type="email" value={b.brand_email} onChange={sb("brand_email")} /></Field></div></Section>
      <Section title="Contact information"><div className="card grid gap-3 p-4 sm:grid-cols-2">
        <Field label="Support email"><input className="input" type="email" value={b.support_email} onChange={sb("support_email")} /></Field>
        <Field label="Phone number"><input className="input" type="tel" placeholder="Add your number" value={b.phone_number} onChange={sb("phone_number")} /></Field>
        <Field label="Instagram"><input className="input" value={b.instagram_url} onChange={sb("instagram_url")} placeholder="https://instagram.com/…" /></Field>
        <Field label="Website"><input className="input" value={b.website_url} onChange={sb("website_url")} placeholder="https://…" /></Field>
        <div className="sm:col-span-2"><Field label="Business address (optional)"><textarea className="input !py-2" rows={2} value={b.business_address} onChange={sb("business_address")} /></Field></div></div></Section>
      <Section title="Store options"><div className="card space-y-3 p-4">
        <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-[#85B65B]" checked={s.store_open} onChange={(e) => setS({ ...s, store_open: e.target.checked })} />Store is open for orders</label>
        {!s.store_open && <Field label="Message shown to customers"><input className="input" value={s.closed_message} onChange={ss("closed_message")} /></Field>}
        <div className="grid grid-cols-2 gap-3"><Field label="Downloads allowed per purchase (0 = unlimited)"><input className="input" type="number" min="0" value={s.download_limit} onChange={ss("download_limit")} /></Field>
          <Field label="Download link expiry (seconds)"><input className="input" type="number" min="10" max="600" value={s.signed_url_seconds} onChange={ss("signed_url_seconds")} /></Field></div>
        <Field label="Support information"><textarea className="input !py-2" rows={2} value={s.support_info} onChange={ss("support_info")} /></Field>
        <Field label="Refund policy"><textarea className="input !py-2" rows={3} value={s.refund_policy} onChange={ss("refund_policy")} /></Field>
        <Field label="Terms & conditions"><textarea className="input !py-2" rows={3} value={s.terms} onChange={ss("terms")} /></Field>
        <p className="text-xs font-semibold text-text/60">Currency: Indian Rupees (₹). All products are digital — there is no shipping.</p></div></Section>
      {err && <p role="alert" className="text-sm font-bold text-[#B3261E]">{err}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}Save changes</button>
      <ImageCropperModal file={crop} aspect={1} onCancel={() => setCrop(null)} onDone={(bl) => { setLogo(bl); setLogoPrev(URL.createObjectURL(bl)); setCrop(null); }} />
    </form>);
}
