// kg/লিটারে লিখলে base unit-এ (GM/ML) বদলে যাবে
export const units = { GM: [['কেজি', 1000], ['গ্রাম', 1]], ML: [['লিটার', 1000], ['মিলি', 1]], PCS: [['পিস', 1]] };
export const show = (qty, base) => {
  const n = Number(qty);
  const [label, factor] = units[base].find(([, f]) => Math.abs(n) >= f) || units[base].at(-1);
  return `${+(n / factor).toFixed(3)} ${label}`;
};
export const inputClass = 'bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500';

export const PAGE_SIZES = [10, 15, 20];
// স্টক আউট: একদম শেষ (০ বা তার নিচে)
export const isOut = (item) => Number(item.stockQty) <= 0;
// কম স্টক: আছে, কিন্তু সতর্ক সীমার সমান বা নিচে (সীমা না দিলে কম ধরা হয় না)
export const isLow = (item) =>
  !isOut(item) && item.lowStockAt != null && Number(item.stockQty) <= Number(item.lowStockAt);
export const formatDate = (d) =>
  new Date(d).toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
