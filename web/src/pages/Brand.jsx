import { useEffect, useState } from 'react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import { api } from '../api.js';

const PKR = (n) => `Rs ${Math.round(n).toLocaleString('en-PK')}`;

// Chart ink — validated against the slate-950 surface (CVD + contrast checks pass).
const SERIES_BLUE = '#3987e5';
const SERIES_AQUA = '#199e70';
const GRID = 'rgba(148, 163, 184, 0.15)';
const MUTED = '#94a3b8';

const tooltipStyle = {
  backgroundColor: '#1e293b',
  border: '1px solid rgba(148,163,184,0.2)',
  borderRadius: '0.5rem',
  color: '#f1f5f9',
  fontSize: '0.85rem',
};

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
      <div className="text-sm font-medium uppercase tracking-widest text-slate-400">{label}</div>
      <div className="mt-2 text-4xl font-bold text-white">{value}</div>
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-slate-400">{title}</h2>
      {children}
    </div>
  );
}

export default function Brand() {
  const [summary, setSummary] = useState(null);
  const [perDay, setPerDay] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [byArea, setByArea] = useState([]);
  const [error, setError] = useState(null);

  async function load() {
    try {
      const [s, d, t, a] = await Promise.all([
        api('/analytics/summary'),
        api('/analytics/orders-per-day'),
        api('/analytics/top-products'),
        api('/analytics/by-area'),
      ]);
      setSummary(s);
      setPerDay(d.map((x) => ({ ...x, label: x.day.slice(5) })));
      setTopProducts(t);
      setByArea(a);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  // DEMO: poll so the charts visibly move after a new order is placed on stage.
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Brand — Sell-through Analytics</h1>
          <p className="mt-1 text-slate-400">General trade, Karachi · live from distributor orders</p>
        </div>
        {error && <div className="rounded bg-red-500/10 px-3 py-2 text-sm text-red-300">⚠️ {error}</div>}
      </div>

      <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
        <StatCard label="Orders this week" value={summary ? summary.ordersThisWeek : '—'} />
        <StatCard label="Order value this week" value={summary ? PKR(summary.valueThisWeek) : '—'} />
        <StatCard label="Active retailers" value={summary ? summary.activeRetailers : '—'} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Orders per day — last 14 days">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={perDay} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: MUTED, fontSize: 12 }} tickLine={false} axisLine={{ stroke: GRID }} />
              <YAxis allowDecimals={false} tick={{ fill: MUTED, fontSize: 12 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: MUTED, strokeDasharray: '3 3' }} />
              <Line
                type="monotone" dataKey="orders" name="Orders"
                stroke={SERIES_BLUE} strokeWidth={2}
                dot={false} activeDot={{ r: 5, fill: SERIES_BLUE, stroke: '#0f172a', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Top 5 products by quantity — last 6 weeks">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={topProducts} layout="vertical" margin={{ top: 8, right: 40, left: 8, bottom: 0 }} barSize={18}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={{ fill: MUTED, fontSize: 12 }} tickLine={false} axisLine={{ stroke: GRID }} />
              <YAxis
                type="category" dataKey="name" width={180}
                tick={{ fill: '#e2e8f0', fontSize: 12 }} tickLine={false} axisLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
              <Bar dataKey="quantity" name="Units" fill={SERIES_AQUA} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Sell-through by area — last 6 weeks">
          <table className="w-full text-left text-base">
            <thead className="text-sm uppercase tracking-wide text-slate-400">
              <tr>
                <th className="py-2 pr-4">Area</th>
                <th className="py-2 pr-4 text-right">Orders</th>
                <th className="py-2 pr-4 text-right">Fulfilled</th>
                <th className="py-2 text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {byArea.map((a) => (
                <tr key={a.area}>
                  <td className="py-3 pr-4 font-medium text-white">{a.area}</td>
                  <td className="py-3 pr-4 text-right tabular-nums text-slate-300">{a.orders}</td>
                  <td className="py-3 pr-4 text-right tabular-nums text-slate-300">{a.fulfilled}</td>
                  <td className="py-3 text-right font-semibold tabular-nums text-white">{PKR(a.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
    </div>
  );
}
