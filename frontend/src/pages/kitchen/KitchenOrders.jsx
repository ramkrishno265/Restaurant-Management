import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useLayoutEffect
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChefHat,
  Clock,
  Flame,
  CheckCircle2,
  BellRing,
  LogOut,
  RefreshCw,
  Utensils,
  AlertTriangle,
  Search,
  Timer,
  Check,
  ListChecks
} from 'lucide-react';
import API from '../../services/api';
import { useSocket } from '../../context/SocketContext';

/* ------------------------------------------------------------------ */
/* Animations (CSS keyframes)                                          */
/* ------------------------------------------------------------------ */
const KDS_STYLES = `
@keyframes kds-bump { 0%{transform:scale(1)} 40%{transform:scale(1.35)} 100%{transform:scale(1)} }
.kds-bump{ animation: kds-bump .45s ease-out; display:inline-block; }

@keyframes kds-burst { 0%{transform:scale(.75);opacity:.95} 100%{transform:scale(1.25);opacity:0} }
.kds-burst{ animation: kds-burst .9s ease-out both; }

@keyframes kds-particle {
  0%{transform:translate(0,0) scale(1);opacity:1}
  100%{transform:translate(var(--tx),var(--ty)) scale(0);opacity:0}
}
.kds-particle{ animation: kds-particle .9s cubic-bezier(.2,.8,.3,1) both; }

@keyframes kds-badge {
  0%{transform:scale(0);opacity:0}
  30%{transform:scale(1.15);opacity:1}
  70%{transform:scale(1);opacity:1}
  100%{transform:scale(1);opacity:0}
}
.kds-badge{ animation: kds-badge 1.1s ease-out both; }

@keyframes kds-sheen { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
.kds-sheen{
  background-image: linear-gradient(110deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.35) 50%, rgba(255,255,255,0) 70%);
  background-size: 200% 100%;
  animation: kds-sheen 2.2s linear infinite;
}

@keyframes kds-alert {
  0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,0)}
  50%{box-shadow:0 0 0 5px rgba(239,68,68,.22)}
}
.kds-alert{ animation: kds-alert 1.6s ease-in-out infinite; }

@keyframes kds-flame { 0%,100%{transform:scale(1) rotate(-4deg)} 50%{transform:scale(1.18) rotate(4deg)} }
.kds-flame{ animation: kds-flame 1.1s ease-in-out infinite; }

@media (prefers-reduced-motion: reduce) {
  .kds-bump,.kds-burst,.kds-particle,.kds-badge,.kds-sheen,.kds-alert,.kds-flame{ animation:none !important; }
}
`;

/* ------------------------------------------------------------------ */
/* FLIP engine: cards smoothly fly between columns                     */
/* ------------------------------------------------------------------ */
// প্রতিটি কার্ডের শেষ পজিশন (page coordinates) মনে রাখে।
// কার্ড এক কলাম থেকে অন্য কলামে গেলে নতুন কলামে mount হওয়ার সময় পুরোনো পজিশন থেকে উড়ে আসে।
const lastRects = new Map();

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useFlip(wrapRef, cardRef, id, status, index, onLanded) {
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const card = cardRef.current;
    if (!wrap || !card) return;

    // wrapper-এ কোনো transform নেই, তাই এটা সবসময় আসল layout পজিশন দেয়
    const r = wrap.getBoundingClientRect();
    const cur = { x: r.left + window.scrollX, y: r.top + window.scrollY, status };
    const prev = lastRects.get(id);
    lastRects.set(id, cur);

    if (prefersReducedMotion() || !card.animate) return;

    // ১. একদম নতুন কার্ড → নিচ থেকে fade-up
    if (!prev) {
      card.animate(
        [
          { opacity: 0, transform: 'translateY(18px) scale(.97)' },
          { opacity: 1, transform: 'none' }
        ],
        {
          duration: 450,
          delay: Math.min(index, 6) * 50,
          easing: 'cubic-bezier(.22,1,.36,1)',
          fill: 'backwards'
        }
      );
      return;
    }

    const dx = prev.x - cur.x;
    const dy = prev.y - cur.y;

    // ২. কলাম বদলেছে → উড়ে এসে বসবে
    if (prev.status !== status) {
      card.style.zIndex = '40';
      const anim = card.animate(
        [
          {
            transform: `translate(${dx}px, ${dy}px) scale(1.04) rotate(${dx > 0 ? 1.5 : -1.5}deg)`,
            opacity: 0.85,
            offset: 0
          },
          {
            transform: `translate(${dx * 0.35}px, ${dy * 0.35}px) scale(1.06) rotate(${dx > 0 ? -1 : 1}deg)`,
            opacity: 1,
            offset: 0.45
          },
          { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 1 }
        ],
        { duration: 750, easing: 'cubic-bezier(.22,1,.36,1)' }
      );
      const reset = () => {
        card.style.zIndex = '';
      };
      anim.onfinish = reset;
      anim.oncancel = reset;
      if (onLanded) onLanded(status);
      return;
    }

    // ৩. শুধু জায়গা সরেছে (পাশের কার্ড চলে গেছে) → smooth slide
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      card.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0,0)' }],
        { duration: 350, easing: 'cubic-bezier(.22,1,.36,1)' }
      );
    }
  });

  // unmount হলে একটু পরে মুছবে (নতুন কলামে mount হওয়ার জন্য সময় দিতে)
  useEffect(() => {
    return () => {
      const entry = lastRects.get(id);
      setTimeout(() => {
        if (lastRects.get(id) === entry) lastRects.delete(id);
      }, 400);
    };
  }, [id]);
}

