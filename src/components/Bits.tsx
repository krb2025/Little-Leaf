import { ReactNode, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, LucideIcon } from "lucide-react";
import LeafMascot from "./LeafMascot";
import type { OrderRow as Order, OrderStatus } from "../lib/types";
import { formatINR as inr } from "../lib/currency";

export function BrandLogo({ small }: { small?: boolean }) {
  return (<div className="flex items-center gap-2"><svg width={small ? 28 : 34} height={small ? 28 : 34} viewBox="0 0 32 32" aria-hidden><path d="M16 3c8 3 12 10 10 17-2 6-7 9-10 9S8 26 6 20C4 13 8 6 16 3z" fill="#C8F29A" stroke="#202020" strokeWidth="2.5" strokeLinejoin="round" /><path d="M16 8v14M16 14l-4-3M16 18l4-3" stroke="#202020" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
    <span className="text-lg font-extrabold tracking-tight">Little Leaf</span></div>);
}

export function WelcomeBanner({ title, subtitle, children, bubble }: { title: string; subtitle: string; children?: ReactNode; bubble: string[] }) {
  return (
    <section className="card relative flex flex-col items-center gap-4 overflow-hidden bg-leaf p-5 sm:flex-row sm:p-7">
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <motion.h1 initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-2xl font-extrabold leading-tight sm:text-3xl">{title}</motion.h1>
        <p className="mt-1.5 max-w-md text-sm font-medium sm:text-base">{subtitle}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">{children}</div>
      </div>
      <Mascotted lines={bubble} />
    </section>
  );
}
function Mascotted({ lines }: { lines: string[] }) {
  const [i, setI] = useState(0);
  return (<div className="relative flex shrink-0 items-end gap-2">
    <motion.div key={i} initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card mb-16 hidden max-w-[10rem] bg-white px-3 py-2 text-xs font-bold sm:block">{lines[i]}</motion.div>
    <LeafMascot size={140} onClick={() => setI((i + 1) % lines.length)} />
    <p className="absolute -bottom-1 left-1/2 hidden -translate-x-1/2 whitespace-nowrap text-[10px] font-bold opacity-60 sm:block">Tap Leafy!</p>
  </div>);
}

export function StatCard({ label, value, icon: Icon, trend, up = true }: { label: string; value: string; icon: LucideIcon; trend?: string; up?: boolean }) {
  return (
    <motion.div whileHover={{ y: -2 }} className="card card-hover p-4">
      <div className="flex items-center justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-ink bg-leaf"><Icon size={19} /></span>
        {trend && <span className={`chip ${up ? "bg-leaf-light" : "bg-white"}`}>{up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{trend}</span>}</div>
      <p className="mt-3 text-2xl font-extrabold">{value}</p><p className="text-sm font-semibold text-text/70">{label}</p>
    </motion.div>);
}

export const Section = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section className="space-y-3"><div className="flex items-center justify-between gap-2"><h2 className="text-lg font-extrabold">{title}</h2>{action}</div>{children}</section>);

const stat: Record<OrderStatus, string> = { Paid: "bg-leaf", Pending: "bg-[#FFE9A8]", Refunded: "bg-[#CDE6F7]", Failed: "bg-[#F7C9D4]" };
export function OrderTable({ orders, customerView }: { orders: Order[]; customerView?: boolean }) {
  if (!orders.length) return <div className="card p-6 text-center text-sm font-semibold">No matching orders.</div>;
  return (<div className="card overflow-hidden">
    <div className="hidden overflow-x-auto md:block"><table className="w-full text-left text-sm"><thead className="border-b-2 border-ink bg-leaf-light"><tr>
      {["Order", ...(customerView ? [] : ["Customer"]), "Product", "Amount", "Date", "Status"].map((h) => <th key={h} className="px-4 py-3 font-extrabold">{h}</th>)}</tr></thead>
      <tbody>{orders.map((o) => <tr key={o.id} className="border-b border-ink/20 last:border-0 hover:bg-mint"><td className="px-4 py-3 font-bold">{o.id}</td>
        {!customerView && <td className="px-4 py-3">{o.customer}</td>}<td className="px-4 py-3">{o.product}</td><td className="px-4 py-3 font-bold">{inr(o.amount)}</td>
        <td className="px-4 py-3 whitespace-nowrap">{o.date}</td><td className="px-4 py-3"><span className={`chip ${stat[o.status]}`}>{o.status}</span></td></tr>)}</tbody></table></div>
    <ul className="divide-y divide-ink/20 md:hidden">{orders.map((o) => <li key={o.id} className="space-y-1 p-3"><div className="flex justify-between"><b>{o.id}</b><span className={`chip ${stat[o.status]}`}>{o.status}</span></div>
      <p className="text-sm">{o.product}{!customerView && ` · ${o.customer}`}</p><p className="text-xs font-semibold text-text/70">{o.date} · {inr(o.amount)}</p></li>)}</ul>
  </div>);
}

export function ComingSoon({ title, note }: { title: string; note: string }) {
  return (<div className="card flex flex-col items-center gap-3 p-8 text-center"><LeafMascot size={110} /><h2 className="text-xl font-extrabold">{title}</h2>
    <p className="max-w-sm text-sm font-medium">{note}</p><span className="chip bg-leaf-light">Planned for a later phase</span></div>);
}
