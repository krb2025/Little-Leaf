import { useCallback, useMemo, useState } from "react";
import { BarChart3, Boxes, Home, IndianRupee, LayoutTemplate, Package, Plus, Receipt, Settings, ShoppingCart, Star, Store, Tag, Users, UserCog } from "lucide-react";
import Shell, { NavItem } from "../components/Shell";
import { ComingSoon, OrderTable, Section, StatCard, WelcomeBanner } from "../components/Bits";
import SalesChart from "../components/SalesChart";
import ProductsPage from "./ProductsPage";
import SettingsPage from "./SettingsPage";
import { listCategories, listCustomers, listOrders, myNotes, ownerStats, readAllNotes } from "../lib/api";
import { useAsync } from "../lib/hooks";
import { formatINR } from "../lib/currency";
import { useAuth } from "../context/AuthContext";


const NAV: NavItem[] = [
  { id: "overview", label: "Overview", icon: Home }, { id: "products", label: "Products", icon: Package }, { id: "categories", label: "Categories", icon: Boxes },
  { id: "orders", label: "Orders", icon: Receipt }, { id: "customers", label: "Customers", icon: Users }, { id: "reviews", label: "Reviews", icon: Star },
  { id: "analytics", label: "Analytics", icon: BarChart3 }, { id: "promotions", label: "Promotions", icon: Tag }, { id: "appearance", label: "Website Appearance", icon: LayoutTemplate },
  { id: "settings", label: "Settings", icon: Settings }];

function Empty({ text }: { text: string }) { return <p className="card p-6 text-center text-sm font-bold">{text}</p>; }
const Err = ({ m, retry }: { m: string; retry: () => void }) => <div className="card p-6 text-center"><p className="text-sm font-bold">Couldn't load this: {m}</p><button className="btn-primary mt-3" onClick={retry}>Try again</button></div>;

