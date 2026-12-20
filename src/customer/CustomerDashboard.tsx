import { FormEvent, useEffect, useMemo, useState } from "react";
import { Clock, Download, Eye, Heart, Home, IndianRupee, Package, Settings, ShoppingBag, Star, Store, User } from "lucide-react";
import Shell, { NavItem } from "../components/Shell";
import LeafMascot from "../components/LeafMascot";
import ProductImage from "../components/ProductImage";
import { ComingSoon, OrderTable, Section, StatCard, WelcomeBanner } from "../components/Bits";
import { useApp } from "../components/AppContext";
import ProductCard from "../components/ProductCard";
import { useAuth } from "../context/AuthContext";
import { getBrand, listOrders, listProducts, myAccess, myNotes, readAllNotes, searchProducts } from "../lib/api";
import { useAsync } from "../lib/hooks";
import { supabase } from "../lib/supabase";
import type { Product } from "../lib/types";

const NAV: NavItem[] = [
  { id: "overview", label: "Overview", icon: Home }, { id: "explore", label: "Explore Products", icon: Store }, { id: "orders", label: "My Orders", icon: Package },
  { id: "wishlist", label: "My Wishlist", icon: Heart }, { id: "downloads", label: "My Downloads", icon: Download }, { id: "recent", label: "Recently Viewed", icon: Clock },
  { id: "reviews", label: "My Reviews", icon: Star }, { id: "profile", label: "My Profile", icon: User }, { id: "settings", label: "Settings", icon: Settings }];

function Empty({ text, sub }: { text: string; sub?: string }) { return <div className="card flex flex-col items-center gap-2 p-8 text-center"><LeafMascot size={90} /><p className="font-extrabold">{text}</p>{sub && <p className="text-sm">{sub}</p>}</div>; }

