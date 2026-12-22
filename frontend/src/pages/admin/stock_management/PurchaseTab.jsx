import React, { useState } from 'react';
import { Plus, Trash2, Check, Phone, ShoppingCart } from 'lucide-react';
import API from '../../../services/api';
import { inputClass } from './stockUtils';

const UNITS = [
  { label: 'কেজি', base: 'GM', factor: 1000 },
  { label: 'গ্রাম', base: 'GM', factor: 1 },
  { label: 'লিটার', base: 'ML', factor: 1000 },
  { label: 'মিলি', base: 'ML', factor: 1 },
  { label: 'পিস', base: 'PCS', factor: 1 },
];

let nextKey = 1;
const newRow = () => ({ key: nextKey++, name: '', unit: 'কেজি', quantity: '', unitPrice: '', total: '', priceMode: 'unit' });
const round = (n) => +n.toFixed(2);
const findItem = (items, name) => items.find((i) => i.name.trim().toLowerCase() === name.trim().toLowerCase());

// যেটা শেষে লেখা হয়েছে সেটা ঠিক থাকবে, অন্যটা হিসাব হবে
const calculate = (row) => {
  const qty = Number(row.quantity);
  if (row.priceMode === 'unit')
    return { ...row, total: qty > 0 && row.unitPrice !== '' ? round(qty * Number(row.unitPrice)) : '' };
  return { ...row, unitPrice: qty > 0 && row.total !== '' ? round(Number(row.total) / qty) : '' };
};

const Field = ({ label, className = '', children }) => (
  <div className={className}>
    <label className="block text-[11px] font-bold text-slate-400 mb-1">{label}</label>
    {children}
  </div>
);

