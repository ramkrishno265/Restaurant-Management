import React from 'react';
import { show } from './stockUtils';

const HistoryTab = ({ purchases }) => {
  if (!purchases.length) return <p className="text-slate-400">এখনো কোনো purchase নেই।</p>;

  return (
      <div className="overflow-x-auto border border-slate-700 rounded-2xl">
        <table className="w-full text-sm text-slate-300">
          <thead className="bg-slate-800 text-left text-xs text-slate-400">
            <tr>{['তারিখ', 'জিনিস', 'পরিমাণ', 'দাম', 'Supplier'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {purchases.map((p) => (
              <tr key={p.id} className="border-t border-slate-800">
                <td className="p-3">{new Date(p.createdAt).toLocaleDateString('bn-BD')}</td>
                <td className="p-3">{p.ingredient.name}</td>
                <td className="p-3">{show(p.quantity, p.ingredient.baseUnit)}</td>
                <td className="p-3">৳{Number(p.totalCost).toLocaleString()}</td>
                <td className="p-3">{p.supplier || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
  );
};

export default HistoryTab;