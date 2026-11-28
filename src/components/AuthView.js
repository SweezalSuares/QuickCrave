import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  GraduationCap,
  Leaf,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { apiFetch, setStoredToken } from '../lib/api';

const DEMO_ACCOUNTS = [
  { label: 'Student', sub: 'Aarav Sharma', email: 'aarav@campus.edu', icon: GraduationCap },
  { label: 'Faculty', sub: 'Dr. Meera Krishnan', email: 'meera.faculty@campus.edu', icon: BookOpen },
  { label: 'Campus Admin', sub: 'Shops, Economy & Ops', email: 'admin@campus.edu', icon: ShieldCheck },
];

export const AuthView = ({
  initialMode = 'login',
  onBackHome,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState(
    initialMode === 'register' ? 'student-reg' : 'login'
  );

  // Shared fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('aarav@campus.edu');
  const [password, setPassword] = useState('campus123');

  // Student / Faculty fields
  const [rollNumber, setRollNumber] = useState('CS25B112');
  const [department, setDepartment] = useState('Computer Science');
  const [dietaryPreference, setDietaryPreference] = useState('all');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'student-reg' || mode === 'faculty-reg') {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            role: mode === 'faculty-reg' ? 'faculty' : 'student',
            name,
            email,
            password,
            rollNumber,
            department,
            dietaryPreference,
          }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            role: 'admin',
            name,
            email,
            password,
          }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: demoEmail, password: 'campus123' }),
      });
      setStoredToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#072917] via-[#14532D] to-[#0B3B24] dark:from-[#04180E] dark:via-[#0B321C] dark:to-[#071E12] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      {/* Animated Forest-Green Ambient Stage */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <motion.div
          animate={{ x: [0, 48, -20, 0], y: [0, -36, 24, 0], scale: [1, 1.12, 0.96, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-28 -left-24 w-[28rem] h-[28rem] rounded-full bg-emerald-400/20 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -54, 28, 0], y: [0, 42, -26, 0], scale: [1, 1.15, 0.94, 1] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-32 -right-24 w-[32rem] h-[32rem] rounded-full bg-teal-400/20 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, 30, -35, 0], y: [0, 28, -20, 0], opacity: [0.18, 0.3, 0.18] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[22rem] h-[22rem] rounded-full bg-amber-300/15 blur-3xl"
        />

        <motion.div
          animate={{ y: [0, -18, 0], rotate: [0, 8, -4, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-16 right-[12%] text-emerald-200/15"
        >
          <Leaf className="w-16 h-16" />
        </motion.div>
        <motion.div
          animate={{ y: [0, 20, 0], rotate: [0, -10, 5, 0] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-14 left-[8%] text-amber-200/15"
        >
          <UtensilsCrossed className="w-14 h-14" />
        </motion.div>
        <motion.div
          animate={{ y: [0, -14, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/2 left-[4%] text-teal-200/15 hidden lg:block"
        >
          <Sparkles className="w-10 h-10" />
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 max-w-5xl w-full mx-auto mb-4"
      >
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-emerald-200/20 backdrop-blur-md text-xs font-semibold text-emerald-50 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative z-10 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
      >
        {/* Left Deep Forest Panel */}
        <div className="lg:col-span-5 bg-[#0C3B20]/85 backdrop-blur-xl text-white rounded-2xl p-8 flex flex-col justify-between border border-emerald-300/20 shadow-2xl">
          <div>
            <div className="flex items-center gap-2.5 mb-8">
              <motion.div
                whileHover={{ rotate: 12, scale: 1.05 }}
                className="w-9 h-9 rounded-lg bg-amber-400 text-[#14532D] flex items-center justify-center shadow-sm"
              >
                <UtensilsCrossed className="w-5 h-5" />
              </motion.div>
              <span className="font-display text-lg font-bold tracking-tight">QuickCrave</span>
            </div>

            <h2 className="font-display text-2xl font-bold leading-tight mb-3 text-balance">
              Your break. Your bite. Your time.
            </h2>
            <p className="text-xs text-emerald-100/85 leading-relaxed">
              Students, Faculty, Vendor Shops &amp; Campus Operations. Vendor shops are registered directly through Campus Admin.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-emerald-400/20">
            <div className="text-[11px] font-medium text-emerald-200 mb-3">
              Demo Access (<span className="font-mono text-amber-300">campus123</span>)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map(acc => {
                const Icon = acc.icon;
                return (
                  <motion.button
                    key={acc.email}
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.99 }}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(acc.email)}
                    className="flex items-center gap-2.5 text-left px-3 py-2 rounded-lg bg-emerald-950/55 hover:bg-emerald-900/70 border border-emerald-400/20 transition-colors"
                  >
                    <Icon className="w-4 h-4 text-amber-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{acc.label}</div>
                      <div className="text-[11px] text-emerald-200/80 truncate">{acc.sub}</div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 bg-[#FBF8F1]/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl p-8 border border-emerald-200/30 dark:border-slate-800 shadow-2xl flex flex-col justify-center">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-emerald-950/10 dark:bg-slate-800 rounded-lg w-fit mb-6">
            {[
              { id: 'login', label: 'Sign In' },
              { id: 'student-reg', label: 'Student Register' },
              { id: 'faculty-reg', label: 'Faculty Register' },
              { id: 'admin-reg', label: 'Admin Register' },
            ].map(tabItem => {
              const active = mode === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => {
                    setMode(tabItem.id);
                    setError(null);
                    if (tabItem.id === 'student-reg') {
                      setEmail('');
                      setPassword('');
                      setRollNumber('CS25B112');
                    } else if (tabItem.id === 'faculty-reg') {
                      setEmail('');
                      setPassword('');
                      setRollNumber('FAC-CSE-12');
                    } else if (tabItem.id === 'admin-reg') {
                      setEmail('');
                      setPassword('');
                    }
                  }}
                  className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-[#14532D] dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tabItem.label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1">
                {mode === 'login'
                  ? 'Sign in to QuickCrave'
                  : mode === 'student-reg'
                  ? 'Student Registration'
                  : mode === 'faculty-reg'
                  ? 'Faculty Registration'
                  : 'Admin Registration'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                {mode === 'faculty-reg'
                  ? 'Full pre-order, live QR pickup, history & order analytics for faculty.'
                  : mode === 'admin-reg'
                  ? 'Create an admin account to register vendor shops, set daily economy pricing & manage roles.'
                  : mode === 'student-reg'
                  ? 'Create your student account for shop pre-ordering & analytics.'
                  : 'Students, faculty, admin, and admin-registered vendor accounts sign in here.'}
              </p>

              {error && (
                <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode !== 'login' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {mode === 'faculty-reg'
                        ? 'Faculty Name'
                        : mode === 'admin-reg'
                        ? 'Admin Full Name'
                        : 'Full Name'}
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder={
                        mode === 'faculty-reg'
                          ? 'Prof. Kavita Iyer'
                          : mode === 'admin-reg'
                          ? 'Ananya Menon'
                          : 'Priya Nair'
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 dark:text-white focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                )}

                {(mode === 'student-reg' || mode === 'faculty-reg') && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {mode === 'faculty-reg' ? 'Faculty ID' : 'Roll No.'}
                      </label>
                      <input
                        type="text"
                        value={rollNumber}
                        onChange={e => setRollNumber(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Department</label>
                      <input
                        type="text"
                        value={department}
                        onChange={e => setDepartment(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Diet</label>
                      <select
                        value={dietaryPreference}
                        onChange={e => setDietaryPreference(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 dark:text-white"
                      >
                        <option value="all">All</option>
                        <option value="veg">Veg Only</option>
                        <option value="high-protein">High Protein</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="name@campus.edu"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 dark:text-white focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 dark:text-white focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold transition-colors disabled:opacity-60 shadow-sm"
                >
                  <span>
                    {loading
                      ? 'Please wait...'
                      : mode === 'login'
                      ? 'Sign In'
                      : mode === 'student-reg'
                      ? 'Create Student Account'
                      : mode === 'faculty-reg'
                      ? 'Create Faculty Account'
                      : 'Create Admin Account'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </form>
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};