export default function OwnerDashboard() {
  const { name, signOut } = useAuth();
  const [page, setPage] = useState("overview"); const [q, setQ] = useState(""); const [openAdd, setOpenAdd] = useState(false);
  const stats = useAsync(ownerStats, []); const orders = useAsync(() => listOrders(true), []);
  const customers = useAsync(listCustomers, []); const cats = useAsync(listCategories, []); const notes = useAsync(() => myNotes(true), []);
  const ql = q.trim().toLowerCase();
  const fo = useMemo(() => (orders.data ?? []).filter((o) => !ql || `${o.id} ${o.customer} ${o.product}`.toLowerCase().includes(ql)), [orders.data, ql]);
  const fc = useMemo(() => (customers.data ?? []).filter((c) => !ql || `${c.full_name} ${c.email}`.toLowerCase().includes(ql)), [customers.data, ql]);
  const go = (id: string) => { setPage(id); window.scrollTo({ top: 0 }); };
  const done = useCallback(() => setOpenAdd(false), []);
  const st = stats.data;
  const best = st?.best_sellers ?? [];
  const bestList = best.length ? <div className="card divide-y divide-ink/20">{best.map((b) => <div key={b.name} className="flex items-center justify-between gap-3 p-3 text-sm"><b className="truncate">{b.name}</b><span className="shrink-0 font-bold">{b.sales} sold · {formatINR(b.revenue)}</span></div>)}</div> : <Empty text="No sales yet — best sellers will appear after your first paid order." />;
  return (
    <Shell role="owner" nav={NAV} active={page} onNav={go} q={q} setQ={(s) => { setQ(s); if (s && !["products", "orders", "customers"].includes(page)) go("products"); }} name={name}
      notes={notes.data ?? []} onReadAll={() => readAllNotes(true)} onLogout={signOut}>
      {page === "overview" && <>
        <WelcomeBanner title="Welcome back, Little Leaf Owner!" subtitle="Your creative store is growing. Let's make something amazing today." bubble={["Ready to add something new?", "Every sale starts with a great product!", "I love your products!"]}>
          <button className="btn-primary bg-white" onClick={() => { go("products"); setOpenAdd(true); }}><Plus size={16} />Add product</button></WelcomeBanner>
        {stats.error ? <Err m={stats.error} retry={stats.reload} /> : <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total revenue" value={st ? formatINR(st.revenue) : "…"} icon={IndianRupee} /><StatCard label="Paid orders" value={st ? String(st.paid_orders) : "…"} icon={ShoppingCart} />
          <StatCard label={st ? `Products (${st.published_products} published)` : "Products"} value={st ? String(st.products) : "…"} icon={Package} /><StatCard label="Customers" value={st ? String(st.customers) : "…"} icon={Users} /></div>}
        <Section title="Quick actions"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[{ l: "Add New Product", i: Plus, f: () => { go("products"); setOpenAdd(true); } }, { l: "View Orders", i: Receipt, f: () => go("orders") }, { l: "Manage Customers", i: UserCog, f: () => go("customers") }, { l: "Store Settings", i: Store, f: () => go("settings") }].map(({ l, i: I, f }) => (
            <button key={l} onClick={f} className="card card-hover flex min-h-[88px] flex-col items-start gap-2 bg-cream p-3 text-left text-sm font-extrabold hover:bg-leaf-light"><span className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-ink bg-leaf"><I size={17} /></span>{l}</button>))}</div></Section>
        <SalesChart />
        <Section title="Recent orders" action={<button className="btn-ghost !min-h-[40px]" onClick={() => go("orders")}>View all</button>}>
          {orders.error ? <Err m={orders.error} retry={orders.reload} /> : orders.loading ? <Empty text="Loading…" /> : orders.data?.length ? <OrderTable orders={orders.data.slice(0, 5)} /> : <Empty text="No orders yet. Share your store to get your first sale!" />}</Section>
        <Section title="Best-selling products">{bestList}</Section></>}
      {page === "products" && <ProductsPage q={q.trim()} openAdd={openAdd} onAddHandled={done} />}
      {page === "orders" && <Section title="All orders">{orders.error ? <Err m={orders.error} retry={orders.reload} /> : orders.loading ? <Empty text="Loading…" /> : !orders.data?.length ? <Empty text="No orders yet." /> : <OrderTable orders={fo} />}</Section>}
      {page === "categories" && <Section title="Categories">{cats.error ? <Err m={cats.error} retry={cats.reload} /> : <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{(cats.data ?? []).map((c) => <div key={c.id} className="card p-4 text-sm font-extrabold">{c.name}</div>)}</div>}</Section>}
      {page === "customers" && <Section title="Customers">{customers.error ? <Err m={customers.error} retry={customers.reload} /> : customers.loading ? <Empty text="Loading…" /> : !fc.length ? <Empty text="No customers yet." /> :
        <div className="card divide-y divide-ink/20">{fc.map((c) => <div key={c.id} className="flex items-center gap-3 p-3"><span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-leaf font-extrabold">{(c.full_name || c.email || "?")[0].toUpperCase()}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold">{c.full_name || "—"}</p><p className="truncate text-xs">{c.email}</p></div><span className="text-xs font-bold">Joined {new Date(c.created_at).toLocaleDateString("en-IN")}</span></div>)}</div>}</Section>}
      {page === "analytics" && <><SalesChart /><Section title="Best sellers">{bestList}</Section></>}
      {page === "reviews" && <ComingSoon title="Reviews" note="Verified-purchase reviews and replies are not built yet." />}
      {page === "promotions" && <ComingSoon title="Promotions" note="The coupon engine runs in the database already; the owner screen to create offers is the next build stage." />}
      {page === "appearance" && <ComingSoon title="Website Appearance" note="Banner and homepage content editing is not built yet." />}
      {page === "settings" && <SettingsPage />}
    </Shell>);
}
