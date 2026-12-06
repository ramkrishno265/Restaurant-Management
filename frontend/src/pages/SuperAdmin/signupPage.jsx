import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChefHat,
  User,
  Store,
  Hash,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  CreditCard,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles
} from 'lucide-react';
import API from '../../services/api';

/**
 * Role definitions aligned with backend Prisma Role enum:
 * ADMIN -> creates a new Restaurant (generates branchCode)
 * CASHIER / KITCHEN -> joins an existing Restaurant using branchCode
 */
const SIGNUP_ROLES = [
  {
    id: 'admin',
    backendRole: 'ADMIN',
    label: 'Admin / Manager',
    shortLabel: 'Admin',
    icon: ShieldCheck,
    orgLabel: 'Restaurant / Outlet Name',
    orgPlaceholder: 'e.g. Savoria Bistro & Lounge',
    orgType: 'restaurant'
  },
  {
    id: 'cashier',
    backendRole: 'CASHIER',
    label: 'Cashier / POS',
    shortLabel: 'Cashier',
    icon: CreditCard,
    orgLabel: 'Branch Code',
    orgPlaceholder: 'e.g. SAV-4829',
    orgType: 'branch'
  },
  {
    id: 'kitchen',
    backendRole: 'KITCHEN',
    label: 'Kitchen Staff',
    shortLabel: 'Kitchen',
    icon: ChefHat,
    orgLabel: 'Branch Code',
    orgPlaceholder: 'e.g. SAV-4829',
    orgType: 'branch'
  }
];

