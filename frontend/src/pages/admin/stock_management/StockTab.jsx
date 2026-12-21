import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import API from '../../../services/api';
import { units, show, inputClass } from './stockUtils';

const StockRow = ({ item, onChange, onError }) => {
  const [qty, setQty] = useState('');
  const [factor, setFactor] = useState(units[item.baseUnit][0][1]);
  const [busy, setBusy] = useState(false);
  const low = Number(item.stockQty) <= Number(item.lowStockAt ?? 0);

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

  return (
    <div className={`bg-slate-800/60 border rounded-2xl p-4 flex flex-wrap items-center gap-3 ${low ? 'border-rose-500/50' : 'border-slate-700'}`}>
      <div className="flex-1 min-w-40">
        <h3 className="font-bold text-white">{item.name}</h3>
        <p className={`text-sm font-bold ${low ? 'text-rose-400' : 'text-emerald-400'}`}>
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

const StockTab = ({ items, onChange, onError }) => (
  <div className="space-y-4">
    {!items.length && <p className="text-slate-400">এখনো কোনো ingredient নেই।</p>}
    {items.map((item) => <StockRow key={item.id} item={item} onChange={onChange} onError={onError} />)}
  </div>
);

export default StockTab;