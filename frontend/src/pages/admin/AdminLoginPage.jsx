import React, { useState } from 'react';
import {
  UtensilsCrossed,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X
} from 'lucide-react';
import API from '../../services/api';

export default function App({ onLoginSuccess, navigate }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successBanner, setSuccessBanner] = useState('');

  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySuccess, setRecoverySuccess] = useState(false);

  const redirectToPath = (targetPath) => {
    if (typeof onLoginSuccess === 'function') {
      onLoginSuccess(targetPath);
      return;
    }
    if (typeof navigate === 'function') {
      navigate(targetPath, { replace: true });
      return;
    }
    window.location.assign(targetPath);
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessBanner('');

    if (!identifier.trim()) {
      setErrorMsg('Please enter your Email or Staff ID.');
      return;
    }

    if (!password.trim() || password.length < 4) {
      setErrorMsg('Please enter a valid password (minimum 4 characters).');
      return;
    }

    setIsLoading(true);

    try {
      // রোল না পাঠিয়ে শুধু identifier ও password পাঠানো হচ্ছে; ডাটাবেজ থেকে রোল ভেরিফাই হবে
      const { data } = await API.post('/auth/login', {
        identifier: identifier.trim(),
        password,
        rememberMe
      });

      if (!data?.success) {
        setErrorMsg(data?.message || 'Sign in failed. Please try again.');
        setIsLoading(false);
        return;
      }

      const storage = rememberMe ? localStorage : sessionStorage;
      if (data.token) {
        storage.setItem('token', data.token);
        localStorage.setItem('token', data.token);
      }
      if (data.user) {
        storage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('user', JSON.stringify(data.user));
      }

      const targetRoute = data.redirectTo || '/admin/orders';
      const userRoleLabel = data.user?.role || 'User';

      setSuccessBanner(
        `Signed in as ${data.user?.fullName || userRoleLabel} (${userRoleLabel}). Redirecting...`
      );

      setTimeout(() => {
        redirectToPath(targetRoute);
      }, 500);
    } catch (err) {
      console.error('Login error:', err);
      const serverMessage = err.response?.data?.message;
      setErrorMsg(
        serverMessage || 'Unable to connect to the server. Please try again.'
      );
      setIsLoading(false);
    }
  };

  const handlePasswordRecovery = (e) => {
    e.preventDefault();
    if (!recoveryEmail.trim()) return;

    setRecoverySuccess(true);
    setTimeout(() => {
      setRecoverySuccess(false);
      setRecoveryEmail('');
      setIsForgotOpen(false);
    }, 1800);
  };

  return (
    <div className="min-h-screen w-full bg-stone-950 text-slate-900 font-sans antialiased flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-x-hidden selection:bg-amber-500/20 selection:text-amber-900">
      <div
        className="fixed inset-0 bg-cover bg-center scale-105 opacity-30 pointer-events-none"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1800&q=80')`
        }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 bg-gradient-to-b from-stone-950/85 via-stone-950/80 to-stone-950/95 pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26rem] h-[26rem] rounded-full bg-amber-500/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      <main className="relative z-10 w-full max-w-[420px]">
        <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/50 border border-white/20 p-7 sm:p-9">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/25 mb-3.5">
              <UtensilsCrossed className="w-6 h-6 text-white stroke-[2.2]" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Savoria <span className="text-amber-600">POS</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Sign in with your account credentials
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successBanner && (
            <div
              role="status"
              className="mb-4 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successBanner}</span>
            </div>
          )}

          <form onSubmit={handleSignIn} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="staff-identifier"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email or Staff ID
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="staff-identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@savoria.com or EMP-1001"
                  className="w-full pl-10 pr-4 py-2.5 sm:py-3 bg-stone-50/80 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-2.5 sm:py-3 bg-stone-50/80 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none group">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500/30 accent-amber-600 cursor-pointer"
                />
                <span className="text-xs font-medium text-slate-600 group-hover:text-slate-900 transition-colors">
                  Remember me
                </span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setRecoveryEmail(identifier.includes('@') ? identifier : '');
                  setIsForgotOpen(true);
                }}
                className="text-xs font-semibold text-amber-700 hover:text-amber-600 transition-colors cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-sm shadow-lg shadow-slate-900/20 flex items-center justify-center gap-2 transition-all duration-150 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4 text-amber-400" />
                </>
              )}
            </button>
          </form>
        </div>

        <footer className="mt-6 text-center text-[11px] text-stone-400/80 flex items-center justify-center gap-2">
          <span>© 2026 Savoria Hospitality</span>
          <span>•</span>
          <span className="font-mono text-stone-400">POS-TERM-01</span>
        </footer>
      </main>

      {isForgotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-100 relative">
            <button
              type="button"
              onClick={() => setIsForgotOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h2
              id="forgot-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Reset Terminal Password
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Enter your registered staff email to receive a password reset link
              or temporary shift PIN.
            </p>

            {recoverySuccess ? (
              <div className="mt-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Reset link sent! Please check your inbox.</span>
              </div>
            ) : (
              <form onSubmit={handlePasswordRecovery} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="recovery-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Staff Email
                  </label>
                  <input
                    id="recovery-email"
                    type="email"
                    required
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="staff@savoria.com"
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  Send Reset Link
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}