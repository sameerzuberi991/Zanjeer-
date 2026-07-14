import { useEffect, useState } from 'react';
import { api } from '../api.js';

const PKR = (n) => `Rs ${Math.round(n).toLocaleString('en-PK')}`;

export default function Distributor() {
  const [orders, setOrders] = useState(null);
  const [products, setProducts] = useState([]);
  const [error, setError] = useState(null);

  async function load() {
    try {
      const [o, p] = await Promise.all([api('/orders'), api('/orders/products')]);
      setOrders(o);
      setProducts(p);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  // DEMO: 5-second polling — new WhatsApp orders appear "live" on the projector.
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  async function fulfill(id) {
    await api(`/orders/${id}/fulfill`, { method: 'POST' });
    load();
  }

  const byArea = {};
  for (const o of orders || []) (byArea[o.area] ||= []).push(o);
  const pendingCount = (orders || []).filter((o) => o.status === 'pending').length;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Distributor — Incoming Orders</h1>
          <p className="mt-1 text-slate-400">
            Grouped by delivery area · refreshes every 5s ·{' '}
            <span className="font-semibold text-amber-300">{pendingCount} pending</span>
          </p>
        </div>
        {error && <div className="rounded bg-red-500/10 px-3 py-2 text-sm text-red-300">⚠️ {error}</div>}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-8">
          {orders === null && <p className="text-slate-500">Loading orders…</p>}
          {orders?.length === 0 && <p className="text-slate-500">No orders yet — send one from the Retailer tab.</p>}
          {Object.entries(byArea).map(([area, areaOrders]) => (
            <section key={area}>
              {/* DEMO: grouping by area string IS the "route grouping" story */}
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-emerald-400">
                <span>📍 {area}</span>
                <span className="text-slate-500">· {areaOrders.length} orders</span>
              </h2>
              <div className="overflow-hidden rounded-xl border border-slate-800">
                <table className="w-full text-left text-base">
                  <thead className="bg-slate-900 text-sm uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Order</th>
                      <th className="px-5 py-3">Retailer</th>
                      <th className="px-5 py-3">Items</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3">Time</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {areaOrders.map((o) => (
                      <tr key={o.id} className={o.status === 'pending' ? 'bg-amber-500/5' : 'bg-slate-950'}>
                        <td className="px-5 py-4 font-mono text-slate-400">#{o.id}</td>
                        <td className="px-5 py-4 font-medium text-white">{o.retailer}</td>
                        <td className="max-w-md px-5 py-4 text-slate-300">
                          {o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold text-white">{PKR(o.total)}</td>
                        <td className="px-5 py-4 whitespace-nowrap text-slate-400">
                          {new Date(o.created_at).toLocaleString('en-PK', {
                            day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
                          })}
                        </td>
                        <td className="px-5 py-4">
                          {o.status === 'pending' ? (
                            <button
                              onClick={() => fulfill(o.id)}
                              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
                            >
                              Mark fulfilled
                            </button>
                          ) : (
                            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-sm font-medium text-emerald-300">
                              ✓ Fulfilled
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>

        <aside className="h-fit rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-slate-400">Warehouse stock</h2>
          <ul className="space-y-3">
            {products.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="text-slate-300">{p.name}</span>
                <span className="flex items-center gap-2">
                  {p.expiry_flag && (
                    <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">
                      Expiring soon
                    </span>
                  )}
                  <span className={`font-mono ${p.stock_level < 50 ? 'text-amber-300' : 'text-slate-400'}`}>
                    {p.stock_level}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
