import React, { useState } from 'react';
import { AlertTriangle, PackageX, Boxes, Search } from 'lucide-react';
import API from '../../../services/api';
import { units, show, inputClass, isLow, isOut } from './stockUtils';
import Pagination from './Pagination';
import { Skeleton, SkeletonStockRow } from './Skeleton';

const StockRow = ({ item, onChange, onError }) => {
  const [qty, setQty] = useState('');
  const [factor, setFactor] = useState(units[item.baseUnit][0][1]);
  const [busy, setBusy] = useState(false);
  const out = isOut(item);
  const low = isLow(item);

  const run = async (request) => {
    setBusy(true);
    onError('');
    try {
      const { data } = await request();
      onChange(data);
      setQty('');
    } catch (err) {
      onError(err.response?.data?.message || 'আপডেট করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const waste = () => {
    if (!(Number(qty) > 0)) return onError('আগে পরিমাণ লিখুন।');
    run(() => API.post(`/ingredients/${item.id}/stock`, { quantity: -Number(qty) * factor, note: 'Waste' }));
  };

  const setLimit = () => {
    if (qty === '' || Number(qty) < 0) return onError('আগে পরিমাণ লিখুন।');
    run(() => API.put(`/ingredients/${item.id}`, { lowStockAt: Number(qty) * factor }));
  };

  const border = out ? 'border-rose-500/60' : low ? 'border-amber-500/60' : 'border-slate-700';
  const text = out ? 'text-rose-400' : low ? 'text-amber-400' : 'text-emerald-400';

  return (
    <div className={`bg-slate-800/60 border rounded-2xl p-4 flex flex-wrap items-center gap-3 ${border}`}>
      <div className="flex-1 min-w-40">
        <h3 className="font-bold text-white flex items-center gap-2">
          {item.name}
          {out && <span className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded-full">স্টক শেষ</span>}
          {low && <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full">কম</span>}
        </h3>
        <p className={`text-sm font-bold ${text}`}>
          {out && <PackageX size={14} className="inline mr-1" />}
          {low && <AlertTriangle size={14} className="inline mr-1" />}
          আছে: {show(item.stockQty, item.baseUnit)}
        </p>
        {item.lowStockAt != null && <p className="text-[11px] text-slate-500">সতর্ক সীমা: {show(item.lowStockAt, item.baseUnit)}</p>}
      </div>
      <input type="number" min="0" step="any" placeholder="পরিমাণ" value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputClass} w-28`} />
      <select value={factor} onChange={(e) => setFactor(Number(e.target.value))} className={inputClass}>
        {units[item.baseUnit].map(([label, f]) => <option key={label} value={f}>{label}</option>)}
      </select>
      <button type="button" disabled={busy} onClick={waste} className="bg-rose-600/80 text-white px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-50">− নষ্ট</button>
      <button type="button" disabled={busy} onClick={setLimit} className="border border-slate-600 text-slate-300 px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-50">সতর্ক সীমা</button>
    </div>
  );
};

const EMPTY = {
  all: 'এখনো কোনো ingredient নেই।',
  low: 'কোনো item কম নেই। 👍',
  out: 'কোনো item শেষ হয়নি। 👍',
};

// উপরের তিনটা button: click করলে নিচের তালিকা সেই অনুযায়ী বদলায়
const FILTERS = [
  { key: 'all', label: 'All', icon: Boxes, active: 'bg-slate-100 text-slate-900 border-white', accent: 'text-slate-300' },
  { key: 'low', label: 'Low Stock', icon: AlertTriangle, active: 'bg-amber-500 text-slate-950 border-amber-300', accent: 'text-amber-400' },
  { key: 'out', label: 'Stock Out', icon: PackageX, active: 'bg-rose-600 text-white border-rose-400', accent: 'text-rose-400' },
];

const StockTab = ({ items, loading, onChange, onError }) => {
  const [view, setView] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const groups = {
    all: items,
    low: items.filter(isLow),
    out: items.filter(isOut),
  };
  const q = query.trim().toLowerCase();
  const list = groups[view].filter((i) => !q || i.name.toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(list.length / limit));
  const safePage = Math.min(page, pages);
  const visible = list.slice((safePage - 1) * limit, safePage * limit);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {FILTERS.map(({ key, label, icon: Icon, active, accent }) => {
          const selected = view === key;
          return (
            <button type="button" key={key} onClick={() => { setView(key); setPage(1); }}
              className={`rounded-2xl border p-3 sm:p-4 text-left transition ${
                selected ? `${active} shadow-lg` : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold">{label}</span>
                <Icon size={18} className={selected ? '' : accent} />
              </div>
              {loading
                ? <Skeleton className="h-8 w-10 mt-1.5" />
                : <p className="text-2xl sm:text-3xl font-black mt-1">{groups[key].length}</p>}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          placeholder="Ingredient-এর নাম দিয়ে খুঁজুন..." className={`${inputClass} w-full !pl-9`} />
      </div>

      {loading && [0, 1, 2, 3].map((n) => <SkeletonStockRow key={n} />)}
      {!loading && !visible.length && <p className="text-slate-400 py-6 text-center">{q ? 'কিছু পাওয়া যায়নি।' : EMPTY[view]}</p>}
      {!loading && visible.map((item) => <StockRow key={item.id} item={item} onChange={onChange} onError={onError} />)}

      {!loading && (
        <Pagination page={safePage} limit={limit} total={list.length} onPage={setPage}
          onLimit={(n) => { setLimit(n); setPage(1); }} />
      )}
    </div>
  );
};

export default StockTab;
