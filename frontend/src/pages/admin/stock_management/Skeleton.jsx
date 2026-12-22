import React from 'react';

// data আসার আগে জায়গা ধরে রাখা ঝিকমিক বক্স
export const Skeleton = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-700/50 rounded-lg ${className}`} />
);

export const SkeletonStockRow = () => (
  <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-4 flex flex-wrap items-center gap-3">
    <div className="flex-1 min-w-40 space-y-2">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-3 w-24" />
    </div>
    <Skeleton className="h-9 w-28" />
    <Skeleton className="h-9 w-20" />
    <Skeleton className="h-9 w-16" />
    <Skeleton className="h-9 w-24" />
  </div>
);

export const SkeletonTableRows = ({ cols, rows = 5 }) =>
  Array.from({ length: rows }, (_, r) => (
    <tr key={r} className="border-t border-slate-800">
      {Array.from({ length: cols }, (_, c) => (
        <td key={c} className="p-3"><Skeleton className="h-4 w-full max-w-[120px]" /></td>
      ))}
    </tr>
  ));
