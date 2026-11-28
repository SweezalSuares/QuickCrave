import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import {
  ArrowRight,
  Clock,
  Moon,
  Plus,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { playBowlDropSound } from '../lib/sound';
import { QuickCraveLogoMark } from './QuickCraveLogo';

const BOWL_INGREDIENTS = [
  {
    id: 'saffron-rice',
    name: 'Saffron Herb Rice',
    category: 'Base',
    price: 45,
    prepMins: 2,
    calories: 210,
    color: '#FCD34D',
    accent: '#D97706',
  },
  {
    id: 'charred-paneer',
    name: 'Charred Tikka Paneer',
    category: 'Protein',
    price: 55,
    prepMins: 3,
    calories: 195,
    color: '#EA580C',
    accent: '#9A3412',
  },
  {
    id: 'crispy-falafel',
    name: 'Herb Crispy Falafel',
    category: 'Protein',
    price: 40,
    prepMins: 2,
    calories: 165,
    color: '#B45309',
    accent: '#78350F',
  },
  {
    id: 'avocado',
    name: 'Fresh Avocado Fans',
    category: 'Topping',
    price: 35,
    prepMins: 1,
    calories: 120,
    color: '#65A30D',
    accent: '#365314',
  },
  {
    id: 'roasted-corn',
    name: 'Charred Sweet Corn',
    category: 'Topping',
    price: 20,
    prepMins: 1,
    calories: 85,
    color: '#FACC15',
    accent: '#A16207',
  },
  {
    id: 'mint-crema',
    name: 'Mint Yogurt Crema',
    category: 'Drizzle',
    price: 15,
    prepMins: 1,
    calories: 45,
    color: '#2DD4BF',
    accent: '#0D9488',
  },
];

const FEATURED_DISHES = [
  {
    id: 'dish-sandwich',
    title: 'Grilled Club Sandwich',
    shop: 'Campus Grill & Toast',
    meal: 'Breakfast',
    prep: '4m',
    price: 85,
    image: '/src/assets/images/campus_grilled_sandwich_1795701423245.jpg',
    note: 'Triple-decker toasted sourdough with melted cheddar, herb paneer & mint mayo.',
  },
  {
    id: 'dish-burger',
    title: 'Crispy Gourmet Burger',
    shop: 'Campus Grill & Toast',
    meal: 'Lunch',
    prep: '6m',
    price: 125,
    image: '/src/assets/images/campus_crispy_burger_1795701423706.jpg',
    note: 'Toasted brioche bun, crunchy spiced patty, cheddar melt & smoky chipotle drizzle.',
  },
  {
    id: 'dish-maggie',
    title: 'Masala Cheese Maggi',
    shop: 'Hot Bowl & Noodles',
    meal: 'Dinner',
    prep: '4m',
    price: 65,
    image: '/src/assets/images/campus_masala_maggie_1795701423456.jpg',
    note: 'Steaming street-style masala noodles tossed with sweet corn, peppers & melted cheese.',
  },
  {
    id: 'dish-coffee',
    title: 'Cold Brew Iced Coffee',
    shop: 'Chai & Bites Hub',
    meal: 'Beverages',
    prep: '2m',
    price: 85,
    image: '/src/assets/images/dish_iced_coffee_1794820704337.jpg',
    note: '16-hour slow-steeped espresso chilled over milk foam and caramel drizzle.',
  },
];

export const LandingPage = ({
  dark,
  onToggleDark,
  soundOn,
  onToggleSound,
  onEnterPortal,
}) => {
  const [heroMode, setHeroMode] = useState('photo');
  const [bowlIds, setBowlIds] = useState(['saffron-rice', 'charred-paneer', 'avocado']);
  const [hoveredDishId, setHoveredDishId] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  // Smooth cursor spotlight coordinates
  const rawMouseX = useMotionValue(-400);
  const rawMouseY = useMotionValue(-400);
  const smoothMouseX = useSpring(rawMouseX, { stiffness: 180, damping: 26, mass: 0.5 });
  const smoothMouseY = useSpring(rawMouseY, { stiffness: 180, damping: 26, mass: 0.5 });
  const cursorSpotlight = useMotionTemplate`radial-gradient(460px circle at ${smoothMouseX}px ${smoothMouseY}px, rgba(217, 119, 6, 0.11), rgba(20, 83, 45, 0.08) 42%, transparent 72%)`;

  useEffect(() => {
    function handleWindowMove(e) {
      rawMouseX.set(e.clientX);
      rawMouseY.set(e.clientY);
    }
    function handleScroll() {
      setScrolled(window.scrollY > 16);
    }
    handleScroll();
    window.addEventListener('pointermove', handleWindowMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [rawMouseX, rawMouseY]);

  const selectedItems = bowlIds
    .map(id => BOWL_INGREDIENTS.find(item => item.id === id))
    .filter(Boolean);

  const bowlPrice = selectedItems.reduce((sum, item) => sum + item.price, 0);
  const bowlCalories = selectedItems.reduce((sum, item) => sum + item.calories, 0);
  const bowlPrepMins =
    selectedItems.length === 0
      ? 0
      : Math.max(2, Math.ceil(selectedItems.reduce((s, i) => s + i.prepMins, 0) * 0.65));

  function toggleIngredient(id) {
    setBowlIds(prev => {
      if (prev.includes(id)) {
        return prev.filter(item => item !== id);
      }
      const next = [...prev, id];
      playBowlDropSound(next.length - 1);
      return next;
    });
  }

  function fillChefBowl() {
    const preset = ['saffron-rice', 'charred-paneer', 'crispy-falafel', 'avocado', 'roasted-corn', 'mint-crema'];
    setBowlIds(preset);
    playBowlDropSound(5);
  }

  function clearBowl() {
    setBowlIds([]);
  }

  const hasRice = bowlIds.includes('saffron-rice');
  const hasPaneer = bowlIds.includes('charred-paneer');
  const hasFalafel = bowlIds.includes('crispy-falafel');
  const hasAvocado = bowlIds.includes('avocado');
  const hasCorn = bowlIds.includes('roasted-corn');
  const hasCrema = bowlIds.includes('mint-crema');

  return (
    <div className="relative min-h-screen bg-[#FBF8F1] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors flex flex-col overflow-x-clip">
      {/* Cursor-Reactive Ambient Glow Layer */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10"
        style={{ background: cursorSpotlight }}
      />

      {/* Fixed Top Bar that travels with page scroll */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-200 border-b ${
          scrolled
            ? 'bg-[#FBF8F1]/95 dark:bg-slate-950/95 backdrop-blur-lg border-emerald-950/15 dark:border-slate-800 shadow-md'
            : 'bg-[#FBF8F1]/90 dark:bg-slate-950/90 backdrop-blur-md border-emerald-950/10 dark:border-slate-800'
        }`}
      >
        <div className={`max-w-7xl mx-auto px-6 flex items-center justify-between gap-8 transition-all duration-200 ${scrolled ? 'h-16' : 'h-20'}`}>
          <motion.a
            href="#top"
            whileHover={{ scale: 1.03 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="flex items-center gap-3 whitespace-nowrap shrink-0"
          >
            <QuickCraveLogoMark className="w-10 h-10 shrink-0 shadow-xs rounded-xl" />
            <span className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight leading-none">
              <span className="text-[#14532D] dark:text-emerald-400">Quick</span>
              <span className="text-[#D97706] dark:text-amber-400">Crave</span>
            </span>
          </motion.a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-700 dark:text-slate-300">
            <a href="#dishes" className="hover:text-[#D97706] dark:hover:text-amber-400 transition-colors whitespace-nowrap shrink-0">
              Menu Showcase
            </a>
            <a href="#workflow" className="hover:text-[#14532D] dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#intelligence" className="hover:text-[#7C3AED] dark:hover:text-purple-400 transition-colors whitespace-nowrap shrink-0">
              AI Engine
            </a>
            <a href="#portals" className="hover:text-[#0D9488] dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0">
              Portals
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundOn ? 'Mute alert sounds' : 'Enable alert sounds'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={soundOn ? 'Sound On' : 'Sound Muted'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-[#0D9488]" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={dark ? 'Light Theme' : 'Dark Theme'}
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            <button
              type="button"
              onClick={() => onEnterPortal('login')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Launch Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 pt-20">
        {/* Hero Section */}
        <section id="top" className="relative overflow-hidden scroll-mt-24">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(20,83,45,0.09),transparent_58%),radial-gradient(ellipse_at_bottom_left,rgba(217,119,6,0.06),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.12),transparent_55%)]"
            aria-hidden="true"
          />

          <div className="relative max-w-7xl mx-auto px-6 pt-12 pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="lg:col-span-5 space-y-5 relative z-20"
              >
                {/* Prominent Hero Brand Lockup with Two-Tone QuickCrave & Logo */}
                <motion.div
                  whileHover={{ y: -3, scale: 1.02 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                  className="inline-flex items-center gap-3.5"
                >
                  <QuickCraveLogoMark className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 shadow-md rounded-2xl" />
                  <div className="font-display font-extrabold tracking-tight leading-none" style={{ fontSize: 'clamp(2.5rem, 4.4vw, 3.8rem)' }}>
                    <span className="text-[#14532D] dark:text-emerald-400">Quick</span>
                    <span className="text-[#D97706] dark:text-amber-400">Crave</span>
                  </div>
                </motion.div>

                <h1
                  className="font-display font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.06] text-balance"
                  style={{ fontSize: 'clamp(2.15rem, 3.6vw, 3.25rem)' }}
                >
                  Your break. Your bite.{' '}
                  <span className="text-[#14532D] dark:text-emerald-400">Your time.</span>
                </h1>

                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-md">
                  Pre-order freshly plated campus meals between classes, lock your 10-minute pickup window, and collect straight from the counter when your QR chime rings.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <motion.button
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    type="button"
                    onClick={() => onEnterPortal('login')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#14532D] hover:bg-[#166534] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    <span>Order or Manage Shop</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </div>

                <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-3 gap-4 max-w-md text-xs">
                  <div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white">10-Min</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">Pickup slots</div>
                  </div>
                  <div>
                    <div className="font-mono font-bold text-[#0D9488]">QR Chime</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">Ready alerts</div>
                  </div>
                  <div>
                    <div className="font-mono font-bold text-[#7C3AED]">AI ETA</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">Live wait sync</div>
                  </div>
                </div>
              </motion.div>

              {/* Editorial Realistic Showcase: Signature Gourmet Bowl + Interactive Fill-Your-Bowl */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08, ease: 'easeOut' }}
                className="lg:col-span-7"
              >
                <div className="bg-white dark:bg-slate-900 border border-emerald-950/10 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xl">
                  <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#FBF8F1]/80 dark:bg-slate-950/80">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setHeroMode('photo')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          heroMode === 'photo'
                            ? 'bg-[#14532D] text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        Chef&apos;s Gourmet Bowl
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroMode('game')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          heroMode === 'game'
                            ? 'bg-[#14532D] text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        Fill Your Bowl
                      </button>
                    </div>

                    <div className="flex items-center gap-2.5 text-xs font-mono">
                      <span className="text-[#0D9488] font-semibold">
                        {heroMode === 'photo' ? 'Prep ~4m' : `Prep ~${bowlPrepMins}m`}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {heroMode === 'photo' ? '₹165' : `₹${bowlPrice}`}
                      </span>
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    {heroMode === 'photo' ? (
                      <motion.div
                        key="photo"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="relative aspect-[16/10] bg-slate-900 overflow-hidden group"
                      >
                        <img
                          src="/src/assets/images/hero_gourmet_bowl_1794825454003.jpg"
                          alt="QuickCrave signature saffron rice, charred tikka paneer, crispy falafel, avocado, sweet corn, and mint crema stoneware bowl"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />

                        <div className="absolute inset-x-0 bottom-0 p-6 flex flex-wrap items-end justify-between gap-4 text-white">
                          <div className="space-y-1 max-w-md">
                            <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
                              Grill &amp; Bowl Co. · Counter C-02
                            </div>
                            <h2 className="font-display text-xl sm:text-2xl font-bold leading-snug">
                              Charred Paneer &amp; Saffron Harvest Bowl
                            </h2>
                            <p className="text-xs text-slate-200/90">
                              Herb basmati, tikka paneer, crispy falafel, fresh avocado &amp; mint crema.
                            </p>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setHeroMode('game')}
                              className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md text-white text-xs font-semibold transition-colors"
                            >
                              Customize Bowl
                            </button>
                            <button
                              type="button"
                              onClick={() => onEnterPortal('login')}
                              className="px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-colors"
                            >
                              Pre-Order · ₹165
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="game"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center"
                      >
                        {/* Realistic Stoneware Bowl Stage */}
                        <div className="md:col-span-6 flex flex-col items-center justify-center bg-[#FBF8F1] dark:bg-slate-950 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
                          <svg viewBox="0 0 280 280" className="w-60 h-60" aria-label="Interactive QuickCrave Bowl">
                            <defs>
                              <radialGradient id="tableGlow" cx="50%" cy="52%" r="50%">
                                <stop offset="55%" stopColor="#0F172A" stopOpacity="0.22" />
                                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
                              </radialGradient>
                              <radialGradient id="stonewareRim" cx="38%" cy="32%" r="68%">
                                <stop offset="0%" stopColor="#FFFDF9" />
                                <stop offset="68%" stopColor="#EFE9DC" />
                                <stop offset="100%" stopColor="#CBBFA8" />
                              </radialGradient>
                              <radialGradient id="bowlWell" cx="46%" cy="44%" r="58%">
                                <stop offset="0%" stopColor="#FAF6EE" />
                                <stop offset="80%" stopColor="#ECE3D2" />
                                <stop offset="100%" stopColor="#D7CCB7" />
                              </radialGradient>
                              <radialGradient id="riceGrad" cx="42%" cy="38%" r="60%">
                                <stop offset="0%" stopColor="#FEF08A" />
                                <stop offset="65%" stopColor="#FCD34D" />
                                <stop offset="100%" stopColor="#D97706" />
                              </radialGradient>
                              <linearGradient id="paneerGrad" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stopColor="#FB923C" />
                                <stop offset="100%" stopColor="#C2410C" />
                              </linearGradient>
                              <radialGradient id="falafelGrad" cx="35%" cy="35%" r="65%">
                                <stop offset="0%" stopColor="#D97706" />
                                <stop offset="100%" stopColor="#78350F" />
                              </radialGradient>
                            </defs>

                            <ellipse cx="144" cy="150" rx="120" ry="114" fill="url(#tableGlow)" />
                            <circle cx="140" cy="140" r="118" fill="url(#stonewareRim)" stroke="#14532D" strokeWidth="3.5" />
                            <circle cx="140" cy="140" r="108" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.6" />
                            <circle cx="140" cy="140" r="99" fill="url(#bowlWell)" stroke="#D4C8B4" strokeWidth="2" />

                            {bowlIds.length === 0 && (
                              <text
                                x="140"
                                y="144"
                                textAnchor="middle"
                                className="fill-slate-400 text-[12px] font-semibold"
                              >
                                Empty Stoneware Bowl — Tap Items
                              </text>
                            )}

                            {hasRice && (
                              <motion.g
                                initial={{ opacity: 0, scale: 0.85 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.25 }}
                              >
                                <circle cx="140" cy="140" r="88" fill="url(#riceGrad)" opacity="0.96" />
                                <ellipse cx="116" cy="118" rx="28" ry="22" fill="#FEF9C3" opacity="0.55" />
                                <ellipse cx="164" cy="156" rx="30" ry="24" fill="#F59E0B" opacity="0.35" />
                                <ellipse cx="122" cy="148" rx="4" ry="2" transform="rotate(24 122 148)" fill="#FFFBEB" />
                                <ellipse cx="152" cy="116" rx="4.5" ry="2" transform="rotate(-18 152 116)" fill="#FFFBEB" />
                                <ellipse cx="136" cy="128" rx="4" ry="1.8" transform="rotate(40 136 128)" fill="#FFFBEB" />
                                <ellipse cx="168" cy="138" rx="4" ry="1.8" transform="rotate(-32 168 138)" fill="#FFFBEB" />
                                <ellipse cx="106" cy="134" rx="4" ry="1.8" transform="rotate(12 106 134)" fill="#FFFBEB" />
                              </motion.g>
                            )}

                            {hasPaneer && (
                              <motion.g
                                initial={{ opacity: 0, y: -14, scale: 0.88 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.28 }}
                              >
                                <rect x="86" y="88" width="32" height="26" rx="6" transform="rotate(-14 102 101)" fill="url(#paneerGrad)" stroke="#7C2D12" strokeWidth="1.5" />
                                <rect x="124" y="78" width="30" height="25" rx="6" transform="rotate(9 139 90)" fill="url(#paneerGrad)" stroke="#7C2D12" strokeWidth="1.5" />
                                <rect x="96" y="120" width="30" height="24" rx="6" transform="rotate(16 111 132)" fill="url(#paneerGrad)" stroke="#7C2D12" strokeWidth="1.5" />
                                <line x1="91" y1="95" x2="111" y2="100" stroke="#431407" strokeWidth="2.2" strokeLinecap="round" />
                                <line x1="94" y1="103" x2="113" y2="107" stroke="#431407" strokeWidth="2" strokeLinecap="round" />
                                <line x1="129" y1="86" x2="148" y2="90" stroke="#431407" strokeWidth="2.2" strokeLinecap="round" />
                              </motion.g>
                            )}

                            {hasFalafel && (
                              <motion.g
                                initial={{ opacity: 0, y: -14, scale: 0.88 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.28 }}
                              >
                                <circle cx="172" cy="98" r="18" fill="url(#falafelGrad)" stroke="#451A03" strokeWidth="1.8" />
                                <circle cx="195" cy="128" r="17" fill="url(#falafelGrad)" stroke="#451A03" strokeWidth="1.8" />
                                <circle cx="164" cy="132" r="16.5" fill="url(#falafelGrad)" stroke="#451A03" strokeWidth="1.8" />
                                <circle cx="169" cy="95" r="2.2" fill="#84CC16" />
                                <circle cx="177" cy="102" r="2" fill="#84CC16" />
                                <circle cx="193" cy="126" r="2.2" fill="#84CC16" />
                                <circle cx="162" cy="130" r="2" fill="#84CC16" />
                              </motion.g>
                            )}

                            {hasAvocado && (
                              <motion.g
                                initial={{ opacity: 0, y: -12, scale: 0.88 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.26 }}
                              >
                                <path d="M72 154 Q96 132 120 152 Q98 170 72 154 Z" fill="#84CC16" stroke="#365314" strokeWidth="1.5" />
                                <path d="M80 171 Q106 149 130 169 Q106 187 80 171 Z" fill="#65A30D" stroke="#365314" strokeWidth="1.5" />
                                <path d="M96 187 Q122 167 144 185 Q120 201 96 187 Z" fill="#A3E635" stroke="#365314" strokeWidth="1.5" />
                              </motion.g>
                            )}

                            {hasCorn && (
                              <motion.g
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.25 }}
                              >
                                <circle cx="154" cy="176" r="6.5" fill="#FACC15" stroke="#854D0E" strokeWidth="1" />
                                <circle cx="169" cy="168" r="6.5" fill="#FDE047" stroke="#854D0E" strokeWidth="1" />
                                <circle cx="181" cy="180" r="6.5" fill="#EAB308" stroke="#854D0E" strokeWidth="1" />
                                <circle cx="164" cy="189" r="6.5" fill="#FACC15" stroke="#854D0E" strokeWidth="1" />
                                <circle cx="190" cy="162" r="6" fill="#FEF08A" stroke="#854D0E" strokeWidth="1" />
                                <circle cx="144" cy="164" r="6" fill="#FACC15" stroke="#854D0E" strokeWidth="1" />
                              </motion.g>
                            )}

                            {hasCrema && (
                              <motion.path
                                initial={{ pathLength: 0, opacity: 0 }}
                                animate={{ pathLength: 1, opacity: 0.92 }}
                                transition={{ duration: 0.45 }}
                                d="M96 116 C126 98, 152 134, 178 118 C160 146, 114 142, 136 168 C152 184, 178 164, 186 150"
                                fill="none"
                                stroke="#14B8A6"
                                strokeWidth="6.5"
                                strokeLinecap="round"
                              />
                            )}
                          </svg>

                          <div className="mt-2 flex items-center justify-between w-full text-xs">
                            <span className="font-mono text-slate-500">
                              {bowlIds.length}/6 items · {bowlCalories} kcal
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={clearBowl}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <RotateCcw className="w-3 h-3" /> Empty
                              </button>
                              <button
                                type="button"
                                onClick={fillChefBowl}
                                className="px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] font-semibold hover:bg-amber-200/70"
                              >
                                Fill All
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Ingredient Selector */}
                        <div className="md:col-span-6 space-y-2.5">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            Tap Dish Items to Build Your Bowl
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2">
                            {BOWL_INGREDIENTS.map(item => {
                              const active = bowlIds.includes(item.id);
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => toggleIngredient(item.id)}
                                  className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between transition-colors ${
                                    active
                                      ? 'border-[#14532D] bg-[#DCFCE7] dark:bg-emerald-950/60 dark:border-emerald-600'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-slate-300'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className="w-3.5 h-3.5 rounded-full shrink-0 border"
                                      style={{ backgroundColor: item.color, borderColor: item.accent }}
                                    />
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                        {item.name}
                                      </div>
                                      <div className="text-[10px] text-slate-500 font-mono">
                                        {item.category} · +{item.prepMins}m
                                      </div>
                                    </div>
                                  </div>
                                  <span className="font-mono text-xs font-bold text-[#14532D] dark:text-emerald-400 shrink-0 ml-2 flex items-center gap-1">
                                    ₹{item.price}
                                    {!active && <Plus className="w-3 h-3" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => onEnterPortal('login')}
                            className="w-full py-2.5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                          >
                            <span>Serve &amp; Pre-Order Bowl (₹{bowlPrice})</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Middle Food Images Showcase Section (Cursor Pop-Up Interactive Gallery) */}
        <section id="dishes" className="relative z-20 max-w-7xl mx-auto px-6 py-14 border-t border-slate-200/80 dark:border-slate-800 scroll-mt-20">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Fresh From Campus Counters
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Move across any dish to inspect prep time, counter details, and instant pre-order pricing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterPortal('login')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Explore All Shops</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURED_DISHES.map((dish, idx) => {
              const isHovered = hoveredDishId === dish.id;
              return (
                <motion.div
                  key={dish.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  whileHover={{ y: -12, scale: 1.035 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20, delay: idx * 0.04 }}
                  onMouseEnter={() => setHoveredDishId(dish.id)}
                  onMouseLeave={() => setHoveredDishId(null)}
                  onClick={() => onEnterPortal('login')}
                  className={`cursor-pointer bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border transition-shadow ${
                    isHovered
                      ? 'border-[#D97706] shadow-2xl shadow-amber-900/15'
                      : 'border-slate-200 dark:border-slate-800 shadow-sm'
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={dish.image}
                      alt={dish.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-500 ${
                        isHovered ? 'scale-110' : 'scale-100'
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                      <span className="text-[11px] font-mono font-semibold text-amber-300">
                        {dish.meal} · {dish.prep}
                      </span>
                      <span className="font-mono tabular-nums text-sm font-bold">
                        ₹{dish.price}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="text-[11px] font-medium text-[#0D9488]">
                      {dish.shop}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {dish.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {dish.note}
                    </p>
                    <motion.div
                      animate={{ opacity: isHovered ? 1 : 0.72, x: isHovered ? 3 : 0 }}
                      transition={{ duration: 0.18 }}
                      className="pt-2 flex items-center gap-1 text-xs font-semibold text-[#14532D] dark:text-emerald-400"
                    >
                      <span>Pre-Order Dish</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </motion.div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Workflow Section with Cursor Pop-Up Cards */}
        <section id="workflow" className="relative z-20 max-w-7xl mx-auto px-6 py-12 border-t border-slate-200/80 dark:border-slate-800 scroll-mt-20">
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">How It Works</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <motion.div
              whileHover={{ y: -8, scale: 1.02 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#14532D] rounded-xl p-6 shadow-xs hover:shadow-lg transition-shadow"
            >
              <div className="w-9 h-9 rounded-lg bg-[#DCFCE7] dark:bg-emerald-950 text-[#15803D] dark:text-emerald-400 flex items-center justify-center mb-4">
                <Store className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">01. Pick Shop &amp; Slot</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Browse open campus shops with live crowd levels and reserve a break window.
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -8, scale: 1.02 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              className="bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-900/50 hover:border-[#7C3AED] rounded-xl p-6 shadow-xs hover:shadow-lg transition-shadow"
            >
              <div className="w-9 h-9 rounded-lg bg-[#F3E8FF] dark:bg-purple-950 text-[#7C3AED] dark:text-purple-300 flex items-center justify-center mb-4">
                <Sparkles className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">02. AI Kitchen Batching</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Vendors receive prioritized prep triggers and batch identical dishes ahead of arrival.
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -8, scale: 1.02 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              className="bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900/50 hover:border-[#0D9488] rounded-xl p-6 shadow-xs hover:shadow-lg transition-shadow"
            >
              <div className="w-9 h-9 rounded-lg bg-[#CCFBF1] dark:bg-teal-950 text-[#0D9488] dark:text-teal-300 flex items-center justify-center mb-4">
                <QrCode className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">03. Sound Alert &amp; QR Pickup</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Get an instant chime when your dish is ready and scan your QR token at the counter.
              </p>
            </motion.div>
          </div>
        </section>

        {/* AI Engine & Portals */}
        <section id="intelligence" className="relative z-20 max-w-7xl mx-auto px-6 py-12 border-t border-slate-200/80 dark:border-slate-800 scroll-mt-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <motion.div
              whileHover={{ y: -6 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              className="lg:col-span-7 bg-[#F3E8FF]/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/60 rounded-2xl p-7 flex flex-col justify-between"
            >
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#7C3AED] dark:text-purple-300 mb-3">
                  <Sparkles className="w-4 h-4" />
                  <span>Predictive Intelligence</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-3">
                  Demand forecasting, adaptive ETA, and wastage control.
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700 dark:text-slate-300 mt-4">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#7C3AED] shrink-0" />
                    <span>Break-slot demand prediction</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Adaptive vendor ETA calibration</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#15803D] shrink-0" />
                    <span>Order batching optimization</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#D97706] shrink-0" />
                    <span>No-show &amp; wastage scoring</span>
                  </div>
                </div>
              </div>

            </motion.div>

            <div id="portals" className="lg:col-span-5 grid grid-cols-1 gap-4 scroll-mt-20">
              <motion.button
                type="button"
                whileHover={{ y: -6, scale: 1.02 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                onClick={() => onEnterPortal('login')}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#14532D] rounded-xl p-5 transition-shadow hover:shadow-lg"
              >
                <div className="text-xs font-semibold text-[#14532D] dark:text-emerald-400 mb-1">Student &amp; Faculty Portal</div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Shop-first menus, order history, analytics &amp; ready chimes
                </div>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -6, scale: 1.02 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                onClick={() => onEnterPortal('login')}
                className="text-left bg-[#14532D] text-white rounded-xl p-5 border border-emerald-900 hover:bg-[#166534] transition-shadow hover:shadow-lg"
              >
                <div className="text-xs font-semibold text-amber-300 mb-1">Vendor Portal (1 Account = 1 Shop)</div>
                <div className="text-sm font-bold">
                  Priority prep queue, shop dish analytics &amp; menu image CRUD
                </div>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -6, scale: 1.02 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                onClick={() => onEnterPortal('login')}
                className="text-left bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-900 hover:border-[#7C3AED] rounded-xl p-5 transition-shadow hover:shadow-lg"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7C3AED] dark:text-purple-300 mb-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin Analytics &amp; Daily Economy</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Daily economy pricing, vendor profits, role assignment &amp; exports
                </div>
              </motion.button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-20 bg-white/80 dark:bg-slate-900/90 border-t border-slate-200/80 dark:border-slate-800 mt-8">
        <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 font-display font-extrabold text-xl tracking-tight">
              <QuickCraveLogoMark className="w-7 h-7 shrink-0 rounded-lg" />
              <span>
                <span className="text-[#14532D] dark:text-emerald-400">Quick</span>
                <span className="text-[#D97706] dark:text-amber-400">Crave</span>
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Campus dining pre-order, kitchen batching, and live QR pickup orchestration for students, faculty, and vendors.
            </p>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">Platform</div>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li><a href="#top" className="hover:text-[#14532D] dark:hover:text-emerald-400">Gourmet Bowl Showcase</a></li>
              <li><a href="#dishes" className="hover:text-[#D97706] dark:hover:text-amber-400">Menu Showcase</a></li>
              <li><a href="#workflow" className="hover:text-[#14532D] dark:hover:text-emerald-400">How It Works</a></li>
              <li><a href="#intelligence" className="hover:text-[#7C3AED] dark:hover:text-purple-400">AI Forecasting</a></li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">Portals</div>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => onEnterPortal('login')} className="hover:text-[#14532D] dark:hover:text-emerald-400">
                  Student &amp; Faculty Sign In
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onEnterPortal('register')} className="hover:text-[#14532D] dark:hover:text-emerald-400">
                  Register Account
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onEnterPortal('login')} className="hover:text-[#7C3AED] dark:hover:text-purple-400">
                  Admin Console
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">Campus Dining</div>
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono">
              <div>Mon – Sat · 08:00 – 20:30</div>
              <div>Central Courtyard &amp; Tech Block</div>
              <div className="text-[#0D9488] font-semibold">QR Counter Pickup Active</div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200/80 dark:border-slate-800 py-4 px-6 max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} QuickCrave. All rights reserved.</span>
          <span>Student · Faculty · Vendor · Admin</span>
        </div>
      </footer>
    </div>
  );
};
