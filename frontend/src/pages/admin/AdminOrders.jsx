import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import API from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import {
  TrendingUp,
  CheckCircle,
  Clock,
  XCircle,
  ChefHat,
  Utensils,
  User,
  Receipt,
  Inbox,
} from 'lucide-react';

// ---------- Helpers ----------
// Socket theke ashha "adha" order (table / orderItems / customerName chhara)
// jeno purono full order-er data muche na dey, tai merge kore rakhi.
const isMissing = (v) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

const mergeOrder = (oldOrder, incoming) => {
  if (!oldOrder) return incoming;
  const merged = { ...oldOrder };
  Object.keys(incoming || {}).forEach((key) => {
    if (!isMissing(incoming[key])) merged[key] = incoming[key];
  });
  return merged;
};

// ---------- Status theme ----------
const STEPS = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'COOKING', label: 'Cooking' },
  { key: 'READY', label: 'Ready' },
];

const STATUS_THEME = {
  PENDING: {
    border: 'border-amber-500/30 hover:border-amber-500/50',
    bar: 'from-amber-400 to-orange-500',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    icon: 'from-amber-500/30 to-orange-500/10 border-amber-400/30 text-amber-300',
    dot: 'bg-amber-400',
    glow: 'hover:shadow-amber-500/10',
    step: 'bg-amber-400',
  },
  COOKING: {
    border: 'border-orange-500/30 hover:border-orange-500/50',
    bar: 'from-orange-500 to-rose-500',
    badge: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    icon: 'from-orange-500/30 to-rose-500/10 border-orange-400/30 text-orange-300',
    dot: 'bg-orange-400',
    glow: 'hover:shadow-orange-500/10',
    step: 'bg-orange-400',
  },
  READY: {
    border: 'border-blue-500/30 hover:border-blue-500/50',
    bar: 'from-blue-400 to-cyan-400',
    badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    icon: 'from-blue-500/30 to-cyan-500/10 border-blue-400/30 text-blue-300',
    dot: 'bg-blue-400',
    glow: 'hover:shadow-blue-500/10',
    step: 'bg-blue-400',
  },
  DEFAULT: {
    border: 'border-slate-700 hover:border-slate-600',
    bar: 'from-slate-500 to-slate-600',
    badge: 'bg-slate-700 text-slate-300 border-slate-600',
    icon: 'from-slate-600/30 to-slate-800 border-slate-600 text-slate-300',
    dot: 'bg-slate-400',
    glow: 'hover:shadow-slate-500/10',
    step: 'bg-slate-400',
  },
};

const getTheme = (status) => STATUS_THEME[status] || STATUS_THEME.DEFAULT;

// ---------- Animations (scoped) ----------
const AnimationStyles = () => (
  <style>{`
    @keyframes ord-card-in {
      from { opacity: 0; transform: translateY(14px) scale(0.98); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes ord-ping {
      0%   { transform: scale(1); opacity: 0.6; }
      100% { transform: scale(2.4); opacity: 0; }
    }
    .ord-card-in { animation: ord-card-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .ord-ping    { animation: ord-ping 1.6s ease-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .ord-card-in, .ord-ping { animation: none !important; }
    }
  `}</style>
);

