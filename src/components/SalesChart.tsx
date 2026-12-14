import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "../lib/currency";
import { revenueSeries } from "../lib/api";
import { useAsync } from "../lib/hooks";

export default function SalesChart() {
  const [range, setRange] = useState<"Weekly" | "Monthly" | "Yearly">("Monthly");
  const { data, loading, error } = useAsync(() => revenueSeries(range), [range]);
  const rows = (data ?? []).map((d) => ({ name: d.label, sales: Number(d.revenue) }));
  const empty = !loading && !error && rows.every((r) => r.sales === 0);
  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="text-lg font-extrabold">Sales overview</h2><p className="text-xs font-semibold text-text/60">Verified payments, net of refunds</p></div>
        <div className="flex gap-1 rounded-xl border-2 border-ink bg-mint p-1" role="tablist">
          {(["Weekly", "Monthly", "Yearly"] as const).map((r) => (
            <button key={r} role="tab" aria-selected={range === r} onClick={() => setRange(r)} className={`min-h-[36px] rounded-lg px-3 text-xs font-bold transition ${range === r ? "bg-leaf outline outline-2 outline-ink" : "hover:bg-leaf-light"}`}>{r}</button>))}
        </div>
      </div>
      <div className="relative h-64 w-full">
        {(loading || error || empty) && <p className="absolute inset-0 z-10 flex items-center justify-center text-center text-sm font-bold">{loading ? "Loading…" : error ? `Couldn't load sales: ${error}` : "No sales yet — your first order will show up here."}</p>}
        <ResponsiveContainer>
          <AreaChart data={rows} margin={{ left: -10, right: 8, top: 8 }}>
            <CartesianGrid stroke="#20202020" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 12, fontWeight: 600 }} stroke="#202020" />
            <YAxis tick={{ fontSize: 12, fontWeight: 600 }} stroke="#202020" tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)} />
            <Tooltip formatter={(v) => [formatINR(Number(v)), "Sales"]} contentStyle={{ border: "2px solid #202020", borderRadius: 12, fontWeight: 700 }} />
            <Area type="monotone" dataKey="sales" stroke="#202020" strokeWidth={2.5} fill="#C8F29A" animationDuration={600} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>);
}
