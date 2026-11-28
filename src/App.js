/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { BellRing, CheckCircle2, X } from 'lucide-react';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { StudentPortal } from './components/StudentPortal';
import { VendorPortal } from './components/VendorPortal';
import { AdminPortal } from './components/AdminPortal';
import { AiAssistant } from './components/AiAssistant';
import { QuickCraveReloadSplash } from './components/QuickCraveLogo';
import { apiFetch, createCampusSocket, getStoredToken, setStoredToken } from './lib/api';
import { isSoundEnabled, playNotifSound, playReadySound, setSoundEnabled } from './lib/sound';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [socketTick, setSocketTick] = useState(0);
  const [showLanding, setShowLanding] = useState(true);
  const [authMode, setAuthMode] = useState('login');
  const [dark, setDark] = useState(() => localStorage.getItem('canteen_rush_theme') === 'dark');
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [toast, setToast] = useState(null);
  const [showReloadSplash, setShowReloadSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowReloadSplash(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('canteen_rush_theme', dark ? 'dark' : 'light');
  }, [dark]);

  function handleToggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      playNotifSound();
    }
  }

  function showToastBanner(banner) {
    setToast(banner);
    setTimeout(() => {
      setToast(curr => (curr?.id === banner.id ? null : curr));
    }, 6000);
  }

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }
    apiFetch('/api/auth/me')
      .then(res => {
        setUser(res.user);
        setShowLanding(false);
      })
      .catch(() => setStoredToken(null))
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    const socket = createCampusSocket(user);
    const bump = () => setSocketTick(t => t + 1);

    socket.on('campus:sync', bump);
    socket.on('order:created', bump);
    socket.on('economy:updated', econ => {
      bump();
      if (econ?.regimeLabel) {
        const pctLabel =
          econ.adjustmentPct > 0
            ? `+${econ.adjustmentPct}%`
            : `${econ.adjustmentPct}%`;
        showToastBanner({
          id: `econ-${Date.now()}`,
          title: `Daily Economy Pricing: ${econ.regimeLabel} (${pctLabel})`,
          message: 'All shop food prices have been automatically updated.',
          kind: 'info',
        });
      }
    });

    socket.on('order:updated', order => {
      bump();
      if ((user.role === 'student' || user.role === 'faculty') && order?.status === 'ready') {
        playReadySound();
        showToastBanner({
          id: `ready-${order.id}-${Date.now()}`,
          title: `Dish Ready: ${order.tokenCode}`,
          message: `${order.vendorName} — Show QR ${order.qrToken} for pickup.`,
          kind: 'ready',
        });
      }
    });

    socket.on('notification:new', notif => {
      bump();
      playNotifSound();
      if (notif?.title) {
        showToastBanner({
          id: notif.id || String(Date.now()),
          title: notif.title,
          message: notif.message,
          kind: 'info',
        });
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [user?.id, user?.role, user?.vendorId]);

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setShowLanding(true);
  }

  if (booting) {
    return (
      <AnimatePresence>
        {showReloadSplash && <QuickCraveReloadSplash key="reload-splash" />}
      </AnimatePresence>
    );
  }

  if (!user) {
    return (
      <>
        <AnimatePresence>
          {showReloadSplash && <QuickCraveReloadSplash key="reload-splash" />}
        </AnimatePresence>
        {showLanding ? (
          <LandingPage
            dark={dark}
            onToggleDark={() => setDark(d => !d)}
            soundOn={soundOn}
            onToggleSound={handleToggleSound}
            onEnterPortal={(mode = 'login') => {
              setAuthMode(mode);
              setShowLanding(false);
            }}
          />
        ) : (
          <AuthView
            initialMode={authMode}
            onBackHome={() => setShowLanding(true)}
            onAuthenticated={u => {
              setUser(u);
              setShowLanding(false);
            }}
          />
        )}
        <AiAssistant role="guest" />
      </>
    );
  }

  return (
    <>
      <AnimatePresence>
        {showReloadSplash && <QuickCraveReloadSplash key="reload-splash" />}
      </AnimatePresence>
      {toast && (
        <div className="fixed top-4 right-4 z-50 max-w-sm w-full">
          <div
            className={`rounded-xl border shadow-lg p-3.5 flex items-start gap-3 ${
              toast.kind === 'ready'
                ? 'bg-[#CCFBF1] border-[#0D9488] text-[#115E59]'
                : 'bg-white dark:bg-slate-900 border-[#BBF7D0] dark:border-emerald-800 text-slate-900 dark:text-white'
            }`}
          >
            {toast.kind === 'ready' ? (
              <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
            ) : (
              <BellRing className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold">{toast.title}</div>
              <div className="text-[11px] opacity-90 mt-0.5">{toast.message}</div>
            </div>
            <button onClick={() => setToast(null)} className="opacity-60 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {user.role === 'vendor' ? (
        <VendorPortal
          user={user}
          onLogout={handleLogout}
          socketTick={socketTick}
          dark={dark}
          onToggleDark={() => setDark(d => !d)}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
        />
      ) : user.role === 'admin' ? (
        <AdminPortal
          user={user}
          onLogout={handleLogout}
          socketTick={socketTick}
          dark={dark}
          onToggleDark={() => setDark(d => !d)}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
        />
      ) : (
        <StudentPortal
          user={user}
          onUserUpdated={setUser}
          onLogout={handleLogout}
          socketTick={socketTick}
          dark={dark}
          onToggleDark={() => setDark(d => !d)}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
        />
      )}

      <AiAssistant role={user.role} />
    </>
  );
}