// ---------- Small pieces ----------
const StatusBadge = ({ status }) => {
  const t = getTheme(status);
  const live = status === 'PENDING' || status === 'COOKING';
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${t.badge}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        {live && <span className={`ord-ping absolute inline-flex h-full w-full rounded-full ${t.dot}`} />}
        <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${t.dot}`} />
      </span>
      {status}
    </span>
  );
};

const ProgressSteps = ({ status }) => {
  const current = STEPS.findIndex((s) => s.key === status);
  const t = getTheme(status);
  return (
    <div className="flex items-center gap-1.5 mb-4">
      {STEPS.map((s, i) => {
        const done = current >= i;
        return (
          <div key={s.key} className="flex-1">
            <div
              className={`h-1.5 rounded-full transition-all duration-500 ${
                done ? t.step : 'bg-slate-700'
              }`}
            />
            <p
              className={`text-[10px] mt-1 font-semibold ${
                current === i ? 'text-white' : 'text-slate-500'
              }`}
            >
              {s.label}
            </p>
          </div>
        );
      })}
    </div>
  );
};

const AdminOrders = () => {
  const { orders, setOrders } = useOutletContext();
  const socket = useSocket();
  const [cookingTimes, setCookingTimes] = useState({});

  // Last known full order data (id => order)
  const orderCache = useRef(new Map());
  const refetchTimer = useRef(null);

  // ✅ Unique + safe-merged list
  const uniqueOrders = useMemo(() => {
    const map = new Map();
    (orders || []).forEach((o) => {
      const id = String(o.id);
      const merged = mergeOrder(orderCache.current.get(id), o);
      orderCache.current.set(id, merged);
      map.set(id, merged);
    });

    Array.from(orderCache.current.keys()).forEach((id) => {
      if (!map.has(id)) orderCache.current.delete(id);
    });

    return Array.from(map.values());
  }, [orders]);

  const fetchActiveOrders = useCallback(() => {
    return API.get('/orders/active')
      .then((res) => setOrders(res.data))
      .catch((err) => console.error('Error fetching orders:', err));
  }, [setOrders]);

  const scheduleRefetch = useCallback(() => {
    clearTimeout(refetchTimer.current);
    refetchTimer.current = setTimeout(fetchActiveOrders, 300);
  }, [fetchActiveOrders]);

  useEffect(() => () => clearTimeout(refetchTimer.current), []);

  // ✅ 1. Initial fetch
  useEffect(() => {
    fetchActiveOrders();
  }, [fetchActiveOrders]);

  // ✅ 2. Socket listener
  useEffect(() => {
    if (!socket) return;

    socket.emit('join_admin');

    const handleNewOrder = (newOrder) => {
      if (!newOrder?.id) {
        scheduleRefetch();
        return;
      }
      setOrders((prev) => {
        const exists = prev.some((o) => String(o.id) === String(newOrder.id));
        return exists
          ? prev.map((o) => (String(o.id) === String(newOrder.id) ? mergeOrder(o, newOrder) : o))
          : [newOrder, ...prev];
      });
      scheduleRefetch();
    };

    const handleOrderChanged = () => scheduleRefetch();

    socket.on('new_order', handleNewOrder);
    socket.on('order_status_updated', handleOrderChanged);
    socket.on('order_updated', handleOrderChanged);

    return () => {
      socket.off('new_order', handleNewOrder);
      socket.off('order_status_updated', handleOrderChanged);
      socket.off('order_updated', handleOrderChanged);
    };
  }, [socket, setOrders, scheduleRefetch]);

  // 3. Status Change Handler
  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      const payload = { status: newStatus };

      if (newStatus === 'COOKING') {
        const mins = cookingTimes[orderId] || 20;
        payload.estimatedMinutes = Number(mins);
      }

      await API.patch(`/orders/${orderId}/status`, payload);

      setOrders((prev) =>
        prev
          .map((o) =>
            String(o.id) === String(orderId)
              ? { ...o, status: newStatus, estimatedMinutes: payload.estimatedMinutes }
              : o
          )
          .filter((o) =>
            newStatus === 'SERVED' || newStatus === 'CANCELLED'
              ? String(o.id) !== String(orderId)
              : true
          )
      );

      scheduleRefetch();
    } catch (err) {
      alert('Failed to update order status');
    }
  };

  // 4. Cancel Order Handler
  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      await API.patch(`/orders/${orderId}/cancel`);
      setOrders((prev) => prev.filter((o) => String(o.id) !== String(orderId)));
    } catch (err) {
      alert('Failed to cancel order');
    }
  };

  return (
    <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-6 shadow-xl">
      <AnimationStyles />

      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <TrendingUp className="text-orange-500" size={20} /> Live Table Orders
        </h2>
        <span className="bg-slate-900/70 border border-slate-700 text-slate-300 text-xs font-semibold px-3 py-1.5 rounded-lg">
          Active: <strong className="text-white">{uniqueOrders.length}</strong>
        </span>
      </div>

      {uniqueOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-slate-500 gap-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-900/60 border border-slate-700 flex items-center justify-center">
            <Inbox size={26} />
          </div>
          <p className="text-sm">Kono active order nei ekhon.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {uniqueOrders.map((order, index) => {
            const theme = getTheme(order.status);
            const items = order.orderItems || [];
            const tableLabel = order.table?.tableNumber || order.tableId;
            const canAct = order.status !== 'SERVED' && order.status !== 'CANCELLED';

            return (
              <div
                key={order.id}
                style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
                className={`ord-card-in relative overflow-hidden bg-gradient-to-b from-slate-800 to-slate-800/80 border rounded-2xl p-5 pt-6 flex flex-col justify-between shadow-lg transition duration-300 hover:-translate-y-1 hover:shadow-2xl ${theme.border} ${theme.glow}`}
              >
                {/* top accent bar */}
                <div className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${theme.bar}`} />

                <div>
                  {/* Header: Table + Status */}
                  <div className="flex justify-between items-start gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br border flex items-center justify-center shadow-md ${theme.icon}`}
                      >
                        <Utensils size={20} strokeWidth={2.2} />
                      </div>
                      <div className="min-w-0">
                        <h3
                          className="text-base font-bold text-white truncate"
                          title={`Table ${tableLabel}`}
                        >
                          Table {tableLabel}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1 truncate">
                          <User size={12} className="shrink-0" />
                          <span className="truncate">{order.customerName || 'Guest'}</span>
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>

                  {/* Progress */}
                  <ProgressSteps status={order.status} />

                  {/* Items */}
                  <div className="mb-4">
                    <p className="text-[11px] font-bold text-slate-400 mb-2">
                      Items ({items.length})
                    </p>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 bg-slate-900/50 border border-slate-700/50 rounded-lg px-3 py-2 text-sm text-slate-200"
                        >
                          <span className="truncate">
                            {item.menuItem?.name || `Item #${item.menuItemId}`}
                          </span>
                          <span className="shrink-0 bg-orange-500/15 border border-orange-500/25 text-orange-400 text-xs font-extrabold px-2 py-0.5 rounded-md">
                            x{item.quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  {/* Cooking Time Input */}
                  {order.status === 'PENDING' && (
                    <div className="mb-3 flex items-center gap-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-700/50">
                      <Clock size={14} className="text-slate-400" />
                      <span className="text-xs text-slate-300 font-medium">Est. Mins:</span>
                      <input
                        type="number"
                        min="1"
                        defaultValue={cookingTimes[order.id] || 20}
                        onChange={(e) =>
                          setCookingTimes((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        className="w-16 bg-slate-800 border border-slate-700 text-white text-xs px-2 py-1 rounded-lg focus:outline-none focus:border-orange-500 transition"
                      />
                    </div>
                  )}

                  {order.status === 'COOKING' && order.estimatedMinutes ? (
                    <div className="mb-3 flex items-center gap-2 text-xs text-orange-300 bg-orange-500/10 border border-orange-500/20 px-3 py-2 rounded-xl">
                      <Clock size={13} /> Est. {order.estimatedMinutes} min
                    </div>
                  ) : null}

                  {/* Total & Actions */}
                  <div className="pt-3 border-t border-slate-700/80 flex flex-col gap-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-slate-400 flex items-center gap-1.5">
                        <Receipt size={14} className="text-orange-400" /> Total Bill
                      </span>
                      <p className="text-xl font-black text-white">৳{order.totalAmount ?? 0}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {order.status === 'PENDING' && (
                        <button
                          onClick={() => updateOrderStatus(order.id, 'COOKING')}
                          className="flex-1 bg-orange-600 hover:bg-orange-500 active:scale-95 text-white font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-orange-600/20 transition"
                        >
                          <ChefHat size={14} /> Start Cooking
                        </button>
                      )}

                      {order.status === 'COOKING' && (
                        <button
                          onClick={() => updateOrderStatus(order.id, 'READY')}
                          className="flex-1 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-blue-600/20 transition"
                        >
                          <CheckCircle size={14} /> Mark Ready
                        </button>
                      )}

                      {canAct && (
                        <button
                          onClick={() => updateOrderStatus(order.id, 'SERVED')}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/20 transition"
                        >
                          <CheckCircle size={14} /> Mark Served
                        </button>
                      )}

                      {canAct && (
                        <button
                          onClick={() => handleCancelOrder(order.id)}
                          className="bg-rose-500/10 hover:bg-rose-500/20 active:scale-95 text-rose-400 border border-rose-500/30 p-2.5 rounded-xl transition"
                          title="Cancel Order"
                        >
                          <XCircle size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminOrders;