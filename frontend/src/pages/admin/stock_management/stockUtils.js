// kg/লিটারে লিখলে base unit-এ (GM/ML) বদলে যাবে
export const units = { GM: [['কেজি', 1000], ['গ্রাম', 1]], ML: [['লিটার', 1000], ['মিলি', 1]], PCS: [['পিস', 1]] };
export const show = (qty, base) => {
  const n = Number(qty);
  const [label, factor] = units[base].find(([, f]) => Math.abs(n) >= f) || units[base].at(-1);
  return `${+(n / factor).toFixed(3)} ${label}`;
};
export const inputClass = 'bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500';