import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2, CheckCircle2, ShoppingBag } from 'lucide-react';
import API from '../../../services/api';
import { units, show, inputClass } from './stockUtils';

const defaultBaseUnits = Object.keys(units); // যেমন: ['g', 'ml', 'pcs'] বা আপনার stockUtils অনুযায়ী

const createEmptyRow = () => {
  const baseUnit = defaultBaseUnits[0];
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    selectedItem: null, // আগের থাকা আইটেম সিলেক্ট করলে এখানে থাকবে
    baseUnit,
    factor: units[baseUnit][0][1],
    qty: '',
    unitPrice: '',
    totalPrice: '',
    lastEdited: 'unit', // 'unit' | 'total'
    showSuggest: false,
  };
};

const PurchaseEntryRow = ({
  row,
  items,
  onUpdate,
  onRemove,
  canRemove,
}) => {
  const suggestions = useMemo(() => {
    const q = row.name.trim().toLowerCase();
    if (!q) return items.slice(0, 6);
    return items
      .filter((it) => it.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [items, row.name]);

  const recalc = (next) => {
    const q = Number(next.qty);
    const u = Number(next.unitPrice);
    const t = Number(next.totalPrice);

    if (!(q > 0)) {
      return next;
    }

    if (next.lastEdited === 'unit' && next.unitPrice !== '' && !Number.isNaN(u)) {
      next.totalPrice = (q * u).toFixed(2);
    } else if (next.lastEdited === 'total' && next.totalPrice !== '' && !Number.isNaN(t)) {
      next.unitPrice = (t / q).toFixed(2);
    }
    return next;
  };

  const handleNameChange = (value) => {
    const exactMatch = items.find(
      (it) => it.name.trim().toLowerCase() === value.trim().toLowerCase()
    );
    const next = {
      ...row,
      name: value,
      selectedItem: exactMatch || null,
      showSuggest: true,
    };
    if (exactMatch && exactMatch.baseUnit !== row.baseUnit) {
      next.baseUnit = exactMatch.baseUnit;
      next.factor = units[exactMatch.baseUnit][0][1];
    }
    onUpdate(next);
  };

  const handleSelectSuggestion = (item) => {
    const next = {
      ...row,
      name: item.name,
      selectedItem: item,
      baseUnit: item.baseUnit,
      factor: units[item.baseUnit][0][1],
      showSuggest: false,
    };
    onUpdate(next);
  };

  const handleQtyChange = (value) => {
    onUpdate(recalc({ ...row, qty: value }));
  };

  const handleUnitPriceChange = (value) => {
    const next = { ...row, unitPrice: value, lastEdited: 'unit' };
    if (value === '') {
      next.totalPrice = '';
      return onUpdate(next);
    }
    onUpdate(recalc(next));
  };

  const handleTotalPriceChange = (value) => {
    const next = { ...row, totalPrice: value, lastEdited: 'total' };
    if (value === '') {
      next.unitPrice = '';
      return onUpdate(next);
    }
    onUpdate(recalc(next));
  };

  const handleUnitSelect = (e) => {
    const newFactor = Number(e.target.value);
    onUpdate({ ...row, factor: newFactor });
  };

  const isExisting = Boolean(row.selectedItem);

  return (
    <div className="bg-slate-900/70 border border-slate-700/80 rounded-2xl p-3 flex flex-wrap lg:flex-nowrap items-start gap-2.5 relative">
      {/* আইটেম নাম + অটো-সাজেস্ট */}
      <div className="relative flex-1 min-w-[200px]">
        <label className="text-[11px] text-slate-400 block mb-1">
          আইটেমের নাম {isExisting ? (
            <span className="text-emerald-400 ml-1">• আগের আইটেম</span>
          ) : row.name.trim() ? (
            <span className="text-amber-400 ml-1">• নতুন যোগ হবে</span>
          ) : null}
        </label>
        <input
          type="text"
          placeholder="যেমন: মুরগি, তেল, পেঁয়াজ..."
          value={row.name}
          onFocus={() => onUpdate({ ...row, showSuggest: true })}
          onBlur={() => setTimeout(() => onUpdate({ ...row, showSuggest: false }), 150)}
          onChange={(e) => handleNameChange(e.target.value)}
          className={`${inputClass} w-full`}
        />

        {row.showSuggest && suggestions.length > 0 && (
          <div className="absolute z-30 left-0 right-0 mt-1 bg-slate-800 border border-slate-600 rounded-xl shadow-xl max-h-52 overflow-y-auto">
            {suggestions.map((it) => (
              <button
                key={it.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelectSuggestion(it)}
                className="w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-slate-700 flex items-center justify-between"
              >
                <span className="font-medium">{it.name}</span>
                <span className="text-xs text-slate-400">
                  আছে: {show(it.stockQty, it.baseUnit)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* পরিমাণ */}
      <div className="w-24">
        <label className="text-[11px] text-slate-400 block mb-1">পরিমাণ</label>
        <input
          type="number"
          min="0"
          step="any"
          placeholder="0"
          value={row.qty}
          onChange={(e) => handleQtyChange(e.target.value)}
          className={`${inputClass} w-full`}
        />
      </div>

      {/* ইউনিট */}
      <div className="w-28">
        <label className="text-[11px] text-slate-400 block mb-1">ইউনিট</label>
        <select
          value={row.factor}
          onChange={handleUnitSelect}
          className={`${inputClass} w-full`}
        >
          {units[row.baseUnit].map(([label, f]) => (
            <option key={label} value={f}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* ইউনিট প্রাইস */}
      <div className="w-28">
        <label className="text-[11px] text-slate-400 block mb-1">একক দর (৳)</label>
        <input
          type="number"
          min="0"
          step="any"
          placeholder="0.00"
          value={row.unitPrice}
          onChange={(e) => handleUnitPriceChange(e.target.value)}
          className={`${inputClass} w-full`}
        />
      </div>

      {/* মোট দাম */}
      <div className="w-32">
        <label className="text-[11px] text-slate-400 block mb-1">মোট দাম (৳)</label>
        <input
          type="number"
          min="0"
          step="any"
          placeholder="0.00"
          value={row.totalPrice}
          onChange={(e) => handleTotalPriceChange(e.target.value)}
          className={`${inputClass} w-full font-bold text-emerald-300`}
        />
      </div>

      {/* রো ডিলিট */}
      <div className="pt-5">
        <button
          type="button"
          disabled={!canRemove}
          onClick={onRemove}
          className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-500/50 disabled:opacity-30"
          title="মুছে ফেলুন"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
};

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

const StockTab = ({ items, onChange, onError }) => {
  const [rows, setRows] = useState([createEmptyRow()]);
  const [saving, setSaving] = useState(false);

  const grandTotal = useMemo(
    () =>
      rows.reduce((sum, r) => {
        const val = Number(r.totalPrice);
        return sum + (Number.isFinite(val) ? val : 0);
      }, 0),
    [rows]
  );

  const updateRow = (id, updated) => {
    setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
  };

  const addRow = () => {
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  const removeRow = (id) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleSaveAll = async () => {
    const validRows = rows.filter((r) => r.name.trim() && Number(r.qty) > 0);
    if (!validRows.length) {
      return onError('কমপক্ষে একটি আইটেমের নাম ও সঠিক পরিমাণ লিখুন।');
    }

    setSaving(true);
    onError('');

    try {
      for (const row of validRows) {
        const finalQty = Number(row.qty) * Number(row.factor);
        const totalCost = Number(row.totalPrice) || 0;
        const unitCost = Number(row.unitPrice) || (finalQty > 0 ? totalCost / finalQty : 0);

        if (row.selectedItem) {
          // বিদ্যমান আইটেমে স্টক যোগ
          const { data } = await API.post(`/ingredients/${row.selectedItem.id}/stock`, {
            quantity: finalQty,
            unitCost,
            totalCost,
            note: 'Market Purchase',
          });
          onChange(data);
        } else {
          // নতুন আইটেম তৈরি করে স্টক যোগ
          const { data } = await API.post('/ingredients', {
            name: row.name.trim(),
            baseUnit: row.baseUnit,
            stockQty: finalQty,
            unitCost,
            totalCost,
          });
          onChange(data);
        }
      }

      setRows([createEmptyRow()]);
    } catch (err) {
      onError(err.response?.data?.message || 'বাজার এন্ট্রি সেভ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* বাজার / স্টক এন্ট্রি কার্ড */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="text-emerald-400" size={20} />
            <h2 className="font-bold text-white text-base">নতুন বাজার / স্টক এন্ট্রি</h2>
          </div>
          <span className="text-xs text-slate-400">আইটেম: {rows.length} টি</span>
        </div>

        <div className="space-y-2.5">
          {rows.map((row) => (
            <PurchaseEntryRow
              key={row.id}
              row={row}
              items={items}
              canRemove={rows.length > 1}
              onUpdate={(updated) => updateRow(row.id, updated)}
              onRemove={() => removeRow(row.id)}
            />
          ))}
        </div>

        {/* নিচের অ্যাকশন ও মোট বাজারের হিসাব */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-700/80">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 border border-slate-600 text-slate-200 hover:bg-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold"
          >
            <Plus size={15} /> আরেকটি আইটেম যোগ করুন
          </button>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-right">
              <p className="text-[11px] text-slate-400">সর্বমোট বাজার</p>
              <p className="text-xl font-extrabold text-emerald-400">
                ৳ {grandTotal.toLocaleString('bn-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50"
            >
              <CheckCircle2 size={16} />
              {saving ? 'সেভ হচ্ছে...' : 'বাজার সেভ করুন'}
            </button>
          </div>
        </div>
      </div>

      {/* বিদ্যমান স্টক লিস্ট */}
      <div className="space-y-3">
        {!items.length && <p className="text-slate-400">এখনো কোনো ingredient নেই।</p>}
        {items.map((item) => (
          <StockRow key={item.id} item={item} onChange={onChange} onError={onError} />
        ))}
      </div>
    </div>
  );
};

export default StockTab;