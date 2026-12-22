import React, { useState } from 'react';
import usePagedFetch from './usePagedFetch';
import Pagination from './Pagination';
import { SkeletonTableRows } from './Skeleton';
import { show, formatDate } from './stockUtils';

const PurchaseHistory = ({ refreshKey }) => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const { rows, total, loading, error } = usePagedFetch('/ingredients/purchases', { page, limit }, refreshKey);

  return (
    <div className="space-y-3">
      {error && <p className="text-rose-400 text-sm">{error}</p>}
      <div className="overflow-x-auto border border-slate-700 rounded-2xl">
        <table className="w-full text-sm text-slate-300">
          <thead className="bg-slate-800 text-left text-xs text-slate-400">
            <tr>{['তারিখ', 'জিনিস', 'পরিমাণ', 'দাম', 'Supplier'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
          </thead>
          <tbody className={loading && rows.length ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-slate-800">
                <td className="p-3 whitespace-nowrap">{formatDate(p.createdAt)}</td>
                <td className="p-3">{p.ingredient.name}</td>
                <td className="p-3">{show(p.quantity, p.ingredient.baseUnit)}</td>
                <td className="p-3 font-bold text-emerald-400">৳{Number(p.totalCost).toLocaleString()}</td>
                <td className="p-3">{p.supplier || '—'}</td>
              </tr>
            ))}
            {loading && !rows.length && <SkeletonTableRows cols={5} />}
            {!loading && !rows.length && (
              <tr><td colSpan="5" className="p-6 text-center text-slate-500">কিছু পাওয়া যায়নি।</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} limit={limit} total={total} onPage={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} />
    </div>
  );
};

export default PurchaseHistory;
