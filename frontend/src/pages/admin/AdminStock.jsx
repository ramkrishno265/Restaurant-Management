import React, { useCallback, useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import API from '../../services/api';
import PurchaseTab from './stock_management/PurchaseTab';
import StockTab from './stock_management/StockTab';
import HistoryTab from './stock_management/HistoryTab';
import { Skeleton } from './stock_management/Skeleton';

const tabs = [
  ['purchase', 'Stock ও Purchase'],
  ['stock', 'বর্তমান Stock'],
  ['history', 'Purchase History'],
];

// আগের বার দেখা data এখানে থাকে, তাই পাতায় ফিরে এলে সাথে সাথে দেখায়, পেছনে নতুন data আসে
const cache = { items: null, suppliers: null, monthTotal: null };

const AdminStock = () => {
  const [items, setItems] = useState(cache.items ?? []);
  const [suppliers, setSuppliers] = useState(cache.suppliers ?? []);
  const [monthTotal, setMonthTotal] = useState(cache.monthTotal); // null = এখনো আসছে
  const [itemsLoading, setItemsLoading] = useState(!cache.items);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tab, setTab] = useState('purchase');
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);

  // তিনটা আলাদা request: যেটা আগে আসে সেটা আগে দেখায়
  const load = useCallback(() => {
    let alive = true;
    const fail = () => { if (alive) setLoadFailed(true); };
    setLoadFailed(false);

    API.get('/ingredients')
      .then(({ data }) => alive && setItems(data))
      .catch(fail)
      .finally(() => alive && setItemsLoading(false));
    API.get('/ingredients/suppliers')
      .then(({ data }) => alive && setSuppliers(data))
      .catch(fail);
    API.get('/ingredients/purchases', { params: { limit: 10 } })
      .then(({ data }) => alive && setMonthTotal(data.monthTotal))
      .catch(fail);

    return () => { alive = false; };
  }, []);

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (!itemsLoading) cache.items = items;
    cache.suppliers = suppliers;
    cache.monthTotal = monthTotal;
  }, [items, suppliers, monthTotal, itemsLoading]);

  // আপডেট হলে বদলায়, নতুন হলে যোগ করে, খালি এলে কিছু করে না
  const replace = (updated) => {
    if (!updated?.id) return;
    setItems((prev) =>
      prev.some((i) => i?.id === updated.id)
        ? prev.map((i) => (i?.id === updated.id ? updated : i))
        : [...prev, updated].sort((x, y) => x.name.localeCompare(y.name))
    );
  };

  const onStockChanged = (updated) => {
    replace(updated);
    setRefreshKey((k) => k + 1);
  };

  const onPurchased = ({ purchases: saved, ingredients, supplier }) => {
    // একই item দুবার থাকলে শেষের stock-টাই ঠিক
    const updated = new Map(ingredients.map((i) => [i.id, i]));
    setItems((prev) => [...prev.filter((i) => !updated.has(i.id)), ...updated.values()]
      .sort((x, y) => x.name.localeCompare(y.name)));
    setMonthTotal((prev) => (prev ?? 0) + saved.reduce((sum, p) => sum + Number(p.totalCost), 0));
    if (supplier) setSuppliers((prev) => [...prev.filter((s) => s.id !== supplier.id), supplier]);
    setRefreshKey((k) => k + 1);
  };

  const openTab = (key) => {
    setError('');
    setTab(key);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Package className="text-orange-500" />
          {tabs.map(([key, label]) => (
            <button type="button" key={key} onClick={() => openTab(key)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition ${
                tab === key
                  ? 'bg-orange-600 border-orange-500 text-white shadow-lg shadow-orange-600/20'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
              }`}>
              {label}
            </button>
          ))}
        </div>
        <div className="text-sm text-slate-300 flex items-center gap-1.5">
          এই মাসে কেনা:
          {monthTotal === null
            ? <Skeleton className="h-4 w-14" />
            : <b className="text-emerald-400">৳{monthTotal.toLocaleString()}</b>}
        </div>
      </div>

      {loadFailed && (
        <div className="bg-rose-950/60 border border-rose-500/40 text-rose-200 px-4 py-2 rounded-xl text-sm flex items-center justify-between gap-3">
          <span>কিছু data আনা যায়নি। ইন্টারনেট বা server দেখুন।</span>
          <button type="button" onClick={load} className="bg-rose-600 text-white px-3 py-1 rounded-lg text-xs font-bold">আবার চেষ্টা</button>
        </div>
      )}
      {error && <div className="bg-rose-950/60 border border-rose-500/40 text-rose-200 px-4 py-2 rounded-xl text-sm">{error}</div>}

      {/* hidden রাখলে tab বদলালেও লেখা মুছবে না */}
      <div className={tab === 'purchase' ? '' : 'hidden'}>
        <PurchaseTab items={items} suppliers={suppliers} itemsLoading={itemsLoading} onSaved={onPurchased} onError={setError} />
      </div>
      {tab === 'stock' && <StockTab items={items} loading={itemsLoading} onChange={onStockChanged} onError={setError} />}
      {tab === 'history' && <HistoryTab refreshKey={refreshKey} />}
    </div>
  );
};

export default AdminStock;