import { ReactNode, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Heart, LogOut, LucideIcon, Menu, Repeat, Search, ShoppingBag, X } from "lucide-react";
import { BrandLogo } from "./Bits";
import LeafMascot from "./LeafMascot";
import { useApp } from "./AppContext";

export interface NavItem { id: string; label: string; icon: LucideIcon; }
interface Note { t: string; s: string; time: string; unread?: boolean }

function Dropdown({ button, children, label }: { button: ReactNode; children: (close: () => void) => ReactNode; label: string }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false); document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h); }, []);
  return (<div ref={ref} className="relative"><button aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className="btn-ghost relative !px-2.5">{button}</button>
    <AnimatePresence>{open && <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="card absolute right-0 z-50 mt-2 w-72 max-w-[85vw] p-2 shadow-[3px_3px_0_#202020]">{children(() => setOpen(false))}</motion.div>}</AnimatePresence></div>);
}

interface Props { role: "owner" | "customer"; nav: NavItem[]; active: string; onNav: (id: string) => void; q: string; setQ: (s: string) => void; notes: Note[]; onSwitch?: () => void; onLogout: () => void; name?: string; onReadAll?: () => void; children: ReactNode; }

export default function Shell({ role, nav, active, onNav, q, setQ, notes, onLogout, name: nm, onReadAll, children }: Props) {
  const [drawer, setDrawer] = useState(false);
  const [cleared, setCleared] = useState(false); const unread = cleared ? 0 : notes.filter((n) => n.unread !== false).length;
  const [draft, setDraft] = useState(q); useEffect(() => setDraft(q), [q]);
  useEffect(() => setCleared(false), [notes]);
  const { wish, cart, openCart, toast } = useApp();
  const name = nm || (role === "owner" ? "Owner" : "Customer"); const first = name.split(" ")[0];
  const side = (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex items-center justify-between px-1 pt-1"><BrandLogo /><button className="btn-ghost !min-h-[40px] !px-2 lg:hidden" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={18} /></button></div>
      <span className={`chip w-fit ${role === "owner" ? "bg-leaf" : "bg-leaf-light"}`}>{role === "owner" ? "Owner panel" : "Customer"}</span>
      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Dashboard">
        {nav.map(({ id, label, icon: I }) => (
          <button key={id} onClick={() => { onNav(id); setDrawer(false); }} aria-current={active === id ? "page" : undefined}
            className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border-2 px-3 text-sm font-bold transition ${active === id ? "border-ink bg-leaf" : "border-transparent hover:border-ink hover:bg-mint"}`}><I size={18} />{label}</button>))}
      </nav>
      <div className="card flex items-center gap-2 bg-mint p-2"><LeafMascot size={44} /><p className="text-xs font-bold leading-snug">{role === "owner" ? "Tip: publish a product to feature it!" : "Tip: tap ♥ to save things for later."}</p></div>
      <button onClick={onLogout} className="btn-ghost justify-start"><LogOut size={18} />Logout</button>
    </div>);
  return (
    <div className="min-h-screen bg-cream">
      <aside className="card fixed inset-y-3 left-3 z-30 hidden w-64 overflow-hidden lg:block">{side}</aside>
      <AnimatePresence>{drawer && <>
        <motion.div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
        <motion.aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r-2 border-ink bg-white lg:hidden" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "tween", duration: .22 }}>{side}</motion.aside></>}</AnimatePresence>
      <div className="lg:pl-[17.5rem]">
        <header className="sticky top-0 z-20 border-b-2 border-ink bg-cream/95 backdrop-blur-sm">
          <div className="flex items-center gap-2 px-3 py-2.5 sm:px-5">
            <button className="btn-ghost !px-2.5 lg:hidden" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={20} /></button>
            <div className="hidden min-w-0 md:block"><p className="truncate text-sm font-extrabold">{role === "owner" ? "Good to see you, " + first : "Hi, " + first}</p>
              <p className="text-xs font-semibold text-text/60">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p></div>
            <form role="search" className="relative ml-auto flex flex-1 gap-1.5 sm:max-w-sm" onSubmit={(e) => { e.preventDefault(); setQ(draft.trim()); }}>
              <input className="input !pr-9" aria-label="Search" placeholder={role === "owner" ? "Search products & orders" : "Search products"} value={draft} onChange={(e) => setDraft(e.target.value)} />
              {(draft || q) && <button type="button" onClick={() => { setDraft(""); setQ(""); }} aria-label="Clear search" className="absolute right-[3.6rem] top-1/2 -translate-y-1/2"><X size={16} /></button>}
              <button type="submit" className="btn-primary !px-3" aria-label="Search"><Search size={16} /></button></form>
            {role === "customer" && <>
              <button className="btn-ghost relative !px-2.5" onClick={() => onNav("wishlist")} aria-label={`Wishlist, ${wish.length} items`}><Heart size={18} /><Badge n={wish.length} /></button>
              <button className="btn-ghost relative !px-2.5" onClick={openCart} aria-label={`Cart, ${cart.length} items`}><ShoppingBag size={18} /><Badge n={cart.length} /></button></>}
            <Dropdown label="Notifications" button={<><Bell size={18} />{unread > 0 && <Badge n={unread} />}</>}>{() => (<div>
              <div className="flex items-center justify-between px-2 py-1"><b className="text-sm">Notifications</b><button className="text-xs font-bold underline" onClick={() => { setCleared(true); onReadAll?.(); toast("All caught up!"); }}>Mark all read</button></div>
              {notes.map((n, i) => <div key={i} className={`rounded-xl p-2 text-sm ${!cleared && n.unread !== false ? "bg-leaf-light" : ""}`}><p className="font-bold">{n.t}</p><p className="text-xs">{n.s} · {n.time}</p></div>)}{notes.length === 0 && <p className="px-2 py-3 text-sm font-semibold">No notifications yet.</p>}</div>)}</Dropdown>
            <Dropdown label="Profile menu" button={<><span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-leaf text-xs font-extrabold">{name[0]}</span><span className="hidden text-sm sm:inline">{first}</span></>}>{(close) => (<div className="space-y-1">
              <div className="px-2 py-1"><p className="text-sm font-extrabold">{name}</p><p className="text-xs">{role === "owner" ? "Owner" : "Customer"}</p></div>
              <button className="btn-ghost w-full justify-start" onClick={() => { onNav(role === "owner" ? "settings" : "profile"); close(); }}>{role === "owner" ? "Settings" : "My profile"}</button>
              <button className="btn-ghost w-full justify-start" onClick={onLogout}><LogOut size={16} />Logout</button></div>)}</Dropdown>
          </div>
        </header>
        <main className="mx-auto max-w-6xl space-y-6 p-3 pb-10 sm:p-5">{children}</main>
      </div>
    </div>);
}
const Badge = ({ n }: { n: number }) => n > 0 ? <motion.span key={n} initial={{ scale: 1.8 }} animate={{ scale: 1 }} className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-ink bg-leaf px-1 text-[10px] font-extrabold">{n}</motion.span> : null;