/* ------------------------------------------------------------------ */
/* Checklist persistence                                               */
/* ------------------------------------------------------------------ */
const checksKeyFor = (rid) => `kds_checks_${rid}`;

const loadChecks = (rid) => {
  if (!rid) return {};
  try {
    return JSON.parse(localStorage.getItem(checksKeyFor(rid)) || '{}') || {};
  } catch {
    return {};
  }
};

const persistChecks = (rid, obj) => {
  if (!rid) return;
  try {
    localStorage.setItem(checksKeyFor(rid), JSON.stringify(obj));
  } catch {
    /* ignore */
  }
};

/* ------------------------------------------------------------------ */
/* Main page                                                           */
/* ------------------------------------------------------------------ */
export default function KitchenOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [prepTimes, setPrepTimes] = useState({}); // { [orderId]: minutes }

  const navigate = useNavigate();
  const socket = useSocket();

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  const restaurantId = useMemo(() => {
    const rawId = user?.restaurantId || user?.restaurant?.id;
    return rawId ? Number(rawId) : null;
  }, [user]);

  // { [orderId]: { [itemId]: true } }
  const [checks, setChecks] = useState(() => loadChecks(restaurantId));

  const updateChecks = useCallback(
    (updater) => {
      setChecks((prev) => {
        const next = updater(prev);
        persistChecks(restaurantId, next);
        return next;
      });
    },
    [restaurantId]
  );

  const handleToggleItem = useCallback(
    (orderId, itemId) => {
      updateChecks((prev) => ({
        ...prev,
        [orderId]: { ...(prev[orderId] || {}), [itemId]: !prev[orderId]?.[itemId] }
      }));
    },
    [updateChecks]
  );

  const handleCheckAll = useCallback(
    (order) => {
      updateChecks((prev) => {
        const current = prev[order.id] || {};
        const allDone =
          order.items.length > 0 && order.items.every((i) => current[String(i.id)]);
        const next = {};
        order.items.forEach((i) => {
          next[String(i.id)] = !allDone;
        });
        return { ...prev, [order.id]: next };
      });
    },
    [updateChecks]
  );

  // প্রতি সেকেন্ডে লাইভ কাউন্টডাউন আপডেট
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // API থেকে শুধু বর্তমান রেস্তোরাঁর আজকের কিচেন অর্ডার আনা (/kitchen/today)
  const fetchKitchenOrders = useCallback(async () => {
    if (!restaurantId) {
      setOrders([]);
      setLoading(false);
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const { data } = await API.get('/kitchen/today', {
        params: { restaurantId },
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      const allOrders = Array.isArray(data) ? data : data.orders || [];

      const tenantOrders = allOrders.filter((order) => {
        const orderRestaurantId = order.restaurantId ?? order.table?.restaurantId;
        if (orderRestaurantId === undefined || orderRestaurantId === null) return true;
        return Number(orderRestaurantId) === restaurantId;
      });

      const normalizedOrders = tenantOrders.map((order) => {
        const id = order.orderId ?? order.id;
        const tableNumber = order.tableNumber ?? order.table?.tableNumber ?? order.tableId;
        const customerName =
          order.customerName || order.table?.currentCustomerName || 'Guest';

        const items = Array.isArray(order.items)
          ? order.items.map((item, idx) => ({
              id: item.id ?? `${id}-${item.itemId ?? idx}`,
              menuItemId: item.itemId ?? item.menuItemId,
              name: item.name ?? item.menuItem?.name ?? `Item #${item.itemId ?? idx}`,
              quantity: item.quantity
            }))
          : (order.orderItems || []).map((item) => ({
              id: item.id,
              menuItemId: item.menuItemId,
              name: item.menuItem?.name || `Item #${item.menuItemId}`,
              quantity: item.quantity
            }));

        return {
          ...order,
          id,
          restaurantId: order.restaurantId ?? order.table?.restaurantId ?? restaurantId,
          tableNumber,
          customerName,
          estimatedMinutes: order.estimatedMinutes ?? null,
          cookingStartedAt: order.cookingStartedAt ?? null,
          items
        };
      });

      const activeKitchenOrders = normalizedOrders.filter((order) =>
        ['PENDING', 'COOKING', 'READY'].includes(order.status)
      );

      setOrders(activeKitchenOrders);
    } catch (error) {
      console.error('Failed to fetch kitchen orders:', error);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    fetchKitchenOrders();
  }, [fetchKitchenOrders]);

  // যেসব অর্ডার আর নেই তাদের checklist মুছে ফেলা
  useEffect(() => {
    if (loading || orders.length === 0) return;
    const ids = new Set(orders.map((o) => String(o.id)));
    updateChecks((prev) => {
      const keys = Object.keys(prev);
      if (keys.every((k) => ids.has(k))) return prev;
      const next = {};
      keys.forEach((k) => {
        if (ids.has(k)) next[k] = prev[k];
      });
      return next;
    });
  }, [orders, loading, updateChecks]);

  // Socket.io রিয়েল-টাইম লিসেনার (Tenant room + restaurantId চেকসহ)
  useEffect(() => {
    if (!socket || !restaurantId) return;

    const joinRooms = () => {
      socket.emit('join_restaurant', `restaurant_${restaurantId}`);
      socket.emit('join_dashboard', { role: 'kitchen', restaurantId });
    };

    if (socket.connected) {
      joinRooms();
    }
    socket.on('connect', joinRooms);

    const handleRealtimeUpdate = (payload) => {
      const eventRestaurantId =
        payload?.restaurantId ??
        payload?.order?.restaurantId ??
        payload?.table?.restaurantId;

      if (
        eventRestaurantId !== undefined &&
        eventRestaurantId !== null &&
        Number(eventRestaurantId) !== restaurantId
      ) {
        return;
      }

      fetchKitchenOrders();
    };

    socket.on('newOrder', handleRealtimeUpdate);
    socket.on('new_order', handleRealtimeUpdate);
    socket.on('orderUpdated', handleRealtimeUpdate);
    socket.on('orderStatusUpdated', handleRealtimeUpdate);
    socket.on('order_status_updated', handleRealtimeUpdate);

    return () => {
      socket.off('connect', joinRooms);
      socket.off('newOrder', handleRealtimeUpdate);
      socket.off('new_order', handleRealtimeUpdate);
      socket.off('orderUpdated', handleRealtimeUpdate);
      socket.off('orderStatusUpdated', handleRealtimeUpdate);
      socket.off('order_status_updated', handleRealtimeUpdate);
    };
  }, [socket, restaurantId, fetchKitchenOrders]);

  // অর্ডার স্ট্যাটাস ও রান্নার সময় আপডেট ফাংশন
  const handleStatusChange = async (orderId, nextStatus, overrideMinutes = null) => {
    setUpdatingId(orderId);
    const chosenMinutes =
      nextStatus === 'COOKING'
        ? Math.max(1, Number(overrideMinutes ?? prepTimes[orderId] ?? 15) || 15)
        : undefined;

    try {
      const token = localStorage.getItem('token');
      const { data } = await API.patch(
        `/kitchen/orders/${orderId}/status`,
        {
          status: nextStatus,
          ...(chosenMinutes ? { estimatedMinutes: chosenMinutes } : {}),
          ...(restaurantId ? { restaurantId } : {})
        },
        {
          params: restaurantId ? { restaurantId } : {},
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        }
      );

      const savedMinutes = data?.order?.estimatedMinutes ?? chosenMinutes;
      const savedStartTime = data?.order?.cookingStartedAt ?? new Date().toISOString();

      setOrders((prev) =>
        nextStatus === 'SERVED'
          ? prev.filter((o) => o.id !== orderId)
          : prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    status: nextStatus,
                    estimatedMinutes: savedMinutes ?? o.estimatedMinutes,
                    cookingStartedAt:
                      nextStatus === 'COOKING'
                        ? o.cookingStartedAt || savedStartTime
                        : o.cookingStartedAt
                  }
                : o
            )
      );

      if (nextStatus === 'SERVED') {
        updateChecks((prev) => {
          if (!(orderId in prev)) return prev;
          const next = { ...prev };
          delete next[orderId];
          return next;
        });
      }
    } catch (error) {
      console.error('Status update failed:', error);
      alert('Failed to update order status. Please try again.');
    } finally {
      setUpdatingId(null);
    }
  };

  // কত মিনিট আগে অর্ডার এসেছে তা হিসাব করা
  const getElapsedMinutes = (createdAt) => {
    if (!createdAt) return 0;
    const diffMs = currentTime - new Date(createdAt);
    return Math.max(0, Math.floor(diffMs / 60000));
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/admin/login', { replace: true });
  };

  const filteredOrders = orders.filter((order) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const tableMatch = String(order.tableNumber ?? '').toLowerCase().includes(q);
    const itemMatch = order.items?.some((item) => item.name?.toLowerCase().includes(q));
    return tableMatch || itemMatch;
  });

  const pendingOrders = filteredOrders.filter((o) => o.status === 'PENDING');
  const cookingOrders = filteredOrders.filter((o) => o.status === 'COOKING');
  const readyOrders = filteredOrders.filter((o) => o.status === 'READY');

  const nowMs = currentTime.getTime();

  const columnCommon = {
    prepTimes,
    setPrepTimes,
    nowMs,
    getElapsedMinutes,
    updatingId,
    onAction: handleStatusChange,
    checks,
    onToggleItem: handleToggleItem,
    onCheckAll: handleCheckAll
  };

  return (
    <div className="min-h-screen bg-stone-950 text-slate-100 flex flex-col font-sans">
      <style>{KDS_STYLES}</style>

      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-stone-900/95 backdrop-blur-md border-b border-stone-800 px-4 sm:px-6 py-3.5">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <ChefHat className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                  Kitchen Display
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </span>
              </div>
              <p className="text-xs text-stone-400">
                {user?.restaurant?.name || 'Savoria Kitchen'} • Chef:{' '}
                <span className="text-stone-200 font-medium">
                  {user?.fullName || 'Kitchen Staff'}
                </span>
              </p>
            </div>
          </div>

          {/* Search & Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="relative hidden sm:block">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search table or dish..."
                className="pl-9 pr-3 py-2 bg-stone-800 border border-stone-700 rounded-xl text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-500 w-52"
              />
            </div>

            <button
              onClick={fetchKitchenOrders}
              title="Refresh Orders"
              className="p-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-300 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Summary Stats Bar */}
      <div className="bg-stone-900/50 border-b border-stone-800/80 px-4 sm:px-6 py-3">
        <div className="max-w-[1600px] mx-auto grid grid-cols-3 gap-3 sm:gap-4">
          <StatCard
            icon={BellRing}
            label="New Orders"
            value={pendingOrders.length}
            border="border-amber-500/25"
            text="text-amber-400"
          />
          <StatCard
            icon={Flame}
            label="Cooking Now"
            value={cookingOrders.length}
            border="border-blue-500/25"
            text="text-blue-400"
          />
          <StatCard
            icon={CheckCircle2}
            label="Ready to Serve"
            value={readyOrders.length}
            border="border-emerald-500/25"
            text="text-emerald-400"
          />
        </div>
      </div>

      {/* Main 3-Column Kitchen Board */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 sm:p-6">
        {loading ? (
          <div className="h-64 flex items-center justify-center text-stone-400 text-sm">
            Loading kitchen tickets...
          </div>
        ) : !restaurantId ? (
          <div className="h-64 flex items-center justify-center text-amber-400 text-sm">
            Restaurant information not found. Please log in again.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <KitchenColumn
              {...columnCommon}
              title="New / Pending"
              icon={BellRing}
              count={pendingOrders.length}
              accentColor="amber"
              orders={pendingOrders}
              actionLabel="Start Cooking"
              nextStatus="COOKING"
            />

            <KitchenColumn
              {...columnCommon}
              title="Preparing / Cooking"
              icon={Flame}
              count={cookingOrders.length}
              accentColor="blue"
              orders={cookingOrders}
              actionLabel="Mark as Ready"
              nextStatus="READY"
            />

            <KitchenColumn
              {...columnCommon}
              title="Ready to Serve"
              icon={CheckCircle2}
              count={readyOrders.length}
              accentColor="emerald"
              orders={readyOrders}
              actionLabel="Handed Over / Served"
              nextStatus="SERVED"
            />
          </div>
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small components                                                    */
/* ------------------------------------------------------------------ */
function StatCard({ icon: Icon, label, value, border, text }) {
  return (
    <div
      className={`bg-stone-900 border ${border} rounded-2xl px-4 py-2.5 flex items-center justify-between`}
    >
      <div className="flex items-center gap-2.5">
        <Icon className={`w-5 h-5 ${text}`} />
        <span className="text-xs sm:text-sm font-medium text-stone-300">{label}</span>
      </div>
      <span key={value} className={`kds-bump text-lg sm:text-xl font-bold ${text}`}>
        {value}
      </span>
    </div>
  );
}

const COLUMN_THEME = {
  amber: {
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    border: 'border-amber-500/30',
    stripe: 'from-amber-400 to-orange-500',
    icon: 'text-amber-400',
    btn: 'bg-amber-500 hover:bg-amber-400 text-stone-950'
  },
  blue: {
    badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    border: 'border-blue-500/30',
    stripe: 'from-blue-400 to-indigo-500',
    icon: 'text-blue-400',
    btn: 'bg-blue-500 hover:bg-blue-400 text-white'
  },
  emerald: {
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    border: 'border-emerald-500/30',
    stripe: 'from-emerald-400 to-teal-500',
    icon: 'text-emerald-400',
    btn: 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
  }
};

const BURST_THEME = {
  COOKING: { color: '#60a5fa', ring: 'border-blue-400/70', bg: 'bg-blue-500', Icon: Flame },
  READY: { color: '#34d399', ring: 'border-emerald-400/70', bg: 'bg-emerald-500', Icon: Check }
};

// কার্ড নতুন কলামে বসার পর ছোট্ট আতশবাজি + ব্যাজ
function LandingBurst({ status }) {
  const theme = BURST_THEME[status];
  if (!theme) return null;
  const { Icon } = theme;

  const dots = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 70 + (i % 3) * 22;
    return { tx: Math.cos(angle) * dist, ty: Math.sin(angle) * dist };
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      <span
        className={`kds-burst absolute inset-0 rounded-2xl border-2 ${theme.ring}`}
        style={{ animationDelay: '450ms' }}
      />
      {dots.map((d, i) => (
        <span
          key={i}
          className="kds-particle absolute w-1.5 h-1.5 rounded-full"
          style={{
            background: theme.color,
            animationDelay: '450ms',
            '--tx': `${d.tx}px`,
            '--ty': `${d.ty}px`
          }}
        />
      ))}
      <span
        className={`kds-badge w-12 h-12 rounded-full ${theme.bg} text-white flex items-center justify-center shadow-xl`}
        style={{ animationDelay: '450ms' }}
      >
        <Icon className="w-6 h-6" strokeWidth={3} />
      </span>
    </div>
  );
}

const pad = (n) => String(n).padStart(2, '0');

// রান্নার লাইভ কাউন্টডাউন (রিং + MM:SS)
function CookingTimer({ order, startMs, nowMs }) {
  const totalSec = Math.max(1, Number(order.estimatedMinutes)) * 60;
  const elapsedSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const remaining = totalSec - elapsedSec;
  const overdue = remaining < 0;
  const pct = Math.min(1, Math.max(0, remaining / totalSec));
  const urgent = !overdue && (pct <= 0.2 || remaining <= 120);

  const tone = overdue
    ? {
        ring: 'stroke-red-500',
        text: 'text-red-400',
        box: 'bg-red-500/10 border-red-500/40',
        label: 'Overdue by'
      }
    : urgent
      ? {
          ring: 'stroke-amber-400',
          text: 'text-amber-300',
          box: 'bg-amber-500/10 border-amber-500/40',
          label: 'Almost done'
        }
      : {
          ring: 'stroke-blue-400',
          text: 'text-blue-300',
          box: 'bg-blue-500/10 border-blue-500/30',
          label: 'Time left'
        };

  const abs = Math.abs(remaining);
  const mm = Math.floor(abs / 60);
  const ss = abs % 60;
  const finishAt = new Date(startMs + totalSec * 1000).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

  const R = 27;
  const C = 2 * Math.PI * R;

  return (
    <div className={`mt-3 rounded-xl border px-3 py-2.5 flex items-center gap-3 ${tone.box}`}>
      <div className="relative w-16 h-16 shrink-0">
        <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
          <circle cx="32" cy="32" r={R} fill="none" strokeWidth="5" className="stroke-stone-700/70" />
          <circle
            cx="32"
            cy="32"
            r={R}
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            className={tone.ring}
            style={{
              strokeDasharray: C,
              strokeDashoffset: C * (1 - (overdue ? 1 : pct)),
              transition: 'stroke-dashoffset 1s linear'
            }}
          />
        </svg>
        <Flame
          className={`kds-flame absolute inset-0 m-auto w-5 h-5 ${tone.text}`}
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-wider font-semibold text-stone-400">
          {tone.label}
        </p>
        <p className={`font-mono font-extrabold text-2xl leading-tight ${tone.text}`}>
          {overdue ? '+' : ''}
          {pad(mm)}:{pad(ss)}
        </p>
        <p className="text-[11px] text-stone-400 inline-flex items-center gap-1.5 mt-0.5">
          <Timer className="w-3 h-3" />
          Set {order.estimatedMinutes}m • Ready by {finishAt}
        </p>
      </div>
    </div>
  );
}

// প্রতিটি আইটেমের পাশে animated checkbox
function ChecklistItem({ item, mode, checked, onToggle }) {
  const done = mode === 'done' || checked;

  const content = (
    <>
      <span className="flex items-center gap-2.5 min-w-0">
        <span
          className={`w-6 h-6 rounded-md font-bold text-xs flex items-center justify-center shrink-0 transition-colors duration-300 ${
            done ? 'bg-emerald-500/15 text-emerald-300' : 'bg-stone-800 text-amber-400'
          }`}
        >
          {item.quantity}x
        </span>
        <span
          className={`font-medium truncate transition-all duration-300 ${
            done ? 'text-stone-500 line-through decoration-emerald-400/60' : 'text-stone-100'
          }`}
        >
          {item.name}
        </span>
      </span>

      {mode === 'static' ? (
        <Utensils className="w-3.5 h-3.5 text-stone-600 shrink-0" />
      ) : (
        <span
          className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${
            done
              ? 'bg-emerald-500 border-emerald-500 scale-100 shadow-md shadow-emerald-500/30'
              : 'border-stone-600 bg-stone-900 group-hover:border-emerald-500/60'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="white"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                strokeDasharray: 24,
                strokeDashoffset: done ? 0 : 24,
                transition: 'stroke-dashoffset .3s ease .05s'
              }}
            />
          </svg>
        </span>
      )}
    </>
  );

  if (mode === 'interactive') {
    return (
      <li>
        <button
          type="button"
          role="checkbox"
          aria-checked={!!checked}
          onClick={onToggle}
          className="group w-full flex items-center justify-between gap-3 text-sm px-2 py-1.5 -mx-2 rounded-lg hover:bg-stone-800/70 active:scale-[0.99] transition cursor-pointer text-left"
        >
          {content}
        </button>
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-3 text-sm px-2 py-1.5 -mx-2">
      {content}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Ticket card                                                         */
/* ------------------------------------------------------------------ */
function TicketCard({
  order,
  index,
  theme,
  nowMs,
  elapsed,
  nextStatus,
  actionLabel,
  selectedPrep,
  setPrepTimes,
  updatingId,
  onAction,
  checked,
  onToggleItem,
  onCheckAll
}) {
  const wrapRef = useRef(null);
  const cardRef = useRef(null);
  const fallbackStart = useRef(Date.now());
  const burstTimer = useRef(null);
  const [burst, setBurst] = useState(null);

  useEffect(() => () => clearTimeout(burstTimer.current), []);

  useFlip(wrapRef, cardRef, order.id, order.status, index, (s) => {
    setBurst(s);
    clearTimeout(burstTimer.current);
    burstTimer.current = setTimeout(() => setBurst(null), 1700);
  });

  const items = order.items || [];
  const total = items.length;
  const isCooking = order.status === 'COOKING';
  const isReady = order.status === 'READY';

  const doneCount = isReady
    ? total
    : items.filter((i) => checked[String(i.id)]).length;
  const allDone = total > 0 && doneCount === total;

  const startMs = order.cookingStartedAt
    ? new Date(order.cookingStartedAt).getTime()
    : fallbackStart.current;

  const remainingSec =
    isCooking && order.estimatedMinutes
      ? Number(order.estimatedMinutes) * 60 - Math.floor((nowMs - startMs) / 1000)
      : null;

  const isDelayed =
    order.status === 'PENDING'
      ? elapsed >= 15
      : isCooking && remainingSec !== null
        ? remainingSec < 0
        : false;

  const updating = updatingId === order.id;
  const itemMode = isCooking ? 'interactive' : isReady ? 'done' : 'static';

  return (
    <div ref={wrapRef}>
      <div
        ref={cardRef}
        className={`relative bg-stone-900 border ${
          isDelayed ? 'border-red-500/60 kds-alert' : theme.border
        } rounded-2xl p-4 pl-5 shadow-lg`}
      >
        {/* Accent stripe */}
        <span
          className={`absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-gradient-to-b ${
            isDelayed ? 'from-red-400 to-rose-600' : theme.stripe
          }`}
        />

        {burst && <LandingBurst status={burst} />}

        {/* Ticket Header */}
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-stone-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-stone-800 text-white font-bold text-sm">
                Table #{order.tableNumber ?? 'N/A'}
              </span>
              <span className="text-xs font-mono text-stone-400">#{order.id}</span>
            </div>
            {order.customerName && (
              <p className="text-xs text-stone-400 mt-1.5">Guest: {order.customerName}</p>
            )}
          </div>

          <div
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
              isDelayed && order.status === 'PENDING'
                ? 'bg-red-500/20 text-red-400 animate-pulse'
                : 'bg-stone-800 text-stone-300'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{elapsed}m ago</span>
          </div>
        </div>

        {/* Live countdown (COOKING) */}
        {isCooking && order.estimatedMinutes && (
          <CookingTimer order={order} startMs={startMs} nowMs={nowMs} />
        )}

        {/* Checklist progress (COOKING) */}
        {isCooking && total > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  allDone ? 'text-emerald-400' : 'text-stone-300'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                {allDone ? 'All items done' : `Items ${doneCount}/${total}`}
              </span>
              <button
                type="button"
                onClick={() => onCheckAll(order)}
                className="text-stone-400 hover:text-white underline-offset-2 hover:underline cursor-pointer"
              >
                {allDone ? 'Uncheck all' : 'Check all'}
              </button>
            </div>
            <div className="h-1.5 rounded-full bg-stone-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  allDone
                    ? 'bg-gradient-to-r from-emerald-400 to-teal-400'
                    : 'bg-gradient-to-r from-blue-500 to-sky-400'
                }`}
                style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }}
              />
            </div>
          </div>
        )}

        {/* Order Items List */}
        <ul className="py-3 space-y-0.5">
          {items.map((item) => (
            <ChecklistItem
              key={item.id}
              item={item}
              mode={itemMode}
              checked={!!checked[String(item.id)]}
              onToggle={() => onToggleItem(order.id, String(item.id))}
            />
          ))}
        </ul>

        {/* Special Cooking Instructions */}
        {order.specialRequest && (
          <div className="mb-3.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
            <span>{order.specialRequest}</span>
          </div>
        )}

        {/* Time Setter when starting cooking */}
        {nextStatus === 'COOKING' && (
          <div className="mb-3 bg-stone-800/80 border border-stone-700/80 rounded-xl p-2.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-medium text-stone-300">
                Cooking time (minutes):
              </span>
              <input
                type="number"
                min="1"
                max="240"
                value={selectedPrep}
                onChange={(e) =>
                  setPrepTimes((prev) => ({ ...prev, [order.id]: e.target.value }))
                }
                className="w-16 px-2 py-1 rounded-lg bg-stone-900 border border-stone-600 text-center text-xs font-bold text-amber-400 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[10, 15, 20, 30].map((mins) => {
                const active = Number(selectedPrep) === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setPrepTimes((prev) => ({ ...prev, [order.id]: mins }))}
                    className={`py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                        : 'bg-stone-900 text-stone-400 border border-stone-700 hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Button */}
        <button
          disabled={updating}
          onClick={() => onAction(order.id, nextStatus, selectedPrep)}
          className={`relative overflow-hidden w-full py-2.5 px-4 rounded-xl font-bold text-xs tracking-wide transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 ${theme.btn} ${
            isCooking && allDone ? 'ring-2 ring-emerald-300/60' : ''
          }`}
        >
          {isCooking && allDone && (
            <span className="kds-sheen pointer-events-none absolute inset-0" />
          )}
          <span className="relative">
            {updating
              ? 'Updating...'
              : nextStatus === 'COOKING'
                ? `${actionLabel} (${selectedPrep}m)`
                : actionLabel}
          </span>
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Column                                                              */
/* ------------------------------------------------------------------ */
function KitchenColumn({
  title,
  icon: Icon,
  count,
  accentColor,
  orders,
  prepTimes,
  setPrepTimes,
  nowMs,
  getElapsedMinutes,
  updatingId,
  actionLabel,
  nextStatus,
  onAction,
  checks,
  onToggleItem,
  onCheckAll
}) {
  const theme = COLUMN_THEME[accentColor];

  return (
    <section className="bg-stone-900/70 border border-stone-800 rounded-3xl p-4">
      <div className="flex items-center justify-between mb-4 px-1">
        <h2 className="text-sm font-bold uppercase tracking-wider text-stone-200 inline-flex items-center gap-2">
          <Icon className={`w-4 h-4 ${theme.icon}`} />
          {title}
        </h2>
        <span
          key={count}
          className={`kds-bump px-2.5 py-0.5 rounded-full text-xs font-bold border ${theme.badge}`}
        >
          {count}
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-stone-800 rounded-2xl text-stone-500 text-xs flex flex-col items-center gap-2">
          <Icon className="w-6 h-6 text-stone-700" />
          No tickets in this queue
        </div>
      ) : (
        <div className="space-y-3.5">
          {orders.map((order, index) => (
            <TicketCard
              key={order.id}
              order={order}
              index={index}
              theme={theme}
              nowMs={nowMs}
              elapsed={getElapsedMinutes(order.createdAt)}
              nextStatus={nextStatus}
              actionLabel={actionLabel}
              selectedPrep={prepTimes[order.id] ?? 15}
              setPrepTimes={setPrepTimes}
              updatingId={updatingId}
              onAction={onAction}
              checked={checks[order.id] || {}}
              onToggleItem={onToggleItem}
              onCheckAll={onCheckAll}
            />
          ))}
        </div>
      )}
    </section>
  );
}