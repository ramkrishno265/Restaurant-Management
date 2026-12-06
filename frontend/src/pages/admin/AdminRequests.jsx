import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Droplets,
  Inbox,
  Loader2,
  MessageSquare,
  Receipt,
  Volume2,
  VolumeX,
} from 'lucide-react';
import API from '../../services/api';
import {
  isAudioReady,
  isBellEnabled,
  playBell,
  setBellEnabled,
  unlockAudio,
} from '../../utils/bellSound';

/* ------------------------------------------------------------------ */
/*  Request type onujayi design (icon, rong, lekha)                    */
/*  Tailwind-er class gulo purno string hishebe likha (dynamic na)     */
/* ------------------------------------------------------------------ */
const TYPE_CONFIG = {
  CALL_WAITER: {
    title: 'Waiter Call',
    hint: 'Customer waiter dakche',
    icon: BellRing,
    rgb: '249,115,22',
    bar: 'bg-orange-500',
    iconWrap: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    text: 'text-orange-400',
    ping: 'bg-orange-500/30',
  },
  WATER: {
    title: 'Water Request',
    hint: 'Customer pani chaiche',
    icon: Droplets,
    rgb: '14,165,233',
    bar: 'bg-sky-500',
    iconWrap: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    text: 'text-sky-400',
    ping: 'bg-sky-500/30',
  },
  BILL: {
    title: 'Bill Request',
    hint: 'Customer bill chaiche',
    icon: Receipt,
    rgb: '16,185,129',
    bar: 'bg-emerald-500',
    iconWrap: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    text: 'text-emerald-400',
    ping: 'bg-emerald-500/30',
  },
  OTHER: {
    title: 'Custom Note',
    hint: 'Customer ekta note pathiyeche',
    icon: MessageSquare,
    rgb: '139,92,246',
    bar: 'bg-violet-500',
    iconWrap: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    text: 'text-violet-400',
    ping: 'bg-violet-500/30',
  },
};

const FALLBACK_CONFIG = {
  title: 'Request',
  hint: 'Customer request pathiyeche',
  icon: BellRing,
  rgb: '148,163,184',
  bar: 'bg-slate-500',
  iconWrap: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  text: 'text-slate-300',
  ping: 'bg-slate-500/30',
};

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'CALL_WAITER', label: 'Waiter' },
  { key: 'WATER', label: 'Water' },
  { key: 'BILL', label: 'Bill' },
  { key: 'OTHER', label: 'Notes' },
];

const NEW_WINDOW_SEC = 15; // এত সেকেন্ড পর্যন্ত "NEW" দেখাবে
const LEAVE_MS = 320;

/* ------------------------------------------------------------------ */
/*  Animation (keyframes) — alada CSS file lagbe na                    */
/* ------------------------------------------------------------------ */
const STYLES = `
@keyframes ar-enter {
  0%   { opacity: 0; transform: translateY(-20px) scale(.9); }
  60%  { opacity: 1; transform: translateY(3px) scale(1.02); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes ar-leave {
  to { opacity: 0; transform: translateX(56px) scale(.92); }
}
@keyframes ar-glow {
  0%   { box-shadow: 0 0 0 0 rgba(var(--ar-rgb), .6); }
  100% { box-shadow: 0 0 0 18px rgba(var(--ar-rgb), 0); }
}
@keyframes ar-ping {
  0%   { transform: scale(1); opacity: .7; }
  100% { transform: scale(1.9); opacity: 0; }
}
@keyframes ar-ring {
  0%, 60%, 100% { transform: rotate(0); }
  10% { transform: rotate(16deg); }
  20% { transform: rotate(-14deg); }
  30% { transform: rotate(10deg); }
  40% { transform: rotate(-8deg); }
  50% { transform: rotate(4deg); }
}
@keyframes ar-blink {
  0%, 100% { opacity: 1; }
  50%      { opacity: .45; }
}
@keyframes ar-bump {
  0%   { transform: scale(1); }
  40%  { transform: scale(1.3); }
  100% { transform: scale(1); }
}
@keyframes ar-fade {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: translateY(0); }
}

.ar-enter { animation: ar-enter .55s cubic-bezier(.22,1.2,.36,1) both; }
.ar-leave { animation: ar-leave ${LEAVE_MS}ms ease-in forwards; pointer-events: none; }
.ar-glow  { animation: ar-glow 1.4s ease-out 3; }
.ar-ping  { animation: ar-ping 1.6s cubic-bezier(.2,.6,.3,1) infinite; }
.ar-ring  { transform-origin: 50% 12%; animation: ar-ring 1.6s ease-in-out infinite; }
.ar-blink { animation: ar-blink 1.2s ease-in-out infinite; }
.ar-bump  { animation: ar-bump .4s ease-out; }
.ar-fade  { animation: ar-fade .35s ease-out both; }

@media (prefers-reduced-motion: reduce) {
  .ar-enter, .ar-leave, .ar-glow, .ar-ping, .ar-ring,
  .ar-blink, .ar-bump, .ar-fade { animation: none !important; }
}
`;

