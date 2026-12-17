import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import API from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import InvoiceModal from './InvoiceModal';
import {
  Table as TableIcon,
  Plus,
  Users,
  QrCode,
  Trash2,
  ExternalLink,
  Search,
  CheckCircle2,
  XCircle,
  UserCheck,
  RotateCcw,
  Receipt,
  Wallet,
  Banknote,
  Smartphone,
  CreditCard,
  BadgeCheck,
  Phone,
  Utensils,
  UtensilsCrossed,
  Printer,
} from 'lucide-react';

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash', icon: Banknote },
  { value: 'BKASH', label: 'bKash / Nagad', icon: Smartphone },
  { value: 'CARD', label: 'Card', icon: CreditCard },
];

// ---------- Animations (scoped, no tailwind config needed) ----------
const AnimationStyles = () => (
  <style>{`
    @keyframes tbl-card-in {
      from { opacity: 0; transform: translateY(14px) scale(0.98); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes tbl-ring {
      0%   { transform: scale(1);   opacity: 0.55; }
      100% { transform: scale(1.7); opacity: 0; }
    }
    @keyframes tbl-float {
      0%, 100% { transform: translateY(0); }
      50%      { transform: translateY(-2px); }
    }
    @keyframes tbl-modal-in {
      from { opacity: 0; transform: scale(0.95) translateY(8px); }
      to   { opacity: 1; transform: scale(1) translateY(0); }
    }
    .tbl-card-in  { animation: tbl-card-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .tbl-modal-in { animation: tbl-modal-in 0.22s ease-out both; }
    .tbl-ring     { animation: tbl-ring 1.8s ease-out infinite; }
    .tbl-float    { animation: tbl-float 3s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .tbl-card-in, .tbl-modal-in, .tbl-ring, .tbl-float { animation: none !important; }
    }
  `}</style>
);

// ---------- Table icon badge (table number-er jaygay) ----------
const TableBadge = ({ occupied }) => (
  <div className="relative w-12 h-12 shrink-0">
    {occupied && (
      <span className="tbl-ring absolute inset-0 rounded-xl border border-amber-400/60" />
    )}
    <div
      className={`relative w-12 h-12 rounded-xl flex items-center justify-center border shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${
        occupied
          ? 'bg-gradient-to-br from-amber-500/30 via-orange-500/20 to-rose-500/20 border-amber-400/40 text-amber-300 shadow-amber-500/20'
          : 'bg-gradient-to-br from-emerald-500/25 via-teal-500/15 to-slate-900 border-emerald-400/30 text-emerald-300 shadow-emerald-500/10'
      }`}
    >
      <span className={occupied ? '' : 'tbl-float'}>
        {occupied ? <UtensilsCrossed size={22} strokeWidth={2.2} /> : <Utensils size={22} strokeWidth={2.2} />}
      </span>
    </div>
  </div>
);

