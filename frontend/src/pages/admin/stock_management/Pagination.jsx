import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PAGE_SIZES, inputClass } from './stockUtils';

const Pagination = ({ page, limit, total, onPage, onLimit }) => {
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = total ? (page - 1) * limit + 1 : 0;
  const to = Math.min(page * limit, total);
  const btn = 'p-2 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-transparent';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm text-slate-400">
      <label className="flex items-center gap-2">
        প্রতি পাতায়
        <select value={limit} onChange={(e) => onLimit(Number(e.target.value))} className={`${inputClass} !py-1.5`}>
          {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}টা</option>)}
        </select>
      </label>
      <span>{from}–{to} / মোট {total}টা</span>
      <div className="flex items-center gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={btn}><ChevronLeft size={16} /></button>
        <span className="font-bold text-white">{page} / {pages}</span>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className={btn}><ChevronRight size={16} /></button>
      </div>
    </div>
  );
};

export default Pagination;
