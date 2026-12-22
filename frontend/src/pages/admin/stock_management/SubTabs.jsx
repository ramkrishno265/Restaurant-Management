import React from 'react';

const SubTabs = ({ tabs, value, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {tabs.map(([key, label, count, color = 'bg-rose-500']) => (
      <button type="button" key={key} onClick={() => onChange(key)}
        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
          value === key ? 'bg-slate-100 text-slate-900 border-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
        }`}>
        {label}
        {count != null && <span className={`ml-1.5 ${color} text-white rounded-full px-1.5 py-0.5 text-[10px]`}>{count}</span>}
      </button>
    ))}
  </div>
);

export default SubTabs;
