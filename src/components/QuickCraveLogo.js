import { useEffect, useState } from 'react';
import { motion } from 'motion/react';

export const QuickCraveLogoMark = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <rect x="2" y="2" width="44" height="44" rx="12" fill="#14532D" />
    <path
      d="M17 13C17 10.8 19 10.5 19 8.5M24 12C24 9.8 26 9.5 26 7.5M31 13C31 10.8 33 10.5 33 8.5"
      stroke="#FCD34D"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M11 22H37C37 29.5 31.2 35.5 24 35.5C16.8 35.5 11 29.5 11 22Z"
      fill="#FBF8F1"
    />
    <path d="M14 22H34" stroke="#D97706" strokeWidth="3" strokeLinecap="round" />
    <path d="M18 39H30" stroke="#FCD34D" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const QuickCraveReloadSplash = () => {
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft(prev => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.45, ease: 'easeInOut' }}
      className="fixed inset-0 z-[100] bg-gradient-to-br from-[#072917] via-[#14532D] to-[#0B3B24] flex flex-col items-center justify-center px-6 overflow-hidden select-none"
    >
      {/* Ambient emerald & warm gold floating light */}
      <motion.div
        animate={{ scale: [1, 1.18, 1], opacity: [0.22, 0.36, 0.22] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/20 blur-3xl"
      />
      <motion.div
        animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.35, 0.2] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -bottom-28 -right-24 w-[28rem] h-[28rem] rounded-full bg-amber-400/20 blur-3xl"
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Animated Bowl Emblem */}
        <motion.div
          initial={{ scale: 0.72, opacity: 0, y: 16 }}
          animate={{ scale: [0.96, 1.04, 1], opacity: 1, y: [0, -6, 0] }}
          transition={{
            opacity: { duration: 0.5 },
            scale: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
            y: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="mb-6 p-3 rounded-3xl bg-white/10 border border-emerald-200/25 backdrop-blur-md shadow-2xl"
        >
          <svg viewBox="0 0 64 64" className="w-20 h-20" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="60" height="60" rx="16" fill="#0F4425" />
            <motion.path
              animate={{ y: [2, -3, 2], opacity: [0.45, 1, 0.45] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              d="M22 18C22 14.5 25 14 25 11M32 16.5C32 13 35 12.5 35 9.5M42 18C42 14.5 45 14 45 11"
              stroke="#FCD34D"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M14 29H50C50 39.2 41.9 47.5 32 47.5C22.1 47.5 14 39.2 14 29Z"
              fill="#FBF8F1"
            />
            <path d="M18 29H46" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
            <path d="M24 52H40" stroke="#FCD34D" strokeWidth="3.2" strokeLinecap="round" />
          </svg>
        </motion.div>

        {/* Large Two-Tone QuickCrave Wordmark */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12 }}
          className="font-display font-extrabold tracking-tight leading-none mb-3"
          style={{ fontSize: 'clamp(2.75rem, 6vw, 4rem)' }}
        >
          <span className="text-white">Quick</span>
          <span className="text-[#F59E0B]">Crave</span>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.25 }}
          className="text-sm text-emerald-100/90 font-medium mb-7"
        >
          Your break. Your bite. Your time.
        </motion.p>

        {/* 5-Second Animated Progress Bar */}
        <div className="w-full max-w-xs space-y-2">
          <div className="h-2 w-full rounded-full bg-emerald-950/70 border border-emerald-400/20 overflow-hidden">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 5, ease: 'linear' }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-[#F59E0B] to-amber-300"
            />
          </div>
          <div className="flex items-center justify-between text-xs text-emerald-200/85 font-mono tabular-nums">
            <span>Preparing campus kitchens</span>
            <span>{secondsLeft}s</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