export default function CustomerDashboard() {
  const { user, name, setName, signOut } = useAuth();
  const { wish, cart, viewed, known, register, toast, openCart } = useApp();
  const [page, setPage] = useState("overview"); const [q, setQ] = useState("");
  const all = useAsync(listProducts, []); const found = useAsync(() => (q ? searchProducts(q) : Promise.resolve<Product[]>([])), [q]);
  const orders = useAsync(() => listOrders(false), []); const access = useAsync(myAccess, []); const notes = useAsync(() => myNotes(false), []); const brand = useAsync(getBrand, []);
  const list = q ? found : all;
  useEffect(() => { if (all.data) register(all.data); }, [all.data, register]);
  const go = (id: string) => { setPage(id); window.scrollTo({ top: 0 }); };
  const grid = (ps: Product[]) => <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{ps.map((p) => <ProductCard key={p.id} p={p} />)}</div>;
  const catList = useMemo(() => [...new Set((all.data ?? []).map((p) => p.category))], [all.data]);
  const catFiltered = useMemo(() => (cat === "All" ? list.data : (list.data ?? []).filter((p) => p.category === cat)), [list.data, cat]);
  const [cat, setCat] = useState("All");
  const saved = wish.map((id) => known[id]).filter(Boolean); const seen = viewed.map((id) => known[id]).filter(Boolean);

  const download = async (productId: string) => {
    const { data, error } = await supabase.functions.invoke("get-download-url", { body: { productId } });
    if (error || data?.error) { let m = data?.error as string | undefined; if (!m && error && "context" in error) { try { m = (await (error as { context: Response }).context.json()).error; } catch { /* ignore */ } } return toast(m ?? "Couldn't prepare your download."); }
    window.location.assign(data.url); access.reload();
  };
  const Downloads = () => access.loading ? <p className="card p-6 text-center font-bold">Loading…</p> : !access.data?.length ? <Empty text="Your next little creation is just around the corner." sub="Purchased products appear here after payment." /> :
    <div className="card divide-y divide-ink/20">{access.data.map((a) => <div key={a.product_id} className="flex items-center gap-3 p-3"><div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg border-2 border-ink"><ProductImage src={a.products.image_url} alt={a.products.name} /></div>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold">{a.products.name}</p><p className="text-xs">{a.products.file_format}</p></div>
      <button className="btn-primary !px-3" onClick={() => download(a.product_id)}><Download size={15} />Download</button></div>)}</div>;

  const saveName = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const n = String(new FormData(e.currentTarget).get("name")).trim(); if (n.length < 2) return toast("Please enter your name.");
    const { error } = await supabase.from("profiles").update({ full_name: n }).eq("id", user!.id); if (error) return toast("Couldn't update your profile."); setName(n); toast("Profile updated"); };
  const savePw = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const pw = String(new FormData(e.currentTarget).get("pw")); if (pw.length < 8) return toast("Use at least 8 characters.");
    const { error } = await supabase.auth.updateUser({ password: pw }); if (error) return toast(error.message); e.currentTarget.reset(); toast("Password changed"); };

  return (
    <Shell role="customer" nav={NAV} active={page} onNav={go} q={q} setQ={(s) => { setQ(s); if (s) go("explore"); }} name={name} notes={notes.data ?? []} onReadAll={() => readAllNotes(false)} onLogout={signOut}>
      {page === "overview" && <>
        <WelcomeBanner title={`Hey${name ? " " + name.split(" ")[0] : ""}! Welcome to Little Leaf!`} subtitle="Your next little creation is waiting for you." bubble={["Let's find something you'll love!", "Your creative journey starts here!", "Tap ♥ to save things for later!"]}>
          <button className="btn-primary bg-white" onClick={() => go("explore")}><Store size={16} />Explore products</button></WelcomeBanner>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Total orders" value={String(orders.data?.length ?? 0)} icon={Package} /><StatCard label="My downloads" value={String(access.data?.length ?? 0)} icon={Download} />
          <StatCard label="Wishlist items" value={String(wish.length)} icon={Heart} /><StatCard label="Viewed this session" value={String(viewed.length)} icon={Eye} /></div>
        <Section title="Recommended for you" action={<button className="btn-ghost !min-h-[40px]" onClick={() => go("explore")}>See all</button>}>
          {all.error ? <Empty text="Couldn't load products" sub={all.error} /> : all.loading ? <p className="card p-6 text-center font-bold">Loading…</p> : all.data?.length ? grid(all.data.slice(0, 6)) : <Empty text="New products are coming soon!" />}</Section>
        <Section title="Recent orders">{orders.data?.length ? <OrderTable orders={orders.data.slice(0, 3)} customerView /> : <Empty text="No orders yet" sub="When you buy something, it will show up here." />}</Section>
        <Section title="Wishlist preview">{saved.length ? grid(saved.slice(0, 3)) : <Empty text="Your wishlist is waiting to bloom!" />}</Section>
        <Section title="My downloads"><Downloads /></Section>
        {brand.data && <section className="card bg-mint p-4"><h2 className="text-lg font-extrabold">About {brand.data.brand_name}</h2><p className="mt-1 text-sm">{brand.data.brand_description}</p>
          <p className="mt-2 text-xs font-bold">{[brand.data.brand_email, brand.data.phone_number].filter(Boolean).join(" · ")}</p></section>}</>}
      {page === "explore" && <Section title={q ? `Results for “${q}”` : "Explore products"} action={q ? <button className="btn-ghost !min-h-[40px]" onClick={() => setQ("")}>Clear search</button> : undefined}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {["All", ...catList].map((c) => <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c}
            className={`chip cursor-pointer ${cat === c ? "bg-leaf" : "bg-white hover:bg-mint"}`}>{c}</button>)}
        </div>
        {list.error ? <Empty text="Search failed" sub={list.error} /> : list.loading ? <p className="card p-6 text-center font-bold">{q ? "Searching…" : "Loading…"}</p>
          : !list.data?.length ? <Empty text={q ? "No products found" : "No products yet"} sub={q ? `Nothing matched “${q}”. Try another word or clear the search.` : "Please check back soon."} />
          : !catFiltered?.length ? <Empty text={`Nothing in “${cat}”`} sub="Try another category or view All." />
          : grid(catFiltered)}</Section>}
      {page === "orders" && <Section title="My orders">{orders.data?.length ? <OrderTable orders={orders.data} customerView /> : <Empty text="No orders yet" />}</Section>}
      {page === "wishlist" && <Section title="My wishlist">{saved.length ? grid(saved) : <Empty text="Your wishlist is waiting to bloom!" />}</Section>}
      {page === "downloads" && <Section title="My downloads"><Downloads /></Section>}
      {page === "recent" && <Section title="Recently viewed (this session)">{seen.length ? grid(seen) : <Empty text="Nothing viewed yet" />}</Section>}
      {page === "reviews" && <ComingSoon title="My Reviews" note="Reviews for purchased products are not built yet." />}
      {page === "profile" && <div className="card space-y-4 p-5"><form onSubmit={saveName} className="space-y-3"><h2 className="text-lg font-extrabold">My profile</h2>
        <input name="name" className="input" defaultValue={name} placeholder="Full name" /><input className="input opacity-70" value={user?.email ?? ""} readOnly aria-label="Email" /><button className="btn-primary">Save name</button></form>
        <button className="btn-ghost" onClick={openCart}><ShoppingBag size={16} />Cart ({cart.length})</button></div>}
      {page === "settings" && <form onSubmit={savePw} className="card space-y-3 p-5"><h2 className="text-lg font-extrabold">Change password</h2><input name="pw" type="password" className="input" placeholder="New password (min 8 characters)" autoComplete="new-password" /><button className="btn-primary">Update password</button></form>}
    </Shell>);
}
