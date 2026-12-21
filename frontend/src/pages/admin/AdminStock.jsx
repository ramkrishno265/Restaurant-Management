import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import API from '../../services/api';
import PurchaseTab from './stock_management/PurchaseTab';
import StockTab from './stock_management/StockTab';
import HistoryTab from './stock_management/HistoryTab';

const tabs = [
  ['purchase', 'Stock ও Purchase'],
  ['stock', 'বর্তমান Stock'],
  ['history', 'Purchase History'],
];

const AdminStock = () => {
  const [items, setItems] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [monthTotal, setMonthTotal] = useState(0);
  const [suppliers, setSuppliers] = useState([]);
  const [tab, setTab] = useState('purchase');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const showError = (err) => setError(err.response?.data?.message || 'করা যায়নি।');

  useEffect(() => {
    Promise.all([API.get('/ingredients'), API.get('/ingredients/purchases'), API.get('/ingredients/suppliers')])
      .then(([ing, pur, sup]) => {
        setSuppliers(sup.data);
        setItems(ing.data);
        setPurchases(pur.data.purchases);
        setMonthTotal(pur.data.monthTotal);
      })
      .catch(showError)
      .finally(() => setLoading(false));
  }, []);

  const replace = (updated) => setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));

  const onPurchased = ({ purchase, ingredient, supplier }) => {
    if (supplier) setSuppliers((prev) => [...prev.filter((s) => s.id !== supplier.id), supplier]);
    replace(ingredient);
    setPurchases((prev) => [purchase, ...prev]);
    setMonthTotal((prev) => prev + Number(purchase.totalCost));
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
        <p className="text-sm text-slate-300">এই মাসে কেনা: <b className="text-emerald-400">৳{monthTotal.toLocaleString()}</b></p>
      </div>

      {error && <div className="bg-rose-950/60 border border-rose-500/40 text-rose-200 px-4 py-2 rounded-xl text-sm">{error}</div>}

      {loading ? (
        <p className="text-slate-400">লোড হচ্ছে...</p>
      ) : (
        <>
          {tab === 'purchase' && (
            <PurchaseTab items={items} suppliers={suppliers} onSaved={onPurchased}
              onIngredientAdded={(data) => setItems((prev) => [...prev, data])} onError={setError} />
          )}
          {tab === 'stock' && <StockTab items={items} onChange={replace} onError={setError} />}
          {tab === 'history' && <HistoryTab purchases={purchases} />}
        </>
      )}
    </div>
  );
};

export default AdminStock;