const ItemRow = ({ row, number, items, itemsLoading, canRemove, onChange, onRemove }) => {
  const [open, setOpen] = useState(false);
  const found = findItem(items, row.name);
  const unitList = found ? UNITS.filter((u) => u.base === found.baseUnit) : UNITS;
  const typed = row.name.trim().toLowerCase();
  const matches = typed && !found ? items.filter((i) => i.name.toLowerCase().includes(typed)).slice(0, 6) : [];

  const setName = (name) => {
    const item = findItem(items, name);
    const unit = item && UNITS.find((u) => u.label === row.unit).base !== item.baseUnit
      ? UNITS.find((u) => u.base === item.baseUnit).label
      : row.unit;
    onChange({ ...row, name, unit });
  };
  const set = (patch) => onChange(calculate({ ...row, ...patch }));

  return (
    <div className="grid grid-cols-2 md:grid-cols-12 gap-3 bg-slate-900/60 border border-slate-700/70 rounded-2xl p-3">
      <Field label={`${number}. জিনিসের নাম`} className="col-span-2 md:col-span-4 relative">
        <input value={row.name} autoComplete="off" placeholder="যেমন: আটা"
          onChange={(e) => { setName(e.target.value); setOpen(true); }}
          onBlur={() => setOpen(false)} className={`${inputClass} w-full`} />
        {typed && !itemsLoading && (
          <span className={`text-[10px] font-bold ${found ? 'text-emerald-400' : 'text-amber-400'}`}>
            {found ? '✓ আগের item' : '+ নতুন item হিসেবে যোগ হবে'}
          </span>
        )}
        {open && matches.length > 0 && (
          <ul className="absolute z-30 top-[58px] w-full bg-slate-900 border border-slate-600 rounded-xl overflow-hidden shadow-2xl">
            {matches.map((i) => (
              <li key={i.id}>
                <button type="button" onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { setName(i.name); setOpen(false); }}
                  className="w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-orange-600">
                  {i.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Field>

      <Field label="পরিমাণ" className="md:col-span-2">
        <input type="number" min="0" step="any" value={row.quantity} onChange={(e) => set({ quantity: e.target.value })} className={`${inputClass} w-full`} />
      </Field>
      <Field label="Unit" className="md:col-span-1">
        <select value={row.unit} onChange={(e) => set({ unit: e.target.value })} className={`${inputClass} w-full !px-1`}>
          {unitList.map((u) => <option key={u.label}>{u.label}</option>)}
        </select>
      </Field>
      <Field label={`দাম / ${row.unit}`} className="md:col-span-2">
        <input type="number" min="0" step="any" placeholder="৳" value={row.unitPrice}
          onChange={(e) => set({ unitPrice: e.target.value, priceMode: 'unit' })} className={`${inputClass} w-full`} />
      </Field>
      <Field label="মোট দাম" className="md:col-span-2">
        <input type="number" min="0" step="any" placeholder="৳" value={row.total}
          onChange={(e) => set({ total: e.target.value, priceMode: 'total' })} className={`${inputClass} w-full !text-emerald-400 font-bold`} />
      </Field>
      <div className="col-span-2 md:col-span-1 flex justify-end md:items-start md:pt-5">
        <button type="button" disabled={!canRemove} onClick={onRemove} title="মুছুন"
          className="p-2.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 disabled:opacity-30">
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
};

const PurchaseTab = ({ items, suppliers, itemsLoading, onSaved, onError }) => {
  const [rows, setRows] = useState(() => [newRow()]);
  const [phone, setPhone] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [showList, setShowList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');

  const digits = phone.replace(/\D/g, '');
  const known = suppliers.find((s) => s.phone === digits);
  const matches = digits && !known ? suppliers.filter((s) => s.phone.includes(digits)).slice(0, 6) : [];
  const filled = rows.filter((r) => r.name.trim());
  const grandTotal = round(rows.reduce((sum, r) => sum + Number(r.total || 0), 0));

  const submit = async (e) => {
    e.preventDefault();
    onError('');
    setSuccess('');
    if (!filled.length) return onError('অন্তত একটা জিনিসের নাম দিন।');
    const bad = filled.find((r) => !(Number(r.quantity) > 0) || r.total === '');
    if (bad) return onError(`"${bad.name}"-এর পরিমাণ আর দাম দিন।`);
    if (rows.some((r) => !r.name.trim() && (r.quantity || r.total !== ''))) return onError('একটা row-তে জিনিসের নাম বাকি আছে।');

    setBusy(true);
    try {
      const { data } = await API.post('/ingredients/purchases/bulk', {
        supplierPhone: digits,
        supplierName: known ? known.name : supplierName,
        items: filled.map((r) => {
          const found = findItem(items, r.name);
          const unit = UNITS.find((u) => u.label === r.unit);
          return {
            ingredientId: found?.id,
            name: r.name.trim(),
            baseUnit: unit.base,
            quantity: Number(r.quantity) * unit.factor,
            totalCost: Number(r.total),
          };
        }),
      });
      onSaved(data);
      setRows([newRow()]);
      setPhone('');
      setSupplierName('');
      setSuccess(`${data.purchases.length}টা item সেভ হয়েছে।`);
    } catch (err) {
      onError(err.response?.data?.message || 'Purchase সেভ করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-slate-800/60 border border-slate-700 rounded-3xl p-5 space-y-4 shadow-xl">
      <h3 className="font-bold text-white flex items-center gap-2">
        <ShoppingCart size={18} className="text-orange-500" /> আজকের বাজার
      </h3>
      {itemsLoading && (
        <p className="text-[11px] text-slate-500 animate-pulse">আগের item আর supplier-দের তালিকা আনা হচ্ছে... ততক্ষণে লিখতে পারেন।</p>
      )}

      <div className="grid md:grid-cols-2 gap-3">
        <Field label="Supplier-এর number (ঐচ্ছিক)" className="relative">
          <Phone size={14} className="absolute left-3 top-[31px] text-slate-500" />
          <input type="tel" value={phone} autoComplete="off" placeholder="01XXXXXXXXX"
            onChange={(e) => { setPhone(e.target.value); setSupplierName(''); setShowList(true); }}
            onBlur={() => setShowList(false)} className={`${inputClass} w-full !pl-9`} />
          {showList && matches.length > 0 && (
            <ul className="absolute z-30 top-[58px] w-full bg-slate-900 border border-slate-600 rounded-xl overflow-hidden shadow-2xl">
              {matches.map((s) => (
                <li key={s.id}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { setPhone(s.phone); setShowList(false); }}
                    className="w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-orange-600">
                    <b>{s.name}</b> — {s.phone}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Field>
        <Field label="Supplier-এর নাম">
          <input value={known ? known.name : supplierName} readOnly={!!known} onChange={(e) => setSupplierName(e.target.value)}
            className={`${inputClass} w-full ${known ? '!text-emerald-400' : ''}`} />
        </Field>
      </div>

      {rows.map((row, index) => (
        <ItemRow key={row.key} row={row} number={index + 1} items={items} itemsLoading={itemsLoading} canRemove={rows.length > 1}
          onChange={(updated) => { setSuccess(''); setRows((prev) => prev.map((r) => (r.key === row.key ? updated : r))); }}
          onRemove={() => setRows((prev) => prev.filter((r) => r.key !== row.key))} />
      ))}

      <button type="button" onClick={() => setRows((prev) => [...prev, newRow()])}
        className="w-full border border-dashed border-orange-500/50 text-orange-400 hover:bg-orange-500/10 py-2.5 rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5">
        <Plus size={16} /> আরেকটা item যোগ করুন
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/70 border border-emerald-500/30 rounded-2xl p-4">
        <div>
          <p className="text-xs text-slate-400">{filled.length}টা item — মোট বাজার</p>
          <p className="text-3xl font-black text-emerald-400">৳{grandTotal.toLocaleString()}</p>
        </div>
        <button disabled={busy} className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl text-sm font-bold flex items-center gap-2 disabled:opacity-50">
          <Check size={16} /> {busy ? 'সেভ হচ্ছে...' : 'বাজার সংরক্ষণ করুন'}
        </button>
      </div>
      {success && <p className="text-sm font-bold text-emerald-400">✓ {success}</p>}
    </form>
  );
};

export default PurchaseTab;