export default function App({ onSwitchToLogin }) {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState('admin');

  const [fullName, setFullName] = useState('');
  const [orgField, setOrgField] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [registeredAccount, setRegisteredAccount] = useState(null);

  const activeRole =
    SIGNUP_ROLES.find((role) => role.id === selectedRole) || SIGNUP_ROLES[0];

  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: '', color: 'bg-slate-200' };
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    if (score <= 1) {
      return { score: 1, label: 'Weak', color: 'bg-red-500', text: 'text-red-600' };
    }
    if (score === 2) {
      return { score: 2, label: 'Fair', color: 'bg-amber-500', text: 'text-amber-600' };
    }
    if (score === 3) {
      return { score: 3, label: 'Good', color: 'bg-emerald-500', text: 'text-emerald-600' };
    }
    return { score: 4, label: 'Strong', color: 'bg-emerald-600', text: 'text-emerald-700' };
  }, [password]);

  const redirectToAdminLogin = () => {
    setErrorMsg('');
    if (typeof onSwitchToLogin === 'function') {
      onSwitchToLogin();
    }
    try {
      navigate('/admin/login', { replace: true });
    } catch {
      window.location.assign('/admin/login');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!orgField.trim()) {
      setErrorMsg(`Please enter your ${activeRole.orgLabel.toLowerCase()}.`);
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid work email address.');
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 7) {
      setErrorMsg('Please enter a valid phone number.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please double-check.');
      return;
    }
    if (!agreedToTerms) {
      setErrorMsg('Please agree to the Terms of Service & Privacy Policy.');
      return;
    }

    setIsLoading(true);

    const payload = {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      password,
      role: activeRole.backendRole,
      ...(activeRole.orgType === 'restaurant'
        ? { restaurantName: orgField.trim() }
        : { branchCode: orgField.trim().toUpperCase() })
    };

    try {
      const { data } = await API.post('/auth/signup', payload);

      if (!data?.success) {
        setErrorMsg(data?.message || 'Registration failed. Please try again.');
        return;
      }

      if (data.token) {
        localStorage.setItem('authToken', data.token);
      }
      if (data.user) {
        localStorage.setItem('authUser', JSON.stringify(data.user));
      }

      setRegisteredAccount({
        name: data.user?.fullName || fullName.trim(),
        role: activeRole.label,
        org: data.user?.restaurant?.name || orgField.trim(),
        branchCode:
          data.branchCode || data.user?.restaurant?.branchCode || null,
        staffId: data.user?.staffId || null,
        email: data.user?.email || email.trim().toLowerCase()
      });

      // Sign up সফল হলে সাথে সাথে /admin/login রুটে নেভিগেট করা
      redirectToAdminLogin();
    } catch (err) {
      console.error('Signup request error:', err);
      const serverMessage = err.response?.data?.message;
      setErrorMsg(
        serverMessage ||
          'Unable to connect to the server. Please check your connection.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetForm = () => {
    setRegisteredAccount(null);
    setFullName('');
    setOrgField('');
    setEmail('');
    setPhone('');
    setPassword('');
    setConfirmPassword('');
    setAgreedToTerms(false);
    setErrorMsg('');
  };

  const handleGoToLogin = (e) => {
    e.preventDefault();
    redirectToAdminLogin();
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
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30rem] h-[30rem] rounded-full bg-amber-500/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      <main className="relative z-10 w-full max-w-[460px] my-2">
        <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/50 border border-white/20 p-6 sm:p-8">
          <div className="flex flex-col items-center text-center mb-5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/25 mb-3">
              <ChefHat className="w-6 h-6 text-white stroke-[2.2]" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Savoria <span className="text-amber-600">POS</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Create Staff or Restaurant Account
            </p>
          </div>

          {registeredAccount ? (
            <div role="status" className="py-4 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold mb-2">
                  <Sparkles className="w-3 h-3" />
                  {registeredAccount.role}
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                  Account Created Successfully
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
                  Welcome aboard,{' '}
                  <span className="font-semibold text-slate-800">
                    {registeredAccount.name}
                  </span>
                  ! Your access for{' '}
                  <span className="font-semibold text-slate-800">
                    {registeredAccount.org}
                  </span>{' '}
                  is active under{' '}
                  <span className="text-amber-700 font-medium">
                    {registeredAccount.email}
                  </span>
                  .
                </p>

                {(registeredAccount.branchCode || registeredAccount.staffId) && (
                  <div className="mt-3 p-3 rounded-2xl bg-stone-100 border border-stone-200/80 text-xs text-slate-700 space-y-1">
                    {registeredAccount.branchCode && (
                      <div>
                        Branch Code:{' '}
                        <span className="font-mono font-bold text-slate-900">
                          {registeredAccount.branchCode}
                        </span>
                      </div>
                    )}
                    {registeredAccount.staffId && (
                      <div>
                        Staff ID:{' '}
                        <span className="font-mono font-bold text-slate-900">
                          {registeredAccount.staffId}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-col gap-2.5">
                <a
                  href="/admin/login"
                  onClick={handleGoToLogin}
                  className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-lg shadow-slate-900/15 flex items-center justify-center gap-2 transition-all"
                >
                  <span>Proceed to Sign In</span>
                  <ArrowRight className="w-4 h-4 text-amber-400" />
                </a>
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 py-1.5 transition-colors cursor-pointer"
                >
                  Register another staff member
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <div
                  role="tablist"
                  aria-label="Select account role"
                  className="grid grid-cols-3 gap-1.5 p-1 bg-stone-100 rounded-2xl border border-stone-200/80"
                >
                  {SIGNUP_ROLES.map((role) => {
                    const Icon = role.icon;
                    const isActive = selectedRole === role.id;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => {
                          setSelectedRole(role.id);
                          setErrorMsg('');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
                          isActive
                            ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-900/5'
                            : 'text-slate-500 hover:text-slate-800 hover:bg-white/60'
                        }`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-amber-600' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{role.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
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

              <form onSubmit={handleRegister} className="space-y-3.5" noValidate>
                <div>
                  <label
                    htmlFor="signup-fullname"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      id="signup-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Tariqul Islam"
                      className="w-full pl-10 pr-4 py-2.5 bg-stone-50/80 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-org"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {activeRole.orgLabel}
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      {activeRole.orgType === 'restaurant' ? (
                        <Store className="w-4 h-4" />
                      ) : (
                        <Hash className="w-4 h-4" />
                      )}
                    </div>
                    <input
                      id="signup-org"
                      type="text"
                      value={orgField}
                      onChange={(e) => setOrgField(e.target.value)}
                      placeholder={activeRole.orgPlaceholder}
                      className="w-full pl-10 pr-4 py-2.5 bg-stone-50/80 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="signup-email"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        id="signup-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@savoria.com"
                        className="w-full pl-10 pr-3 py-2.5 bg-stone-50/80 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Phone Number
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Phone className="w-4 h-4" />
                      </div>
                      <input
                        id="signup-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+880 1711-000000"
                        className="w-full pl-10 pr-3 py-2.5 bg-stone-50/80 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="signup-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    {password && (
                      <span className={`text-[11px] font-semibold ${passwordStrength.text}`}>
                        {passwordStrength.label}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full pl-10 pr-10 py-2.5 bg-stone-50/80 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500 transition-all"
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

                  {password.length > 0 && (
                    <div className="grid grid-cols-4 gap-1.5 mt-2" aria-hidden="true">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-colors duration-200 ${
                            step <= passwordStrength.score
                              ? passwordStrength.color
                              : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="signup-confirm-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Confirm Password
                    </label>
                    {confirmPassword.length > 0 && (
                      <span
                        className={`text-[11px] font-semibold ${
                          password === confirmPassword
                            ? 'text-emerald-600'
                            : 'text-red-500'
                        }`}
                      >
                        {password === confirmPassword ? 'Passwords match' : 'Mismatch'}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      id="signup-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className={`w-full pl-10 pr-10 py-2.5 bg-stone-50/80 border rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                        confirmPassword.length > 0 && password !== confirmPassword
                          ? 'border-red-300 focus:ring-red-500/20 focus:border-red-500'
                          : 'border-slate-200 focus:ring-amber-500/25 focus:border-amber-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-1">
                  <label className="inline-flex items-start gap-2.5 cursor-pointer select-none group">
                    <input
                      type="checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500/30 accent-amber-600 cursor-pointer shrink-0"
                    />
                    <span className="text-xs text-slate-600 leading-relaxed group-hover:text-slate-800 transition-colors">
                      I agree to the{' '}
                      <a
                        href="#terms"
                        onClick={(e) => e.preventDefault()}
                        className="font-semibold text-amber-700 hover:underline"
                      >
                        Terms of Service
                      </a>{' '}
                      and{' '}
                      <a
                        href="#privacy"
                        onClick={(e) => e.preventDefault()}
                        className="font-semibold text-amber-700 hover:underline"
                      >
                        Privacy Policy
                      </a>
                      .
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-sm shadow-lg shadow-slate-900/20 flex items-center justify-center gap-2 transition-all duration-150 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      <span>Creating {activeRole.shortLabel} Account...</span>
                    </>
                  ) : (
                    <>
                      <span>Create {activeRole.shortLabel} Account</span>
                      <ArrowRight className="w-4 h-4 text-amber-400" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-slate-100 text-center">
                <p className="text-xs text-slate-500">
                  Already have an account?{' '}
                  <a
                    href="/admin/login"
                    onClick={handleGoToLogin}
                    className="font-semibold text-amber-700 hover:text-amber-600 transition-colors"
                  >
                    Sign In
                  </a>
                </p>
              </div>
            </>
          )}
        </div>

        <footer className="mt-5 text-center text-[11px] text-stone-400/80 flex items-center justify-center gap-2">
          <span>© 2026 Savoria Hospitality</span>
          <span>•</span>
          <span className="font-mono text-stone-400">POS-REG-01</span>
        </footer>
      </main>
    </div>
  );
}