/* ------------------------------------------------------------------ */
/*  helpers                                                            */
/* ------------------------------------------------------------------ */
const getElapsedSec = (createdAt, now) => {
  const t = createdAt ? new Date(createdAt).getTime() : NaN;
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now - t) / 1000));
};

const formatElapsed = (sec) => {
  if (sec === null) return '';
  if (sec < 10) return 'Just now';
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.floor(sec / 60)} min ago`;
  return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m ago`;
};

// অপেক্ষার সময় বাড়লে রং বদলাবে: normal -> amber -> red
const getUrgencyClass = (sec) => {
  if (sec === null) return 'bg-slate-700/60 text-slate-300 border-slate-600/60';
  if (sec >= 300) return 'bg-red-500/15 text-red-300 border-red-500/40';
  if (sec >= 180) return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  return 'bg-slate-700/60 text-slate-300 border-slate-600/60';
};

const AdminRequests = () => {
  const outletContext = useOutletContext() || {};
  const serviceRequests = Array.isArray(outletContext.serviceRequests)
    ? outletContext.serviceRequests
    : [];
  const setServiceRequests = outletContext.setServiceRequests;

  const [resolvingId, setResolvingId] = useState(null);
  const [leavingIds, setLeavingIds] = useState(() => new Set());
  const [errorMsg, setErrorMsg] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [now, setNow] = useState(() => Date.now());
  const [soundOn, setSoundOn] = useState(() => isBellEnabled());
  const [audioReady, setAudioReady] = useState(() => isAudioReady());

  // প্রতি সেকেন্ডে "কত আগে" আর NEW badge আপডেট
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      setAudioReady(isAudioReady());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const counts = useMemo(() => {
    const base = { ALL: serviceRequests.length, CALL_WAITER: 0, WATER: 0, BILL: 0, OTHER: 0 };
    serviceRequests.forEach((r) => {
      if (base[r?.type] !== undefined) base[r.type] += 1;
    });
    return base;
  }, [serviceRequests]);

  const visibleRequests = useMemo(
    () =>
      serviceRequests.filter((r) => filter === 'ALL' || r?.type === filter),
    [serviceRequests, filter]
  );

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setBellEnabled(next);
    if (next) {
      unlockAudio();
      playBell({ force: true }); // চালু করলে একবার বাজিয়ে টেস্ট
    }
  };

  const handleResolve = async (reqItem) => {
    const reqId = reqItem?.id;
    if (!reqId || resolvingId !== null) return;

    setErrorMsg('');
    setResolvingId(reqId);

    try {
      await API.patch(`/service-requests/${reqId}/resolve`);

      // আগে বের হওয়ার animation, তারপর লিস্ট থেকে সরানো
      setLeavingIds((prev) => new Set(prev).add(reqId));
      setTimeout(() => {
        if (typeof setServiceRequests === 'function') {
          setServiceRequests((prev) =>
            (Array.isArray(prev) ? prev : []).filter((item) => item?.id !== reqId)
          );
        }
        setLeavingIds((prev) => {
          const next = new Set(prev);
          next.delete(reqId);
          return next;
        });
      }, LEAVE_MS);
    } catch (err) {
      console.error('Failed to resolve service request:', err);
      setErrorMsg(
        err.response?.data?.message || 'Request resolve korte shomossha hoyeche.'
      );
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-4 sm:p-6 shadow-xl">
      <style>{STYLES}</style>

      {/* ---------- Header ---------- */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/15 text-orange-400">
            <BellRing size={20} className={serviceRequests.length > 0 ? 'ar-ring' : ''} />
            {serviceRequests.length > 0 && (
              <span
                key={serviceRequests.length}
                className="ar-bump absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white shadow"
              >
                {serviceRequests.length}
              </span>
            )}
          </div>
          <div>
            <h2 className="text-lg font-bold leading-tight text-white">Customer Requests</h2>
            <p className="text-xs text-slate-400">
              {serviceRequests.length === 0
                ? 'Shob request complete'
                : `${serviceRequests.length} ti request opekkhay`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleSound}
          title={soundOn ? 'Bell sound bondho korun' : 'Bell sound chalu korun'}
          className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-95 ${
            soundOn
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              : 'border-slate-600 bg-slate-700/50 text-slate-400 hover:bg-slate-700'
          }`}
        >
          {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
          {soundOn ? 'Sound On' : 'Sound Off'}
        </button>
      </div>

      {/* Browser audio lock hint */}
      {soundOn && !audioReady && (
        <div className="ar-fade mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-300">
          🔔 Bell sound chalu korte ei page-e ekbar jekono jayga-y click korun (browser-er niyom).
        </div>
      )}

      {errorMsg && (
        <div className="ar-fade mb-4 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-medium text-red-300">
          {errorMsg}
        </div>
      )}

      {/* ---------- Filter chips ---------- */}
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map(({ key, label }) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                active
                  ? 'border-orange-500 bg-orange-600 text-white shadow-md shadow-orange-600/25'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {label}
              <span
                className={`rounded-full px-1.5 text-[10px] font-bold ${
                  active ? 'bg-white/25 text-white' : 'bg-slate-700 text-slate-300'
                }`}
              >
                {counts[key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* ---------- List ---------- */}
      {visibleRequests.length === 0 ? (
        <div className="ar-fade flex flex-col items-center justify-center py-14 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-700 bg-slate-800 text-slate-500">
            <Inbox size={30} />
          </div>
          <p className="font-semibold text-slate-300">Kono pending request nei</p>
          <p className="mt-1 text-xs text-slate-500">
            Customer request pathale ekhane sathe sathe card ashbe.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleRequests.map((reqItem, idx) => {
            const reqId = reqItem?.id;
            const cfg = TYPE_CONFIG[reqItem?.type] || FALLBACK_CONFIG;
            const Icon = cfg.icon;

            const tableNum =
              reqItem?.table?.tableNumber ?? reqItem?.tableNumber ?? reqItem?.tableId;

            const elapsed = getElapsedSec(reqItem?.createdAt, now);
            const isNew = elapsed !== null && elapsed <= NEW_WINDOW_SEC;
            const isResolving = resolvingId === reqId;
            const isLeaving = leavingIds.has(reqId);

            // message jodi shudhu type-er label hoy, abar dekhanor dorkar nei
            const note = reqItem?.message?.trim();
            const showNote =
              note &&
              note !== cfg.title &&
              !['Waiter Dakun', 'Pani Lagbe', 'Bill Din', 'Pani Request', 'Tissue Request'].includes(note);

            return (
              <article
                key={reqId ?? idx}
                style={{
                  '--ar-rgb': cfg.rgb,
                  animationDelay: isLeaving ? undefined : `${Math.min(idx, 6) * 60}ms`,
                }}
                className={`relative overflow-hidden rounded-2xl border bg-slate-800 shadow-lg ${
                  isLeaving ? 'ar-leave' : 'ar-enter'
                } ${isNew ? 'ar-glow border-slate-600' : 'border-slate-700'}`}
              >
                {/* বাঁ দিকের রঙিন দাগ */}
                <span className={`absolute inset-y-0 left-0 w-1.5 ${cfg.bar}`} />

                <div className="flex gap-3.5 p-4 pl-5">
                  {/* Icon */}
                  <div className="relative h-12 w-12 shrink-0">
                    {isNew && (
                      <span className={`ar-ping pointer-events-none absolute inset-0 rounded-2xl ${cfg.ping}`} />
                    )}
                    <div
                      className={`relative flex h-12 w-12 items-center justify-center rounded-2xl border ${cfg.iconWrap}`}
                    >
                      <Icon size={22} className={isNew ? 'ar-ring' : ''} />
                    </div>
                  </div>

                  {/* Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-slate-600 bg-slate-900/70 px-2.5 py-0.5 text-sm font-extrabold text-white">
                        Table #{tableNum ?? '?'}
                      </span>
                      {isNew && (
                        <span className="ar-blink rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                          New
                        </span>
                      )}
                    </div>

                    <p className={`mt-2 text-base font-bold leading-tight ${cfg.text}`}>
                      {cfg.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">{cfg.hint}</p>

                    {showNote && (
                      <div className="mt-2.5 break-words rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-xs italic text-slate-200">
                        “{note}”
                      </div>
                    )}

                    {elapsed !== null && (
                      <span
                        className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getUrgencyClass(elapsed)}`}
                      >
                        <Clock size={12} />
                        {formatElapsed(elapsed)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action */}
                <div className="border-t border-slate-700/80 bg-slate-900/30 p-3">
                  <button
                    type="button"
                    disabled={isResolving || isLeaving}
                    onClick={() => handleResolve(reqItem)}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isResolving ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Resolving...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} /> Mark as Done
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminRequests;