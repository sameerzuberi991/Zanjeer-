import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import Distributor from './pages/Distributor.jsx';
import Brand from './pages/Brand.jsx';
import Retailer from './pages/Retailer.jsx';

const tabs = [
  { to: '/retailer', label: 'Retailer (WhatsApp)' },
  { to: '/distributor', label: 'Distributor' },
  { to: '/brand', label: 'Brand' },
];

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <nav className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="mx-auto flex max-w-7xl items-center gap-8 px-6 py-4">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-white">Zanjeer</span>
            <span className="text-xs uppercase tracking-widest text-emerald-400">
              supply chain, on WhatsApp
            </span>
          </div>
          <div className="flex gap-1">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                className={({ isActive }) =>
                  `rounded-md px-4 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`
                }
              >
                {t.label}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>
      <Routes>
        <Route path="/" element={<Navigate to="/distributor" replace />} />
        <Route path="/retailer" element={<Retailer />} />
        <Route path="/distributor" element={<Distributor />} />
        <Route path="/brand" element={<Brand />} />
      </Routes>
    </div>
  );
}
