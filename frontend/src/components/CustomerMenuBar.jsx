import React, { useState } from 'react';
import {
  Utensils,
  Bell,
  Menu,
  X,
  Phone,
  TableProperties,
  Wifi,
  Copy,
  Check,
  Eye,
  EyeOff,
  PhoneCall,
  Send,
  PartyPopper,
  Globe,
  ChevronRight,
} from 'lucide-react';

/* ---------- Custom brand icons (lucide e brand icon nai) ---------- */
const FacebookIcon = ({ size = 18, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M22 12.07C22 6.5 17.52 2 12 2S2 6.5 2 12.07c0 5.02 3.66 9.18 8.44 9.93v-7.03H7.9v-2.9h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.9h-2.34V22c4.78-.75 8.43-4.91 8.43-9.93z" />
  </svg>
);

const InstagramIcon = ({ size = 18, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const WhatsAppIcon = ({ size = 18, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.15h-.01a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.22-8.24 8.22zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28z" />
  </svg>
);

/* ---------- Default restaurant data (pore real data diye replace korbe) ---------- */
const DEFAULT_RESTAURANT = {
  name: 'Restaurant Name',
  logo: '', // image url dile logo dekhabe, na dile icon dekhabe
  wifiName: 'Restaurant_WiFi',
  wifiPassword: '12345678',
  helpPhone: '+8801XXXXXXXXX',
  socials: {
    facebook: '#',
    instagram: '#',
    whatsapp: '#',
    website: '#',
  },
};

const RATINGS = [
  { value: 1, emoji: '😞', label: 'Kharap' },
  { value: 2, emoji: '😕', label: 'Thik ache' },
  { value: 3, emoji: '🙂', label: 'Bhalo' },
  { value: 4, emoji: '😋', label: 'Khub bhalo' },
  { value: 5, emoji: '😍', label: 'Osadharon!' },
];

/* ---------- Clipboard helper (http te o kaj kore) ---------- */
const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
};

/* ---------- Stagger animation helper ---------- */
const enter = (i) => ({ animationDelay: `${120 + i * 70}ms`, animationFillMode: 'both' });
const ENTER_CLASS = 'animate-in fade-in slide-in-from-bottom-3 duration-500';

const CustomerMenuBar = ({
  tableId,
  tableNumber,
  restaurantId,
  customerInfo,
  restaurant,
  onServiceRequest,
  onSubmitFeedback,
}) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // WiFi
  const [showPass, setShowPass] = useState(false);
  const [copied, setCopied] = useState(false);

  // Feedback
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const displayTable = tableNumber || tableId || '';
  const info = {
    ...DEFAULT_RESTAURANT,
    ...restaurant,
    socials: { ...DEFAULT_RESTAURANT.socials, ...(restaurant?.socials || {}) },
  };

  const customerName = customerInfo?.name || 'Guest';
  const customerInitial = customerName.trim().charAt(0).toUpperCase() || 'G';
  const selectedRating = RATINGS.find((r) => r.value === rating);

  const handleServiceClick = (type, customLabel = '') => {
    const message = customLabel || (type === 'CALL_WAITER' ? 'Waiter Dakun' : '');

    if (typeof onServiceRequest === 'function') {
      onServiceRequest({
        type,
        message,
        tableId,
        tableNumber: displayTable,
        restaurantId,
      });
    } else {
      console.warn('onServiceRequest prop is missing in CustomerMenuBar');
    }

    setIsSidebarOpen(false);
  };

  const handleCopyWifi = async () => {
    const ok = await copyText(info.wifiPassword);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubmitFeedback = () => {
    if (!rating) return;

    if (typeof onSubmitFeedback === 'function') {
      onSubmitFeedback({
        rating,
        comment: comment.trim(),
        tableId,
        tableNumber: displayTable,
        restaurantId,
        customerName: customerInfo?.name,
        customerPhone: customerInfo?.phone,
      });
    } else {
      console.warn('onSubmitFeedback prop is missing in CustomerMenuBar');
    }

    setFeedbackSent(true);
  };

  const resetFeedback = () => {
    setRating(0);
    setComment('');
    setFeedbackSent(false);
  };

  const socialLinks = [
    {
      key: 'facebook',
      icon: FacebookIcon,
      href: info.socials.facebook,
      color: 'hover:bg-blue-500 hover:border-blue-400',
    },
    {
      key: 'instagram',
      icon: InstagramIcon,
      href: info.socials.instagram,
      color: 'hover:bg-gradient-to-tr hover:from-yellow-500 hover:via-pink-500 hover:to-purple-600 hover:border-pink-400',
    },
    {
      key: 'whatsapp',
      icon: WhatsAppIcon,
      href: info.socials.whatsapp,
      color: 'hover:bg-emerald-500 hover:border-emerald-400',
    },
    {
      key: 'website',
      icon: Globe,
      href: info.socials.website,
      color: 'hover:bg-orange-500 hover:border-orange-400',
    },
  ];

  return (
    <>
      {/* 1. TOP HEADER NAVBAR */}
      <header className="bg-slate-900/90 border-b border-slate-800 px-4 py-3 sticky top-0 z-30 backdrop-blur-md flex justify-between items-center shadow-lg">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-xl hover:bg-slate-700 active:scale-95 transition cursor-pointer"
            title="Open Menu Sidebar"
          >
            <Menu size={20} />
          </button>

          <div>
            <h1 className="text-sm font-bold text-white flex items-center gap-1.5 tracking-wide">
              <Utensils size={16} className="text-orange-500" /> Digital Menu
            </h1>
            <p className="text-[11px] text-slate-400">
              Table <span className="text-orange-400 font-bold">#{displayTable}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleServiceClick('CALL_WAITER', 'Waiter Dakun')}
          className="bg-orange-600/20 hover:bg-orange-600/30 border border-orange-500/30 active:scale-95 px-3 py-1.5 rounded-xl text-orange-400 transition flex items-center gap-1.5 text-xs font-bold shadow-sm cursor-pointer"
        >
          <Bell size={14} /> Waiter Dakun
        </button>
      </header>

      {/* 2. SLIDING SIDEBAR DRAWER */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
          ></div>

          {/* Panel */}
          <div className="relative w-[86vw] max-w-sm bg-slate-900 border-r border-slate-800 h-full flex flex-col shadow-2xl z-10 animate-in slide-in-from-left duration-300">
            {/* ===== HERO ===== */}
            <div className="relative shrink-0 overflow-hidden px-5 pt-6 pb-7 bg-gradient-to-br from-orange-600/30 via-rose-600/10 to-slate-900">
              <div className="absolute -top-12 -right-10 w-44 h-44 rounded-full bg-orange-500/25 blur-3xl"></div>
              <div className="absolute -bottom-14 -left-10 w-40 h-40 rounded-full bg-rose-500/15 blur-3xl"></div>

              <button
                type="button"
                onClick={() => setIsSidebarOpen(false)}
                className="absolute top-3 right-3 z-10 w-8 h-8 flex items-center justify-center rounded-full bg-slate-900/60 border border-slate-700/60 text-slate-300 hover:text-white hover:bg-slate-800 active:scale-90 transition cursor-pointer"
              >
                <X size={16} />
              </button>

              <div className="relative flex items-center gap-4 pr-8">
                {/* Logo + animated table badge */}
                <div className="relative shrink-0">
                  <div className="w-16 h-16 rounded-2xl bg-slate-900/80 border border-orange-400/40 flex items-center justify-center overflow-hidden shadow-xl shadow-orange-500/20 ring-4 ring-orange-500/10">
                    {info.logo ? (
                      <img src={info.logo} alt={info.name} className="w-full h-full object-cover" />
                    ) : (
                      <Utensils size={28} className="text-orange-400" />
                    )}
                  </div>

                  <div className="absolute -bottom-2 -right-2">
                    <span className="absolute inset-0 rounded-xl bg-orange-500/50 animate-ping"></span>
                    <div className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-rose-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/40 border border-orange-300/40">
                      <TableProperties
                        size={16}
                        className="animate-bounce"
                        style={{ animationDuration: '2s' }}
                      />
                    </div>
                  </div>
                </div>

                <div className="min-w-0">
                  <h2 className="text-base font-extrabold text-white leading-tight break-words">
                    {info.name}
                  </h2>
                  <p className="text-[11px] text-orange-200/80 mt-1">Welcome, enjoy your meal 🍽️</p>
                </div>
              </div>
            </div>

            {/* ===== SCROLLABLE BODY (scrollbar hidden) ===== */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-3 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {/* --- Customer --- */}
              <div
                className={`flex items-center gap-3 rounded-2xl bg-slate-800/60 border border-slate-700/60 p-3 ${ENTER_CLASS}`}
                style={enter(0)}
              >
                <div className="w-11 h-11 shrink-0 rounded-full bg-gradient-to-br from-orange-400 to-rose-500 flex items-center justify-center text-white font-extrabold text-base shadow-lg shadow-orange-500/25">
                  {customerInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white truncate">{customerName}</p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 truncate">
                    <Phone size={11} className="text-orange-400 shrink-0" />
                    {customerInfo?.phone || 'N/A'}
                  </p>
                </div>
              </div>

              {/* --- WiFi --- */}
              <div
                className={`rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-slate-800/60 to-slate-800/60 p-4 ${ENTER_CLASS}`}
                style={enter(1)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 flex items-center justify-center">
                    <Wifi size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300/70">
                      Free WiFi
                    </p>
                    <p className="text-sm font-bold text-white truncate">{info.wifiName}</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyWifi}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 bg-slate-900/70 border border-dashed border-cyan-500/30 rounded-xl px-3 py-2.5 text-left active:scale-[0.98] transition cursor-pointer"
                  >
                    <span className="font-mono text-sm font-bold text-cyan-300 truncate tracking-wider">
                      {showPass
                        ? info.wifiPassword
                        : '•'.repeat(Math.max(info.wifiPassword.length, 6))}
                    </span>
                    <span className={copied ? 'text-emerald-400' : 'text-slate-400'}>
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl bg-slate-900/70 border border-slate-700 text-slate-400 hover:text-white active:scale-90 transition cursor-pointer"
                    title={showPass ? 'Hide' : 'Show'}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <p
                  className={`text-[10px] mt-2 transition-colors ${
                    copied ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {copied ? 'Password copy hoyeche ✓' : 'Password e tap korle copy hobe'}
                </p>
              </div>

              {/* --- Help line --- */}
              <a
                href={`tel:${info.helpPhone}`}
                className={`group flex items-center gap-3 rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/10 to-slate-800/60 p-3 active:scale-[0.98] transition ${ENTER_CLASS}`}
                style={enter(2)}
              >
                <div className="w-10 h-10 shrink-0 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                  <PhoneCall size={18} className="group-hover:animate-pulse" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/70">
                    Help line
                  </p>
                  <p className="text-sm font-bold text-white truncate">{info.helpPhone}</p>
                </div>
                <ChevronRight
                  size={18}
                  className="text-emerald-400/60 group-hover:translate-x-1 transition"
                />
              </a>

              {/* --- Feedback --- */}
              <div
                className={`rounded-2xl border border-slate-700/60 bg-slate-800/60 p-4 ${ENTER_CLASS}`}
                style={enter(3)}
              >
                {feedbackSent ? (
                  <div className="text-center py-2 space-y-2 animate-in fade-in zoom-in-95 duration-300">
                    <div className="text-4xl animate-bounce">{selectedRating?.emoji}</div>
                    <p className="text-sm font-bold text-white flex items-center justify-center gap-1.5">
                      <PartyPopper size={16} className="text-yellow-400" /> Dhonnobad!
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Apnar feedback amader kache onek mulyoban.
                    </p>
                    <button
                      type="button"
                      onClick={resetFeedback}
                      className="text-[11px] text-orange-400 hover:text-orange-300 underline underline-offset-2 cursor-pointer"
                    >
                      Abar feedback din
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-3 gap-2">
                      <p className="text-sm font-bold text-white">Khabar kemon laglo?</p>
                      <span className="text-[11px] font-bold text-yellow-400 shrink-0">
                        {selectedRating?.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      {RATINGS.map((r) => {
                        const isSelected = rating === r.value;
                        return (
                          <button
                            key={r.value}
                            type="button"
                            onClick={() => setRating(r.value)}
                            title={r.label}
                            className={`w-10 h-10 rounded-full text-2xl flex items-center justify-center transition-all duration-200 cursor-pointer ${
                              isSelected
                                ? 'bg-yellow-400/20 ring-2 ring-yellow-400/60 scale-125 -translate-y-1'
                                : rating
                                  ? 'opacity-40 grayscale hover:opacity-90 hover:grayscale-0'
                                  : 'bg-slate-900/50 hover:scale-110'
                            }`}
                          >
                            {r.emoji}
                          </button>
                        );
                      })}
                    </div>

                    {rating > 0 && (
                      <div className="mt-4 space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                        <textarea
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          rows={2}
                          maxLength={300}
                          placeholder="Kichu bolte chaile likhun (optional)..."
                          className="w-full bg-slate-900/70 border border-slate-700 focus:border-orange-500/60 focus:ring-1 focus:ring-orange-500/30 outline-none rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 resize-none transition"
                        />
                        <button
                          type="button"
                          onClick={handleSubmitFeedback}
                          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-orange-600 to-rose-500 hover:from-orange-500 hover:to-rose-400 text-white text-xs font-bold py-2.5 rounded-xl transition active:scale-[0.98] cursor-pointer shadow-lg shadow-orange-600/25"
                        >
                          <Send size={14} /> Pathan
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* ===== FOOTER: Socials ===== */}
            <div className="shrink-0 border-t border-slate-800 bg-slate-900 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center mb-2.5">
                Amader sathe thakun
              </p>
              <div className="flex justify-center gap-3">
                {socialLinks.map(({ key, icon: Icon, href, color }) => (
                  <a
                    key={key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={key}
                    className={`w-11 h-11 rounded-full bg-slate-800 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition active:scale-90 hover:-translate-y-0.5 ${color}`}
                  >
                    <Icon size={18} />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CustomerMenuBar;