const AdminTables = () => {
  const outletContext = useOutletContext() || {};
  const socket = useSocket();

  const getActiveRestaurantId = useCallback(() => {
    if (outletContext.restaurantId) return Number(outletContext.restaurantId);
    try {
      const savedUser = JSON.parse(localStorage.getItem('user') || 'null');
      const id = savedUser?.restaurantId || savedUser?.restaurant?.id;
      return id ? Number(id) : null;
    } catch {
      return null;
    }
  }, [outletContext.restaurantId]);

  const restaurantId = getActiveRestaurantId();

  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Add table modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState('');
  const [newCapacity, setNewCapacity] = useState('4');
  const [isCreating, setIsCreating] = useState(false);

  // Bill state: { [tableId]: { total, dueAmount, orderCount, isPaid } }
  const [billMap, setBillMap] = useState({});

  // Payment modal state
  const [payTable, setPayTable] = useState(null);
  const [payMethod, setPayMethod] = useState('CASH');
  const [isPaying, setIsPaying] = useState(false);

  // Invoice modal state
  const [invoiceTable, setInvoiceTable] = useState(null);

  // ---------- Bill fetch ----------
  const fetchBill = useCallback(
    async (tableId) => {
      try {
        const res = await API.get(`/tables/${tableId}/bill`, {
          params: restaurantId ? { restaurantId } : undefined,
        });
        const d = res.data?.data || res.data || {};
        setBillMap((prev) => ({
          ...prev,
          [tableId]: {
            total: Number(d.total || 0),
            dueAmount: Number(d.dueAmount ?? d.total ?? 0),
            orderCount: Number(d.orderCount || 0),
            isPaid: Boolean(d.isPaid),
          },
        }));
      } catch (err) {
        console.error('Fetch bill error:', err);
      }
    },
    [restaurantId]
  );

  const fetchTables = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get('/tables', {
        params: restaurantId ? { restaurantId } : undefined,
      });
      const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setTables(list);
      list.filter((t) => t.isOccupied).forEach((t) => fetchBill(t.id));
    } catch (err) {
      console.error('Fetch tables error:', err);
    } finally {
      setLoading(false);
    }
  }, [fetchBill, restaurantId]);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  // ---------- Socket ----------
  useEffect(() => {
    if (!socket) return;

    socket.emit('join_admin', restaurantId ? { restaurantId } : undefined);

    const isSameTenant = (payload) => {
      if (!restaurantId || !payload?.restaurantId) return true;
      return Number(payload.restaurantId) === Number(restaurantId);
    };

    const handleTableUpdated = (updatedTable) => {
      if (!isSameTenant(updatedTable)) return;

      setTables((prev) =>
        prev.map((t) =>
          t.id === updatedTable.id || String(t.tableNumber) === String(updatedTable.tableNumber)
            ? { ...t, ...updatedTable }
            : t
        )
      );
      if (updatedTable?.id && updatedTable.isOccupied) fetchBill(updatedTable.id);
    };

    const handleOrderChange = (data) => {
      if (!isSameTenant(data)) return;

      const tableNumber = String(
        data?.tableNumber || data?.table?.tableNumber || data?.tableId || ''
      );
      setTables((current) => {
        const target = current.find(
          (t) => String(t.tableNumber) === tableNumber || String(t.id) === tableNumber
        );
        if (target) fetchBill(target.id);
        return current;
      });
    };

    socket.on('table_updated', handleTableUpdated);
    socket.on('new_order', handleOrderChange);
    socket.on('order_status_updated', handleOrderChange);

    return () => {
      socket.off('table_updated', handleTableUpdated);
      socket.off('new_order', handleOrderChange);
      socket.off('order_status_updated', handleOrderChange);
    };
  }, [socket, fetchBill, restaurantId]);

  // ---------- Handlers ----------
  const handleAddTable = async (e) => {
    e.preventDefault();
    if (!newTableNumber.trim() || isCreating) return;

    setIsCreating(true);
    try {
      const res = await API.post('/tables', {
        tableNumber: newTableNumber.trim(),
        capacity: parseInt(newCapacity, 10),
        ...(restaurantId ? { restaurantId } : {}),
      });
      const createdTable = res.data?.table || res.data?.data || res.data;
      setTables((prev) => [...prev, createdTable]);
      alert('Table created successfully!');
      setNewTableNumber('');
      setNewCapacity('4');
      setIsModalOpen(false);
    } catch (err) {
      if (err.response?.status === 409) {
        alert('This table is already created.');
        return;
      }
      alert(err.response?.data?.message || 'Failed to create table!');
    } finally {
      setIsCreating(false);
    }
  };

  const handleClearTable = async (table) => {
    const bill = billMap[table.id];
    const hasUnpaid = bill && bill.total > 0 && !bill.isPaid;

    const msg = hasUnpaid
      ? `⚠️ এই টেবিলের ৳${bill.total} বিল এখনো পরিশোধ হয়নি!\nতবুও কি টেবিল ফাঁকা করতে চান?`
      : 'আপনি কি এই কাস্টমারকে টেবিল থেকে সরিয়ে টেবিলটি ফাঁকা করতে চান?';
    if (!window.confirm(msg)) return;

    try {
      const res = await API.patch(
        `/tables/${table.id}/clear`,
        restaurantId ? { restaurantId } : {}
      );
      if (res.data?.success !== false) {
        setTables((prev) =>
          prev.map((t) =>
            t.id === table.id
              ? {
                  ...t,
                  isOccupied: false,
                  currentCustomerName: null,
                  currentCustomerPhone: null,
                  sessionToken: null,
                }
              : t
          )
        );
        setBillMap((prev) => {
          const next = { ...prev };
          delete next[table.id];
          return next;
        });
      }
    } catch (err) {
      console.error('Clear table failed:', err);
      alert(err.response?.data?.message || 'টেবিল ফাঁকা করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    }
  };

  const openPayModal = (table) => {
    setPayMethod('CASH');
    setPayTable(table);
  };

  const handleConfirmPayment = async () => {
    if (!payTable || isPaying) return;
    setIsPaying(true);
    try {
      await API.patch(`/tables/${payTable.id}/pay`, {
        method: payMethod,
        ...(restaurantId ? { restaurantId } : {}),
      });
      setBillMap((prev) => ({
        ...prev,
        [payTable.id]: {
          ...(prev[payTable.id] || { total: 0, dueAmount: 0, orderCount: 0 }),
          dueAmount: 0,
          isPaid: true,
        },
      }));
      setPayTable(null);
    } catch (err) {
      console.error('Payment failed:', err);
      alert(err.response?.data?.message || 'Payment save korte shomossha hochhe.');
    } finally {
      setIsPaying(false);
    }
  };

  const handleDeleteTable = async (id) => {
    if (!window.confirm('আপনি কি নিশ্চিত যে এই টেবিলটি মুছে ফেলতে চান?')) return;
    try {
      await API.delete(`/tables/${id}`, {
        params: restaurantId ? { restaurantId } : undefined,
        data: restaurantId ? { restaurantId } : undefined,
      });
      setTables((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error('Delete table failed:', err);
      alert(err.response?.data?.message || 'টেবিল মুছে ফেলা যায়নি।');
    }
  };

  const copyQRLink = (tableNumber) => {
    const query = restaurantId ? `?restaurantId=${restaurantId}` : '';
    const url = `${window.location.origin}/table/${tableNumber}${query}`;
    navigator.clipboard.writeText(url);
    alert(`টেবিল #${tableNumber}-এর লিঙ্ক কপি হয়েছে:\n${url}`);
  };

  const filteredTables = tables.filter((t) =>
    t.tableNumber.toString().toLowerCase().includes(searchQuery.toLowerCase())
  );

  // ---------- Bill block (card-er bhetore) ----------
  const renderBillSection = (table) => {
    const bill = billMap[table.id];
    const total = bill?.total ?? 0;
    const isPaid = bill?.isPaid ?? false;
    const orderCount = bill?.orderCount ?? 0;

    return (
      <div className="border-t border-amber-500/20 pt-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/25 text-orange-400 flex items-center justify-center">
              <Receipt size={16} />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Bill</p>
              <p className="text-lg font-black text-white leading-tight">৳{total}</p>
            </div>
          </div>

          {orderCount > 0 &&
            (isPaid ? (
              <span className="inline-flex items-center gap-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-extrabold px-2 py-1 rounded-full">
                <BadgeCheck size={12} /> PAID
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-extrabold px-2 py-1 rounded-full">
                <Wallet size={12} /> UNPAID
              </span>
            ))}
        </div>

        <p className="text-[11px] text-slate-400">
          {orderCount > 0 ? `${orderCount} ti order` : 'Ekhono kono order nei'}
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => openPayModal(table)}
            disabled={orderCount === 0 || isPaid || (bill?.dueAmount ?? total) <= 0}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed active:scale-95 text-white text-xs font-bold py-2 rounded-xl flex items-center justify-center gap-1.5 transition shadow"
          >
            <Wallet size={13} /> {isPaid ? 'Paid' : 'Payment'}
          </button>
          <button
            type="button"
            onClick={() => handleClearTable(table)}
            className="bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-bold py-2 rounded-xl flex items-center justify-center gap-1.5 transition shadow"
            title="কাস্টমার সরান ও টেবিল খালি করুন"
          >
            <RotateCcw size={13} /> Clear Table
          </button>

          {orderCount > 0 && (
            <button
              type="button"
              onClick={() => setInvoiceTable(table)}
              className="col-span-2 bg-slate-900 hover:bg-slate-700 border border-slate-700 hover:border-orange-500/40 active:scale-95 text-slate-200 text-xs font-bold py-2 rounded-xl flex items-center justify-center gap-1.5 transition"
            >
              <Printer size={13} className="text-orange-400" /> Print Invoice
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <AnimationStyles />

      {/* 1. HEADER */}
      <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-6 shadow-xl flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <TableIcon className="text-orange-500" size={22} /> Table Management
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            রেস্তোরাঁর মোট টেবিল সংখ্যা, সিট ক্যাপাসিটি এবং লাইভ কাস্টমার স্ট্যাটাস পরিচালনা করুন।
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="bg-orange-600 hover:bg-orange-500 active:scale-95 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-lg shadow-orange-600/20 transition"
        >
          <Plus size={18} /> নতুন টেবিল যোগ করুন
        </button>
      </div>

      {/* 2. STATS & SEARCH */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="relative w-full sm:w-72">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="টেবিল নম্বর খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-orange-500 transition"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <span className="bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold px-3 py-1.5 rounded-lg">
            মোট টেবিল: <strong className="text-white">{tables.length}</strong>
          </span>
          <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold px-3 py-1.5 rounded-lg">
            ফাঁকা আছে: <strong className="text-emerald-400">{tables.filter((t) => !t.isOccupied).length}</strong>
          </span>
        </div>
      </div>

      {/* 3. TABLE GRID */}
      {loading && tables.length === 0 ? (
        <div className="text-center text-slate-400 text-sm py-12">Loading...</div>
      ) : filteredTables.length === 0 ? (
        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-12 text-center text-slate-400">
          কোনো টেবিল পাওয়া যায়নি।
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filteredTables.map((table, index) => (
            <div
              key={table.id}
              style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
              className={`tbl-card-in bg-gradient-to-b from-slate-800 to-slate-800/80 border rounded-2xl p-5 flex flex-col justify-between transition duration-300 shadow-lg relative overflow-hidden group hover:-translate-y-1 hover:shadow-2xl ${
                table.isOccupied
                  ? 'border-amber-500/40 bg-amber-950/10 hover:shadow-amber-500/10'
                  : 'border-slate-700/80 hover:border-emerald-500/40 hover:shadow-emerald-500/10'
              }`}
            >
              {/* soft corner glow */}
              <div
                className={`pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-40 transition-opacity duration-500 group-hover:opacity-70 ${
                  table.isOccupied ? 'bg-amber-500/25' : 'bg-emerald-500/20'
                }`}
              />

              <div className="relative">
                {/* Header */}
                <div className="flex justify-between items-start mb-3 gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <TableBadge occupied={table.isOccupied} />
                    <div className="min-w-0">
                      <h3 className="font-bold text-white text-base truncate" title={`টেবিল ${table.tableNumber}`}>
                        টেবিল {table.tableNumber}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                        <Users size={14} className="text-slate-400" />
                        <span>{table.capacity} জনের সিট</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteTable(table.id)}
                    className="shrink-0 text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-700/50 transition opacity-0 group-hover:opacity-100"
                    title="টেবিল মুছুন"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {/* Occupied / Available */}
                <div className="my-3">
                  {table.isOccupied ? (
                    <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-3 space-y-3 backdrop-blur-sm">
                      <span className="text-[11px] font-extrabold text-amber-400 flex items-center gap-1.5">
                        <span className="relative flex h-2 w-2">
                          <span className="tbl-ring absolute inline-flex h-full w-full rounded-full bg-amber-400" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400" />
                        </span>
                        <XCircle size={13} /> কাস্টমার আছে (Occupied)
                      </span>

                      <div className="border-t border-amber-500/20 pt-2 text-xs">
                        <p className="font-bold text-white flex items-center gap-1.5">
                          <UserCheck size={13} className="text-orange-400" />
                          {table.currentCustomerName || 'Guest Customer'}
                        </p>
                        <p className="text-slate-400 text-[11px] mt-1 flex items-center gap-1.5">
                          <Phone size={11} className="text-slate-500" />
                          {table.currentCustomerPhone || 'N/A'}
                        </p>
                      </div>

                      {renderBillSection(table)}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-3 py-2 rounded-xl text-xs font-bold">
                      <CheckCircle2 size={15} /> ফাঁকা আছে (Available)
                    </div>
                  )}
                </div>
              </div>

              {/* QR actions */}
              <div className="relative pt-3 border-t border-slate-700/80 flex items-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => copyQRLink(table.tableNumber)}
                  className="flex-1 bg-slate-900 hover:bg-slate-700 text-slate-200 border border-slate-700 hover:border-orange-500/40 text-xs font-bold py-2 rounded-xl flex items-center justify-center gap-1.5 transition active:scale-95"
                >
                  <QrCode size={14} className="text-orange-400" /> QR Link
                </button>

                <a
                  href={`/table/${table.tableNumber}${restaurantId ? `?restaurantId=${restaurantId}` : ''}`}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-slate-900 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 hover:border-orange-500/40 p-2 rounded-xl transition active:scale-95"
                  title="কাস্টমার ভিউ প্রাকদর্শন করুন"
                >
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. ADD TABLE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="tbl-modal-in bg-slate-900 border border-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl relative">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4 mb-5">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <TableIcon className="text-orange-500" size={20} /> নতুন টেবিল যুক্ত করুন
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddTable} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">টেবিল নম্বর / আইডি</label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: 5, 6A, T-12"
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 transition"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">
                  বসার ক্ষমতা (Capacity / Seats)
                </label>
                <select
                  value={newCapacity}
                  onChange={(e) => setNewCapacity(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-orange-500 transition"
                >
                  <option value="2">২ জন (Small Table)</option>
                  <option value="4">৪ জন (Standard Table)</option>
                  <option value="6">৬ জন (Family Table)</option>
                  <option value="8">৮ জন (Large Party)</option>
                  <option value="12">১২+ জন (VIP / Banquet)</option>
                </select>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-3 rounded-xl font-bold text-sm transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex-1 bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white py-3 rounded-xl font-bold text-sm shadow-lg shadow-orange-600/20 transition"
                >
                  {isCreating ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. PAYMENT MODAL */}
      {payTable && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => !isPaying && setPayTable(null)}
        >
          <div
            className="tbl-modal-in bg-slate-900 border border-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Wallet className="text-emerald-500" size={18} /> Payment — Table #{payTable.tableNumber}
              </h3>
              <button
                type="button"
                onClick={() => setPayTable(null)}
                disabled={isPaying}
                className="text-slate-400 hover:text-white font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-4 text-center">
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                {payTable.currentCustomerName || 'Guest Customer'}
              </p>
              <p className="text-3xl font-black text-emerald-400 mt-1">
                ৳{billMap[payTable.id]?.dueAmount ?? 0}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {billMap[payTable.id]?.orderCount ?? 0} ti order
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-300 mb-2">Payment Method</p>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map(({ value, label, icon: Icon }) => (
                  <button
                    type="button"
                    key={value}
                    onClick={() => setPayMethod(value)}
                    className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border text-[11px] font-bold transition active:scale-95 ${
                      payMethod === value
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon size={18} />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setPayTable(null)}
                disabled={isPaying}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-3 rounded-xl font-bold text-sm transition"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleConfirmPayment}
                disabled={isPaying}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800/80 text-white py-3 rounded-xl font-bold text-sm shadow-lg shadow-emerald-600/20 transition"
              >
                {isPaying ? 'Processing...' : 'Payment Nishchit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. INVOICE MODAL */}
      {invoiceTable && (
        <InvoiceModal
          table={invoiceTable}
          restaurantId={restaurantId}
          onClose={() => setInvoiceTable(null)}
        />
      )}
    </div>
  );
};

export default AdminTables;