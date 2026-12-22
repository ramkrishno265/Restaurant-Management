import React, { useState } from 'react';
import usePagedFetch from './usePagedFetch';
import Pagination from './Pagination';
import { SkeletonTableRows } from './Skeleton';
import { show, formatDate, inputClass } from './stockUtils';

const FILTERS = [
  ['', 'সব হিসাব'],
  ['low', 'কম বা শেষ হওয়া item'],
  ['purchase', 'কেনা'],
  ['waste', 'নষ্ট'],
  ['order', 'অর্ডারে খরচ'],
];

const label = (m) => (m.orderId ? `অর্ডার #${m.orderId}` : m.note === 'Purchase' ? 'কেনা' : m.note === 'Waste' ? 'নষ্ট' : m.note || '—');

const MovementHistory = ({ refreshKey, fixedType }) => {
  const [pickedType, setType] = useState('');
  const type = fixedType ?? pickedType;
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const { rows, total, loading, error } = usePagedFetch('/ingredients/movements', { page, limit, type }, refreshKey);

  return (
    <div className="space-y-3">
      {fixedType === undefined && (
        <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className={inputClass}>
          {FILTERS.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      )}
      {error && <p className="text-rose-400 text-sm">{error}</p>}
      <div className="overflow-x-auto border border-slate-700 rounded-2xl">
        <table className="w-full text-sm text-slate-300">
          <thead className="bg-slate-800 text-left text-xs text-slate-400">
            <tr>{['তারিখ', 'জিনিস', 'কারণ', 'পরিবর্তন'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
          </thead>
          <tbody className={loading && rows.length ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
            {rows.map((m) => {
              const plus = Number(m.quantity) > 0;
              return (
                <tr key={m.id} className="border-t border-slate-800">
                  <td className="p-3 whitespace-nowrap">{formatDate(m.createdAt)}</td>
                  <td className="p-3">{m.ingredient.name}</td>
                  <td className="p-3">{label(m)}</td>
                  <td className={`p-3 font-bold ${plus ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {plus ? '+' : '−'} {show(Math.abs(Number(m.quantity)), m.ingredient.baseUnit)}
                  </td>
                </tr>
              );
            })}
            {loading && !rows.length && <SkeletonTableRows cols={4} />}
            {!loading && !rows.length && (
              <tr><td colSpan="4" className="p-6 text-center text-slate-500">কিছু পাওয়া যায়নি।</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} limit={limit} total={total} onPage={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} />
    </div>
  );
};

export default MovementHistory;
