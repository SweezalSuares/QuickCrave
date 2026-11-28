import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  History,
  LogOut,
  MapPin,
  Moon,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Sun,
  TrendingUp,
  Trophy,
  User as UserIcon,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { apiFetch } from '../lib/api';
import { computeOrderAnalytics } from '../lib/analytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

function rushBadgeClass(level) {
  if (level === 'High') {
    return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900';
  }
  if (level === 'Moderate') {
    return 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900';
  }
  return 'bg-[#CCFBF1] text-[#0D9488] border-[#99F6E4] dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900';
}

function formatCountdown(targetIso, nowMs) {
  const diff = Math.max(0, Math.floor((new Date(targetIso).getTime() - nowMs) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const StudentPortal = ({
  user,
  onUserUpdated,
  onLogout,
  socketTick,
  dark,
  onToggleDark,
  soundOn,
  onToggleSound,
}) => {
  const [tab, setTab] = useState('menu');
  const [loading, setLoading] = useState(true);
  const [canteens, setCanteens] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [breakWindows, setBreakWindows] = useState([]);
  const [pickupSlots, setPickupSlots] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [congestion, setCongestion] = useState([]);
  const [demandForecast, setDemandForecast] = useState([]);
  const [heatmap, setHeatmap] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [economy, setEconomy] = useState(null);
  const [orders, setOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Shop-first navigation: null = list of vendor shops; string = clicked shop menu
  const [selectedShopId, setSelectedShopId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);

  // Cart & pre-order checkout
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [groupMode, setGroupMode] = useState('none');
  const [joinGroupCode, setJoinGroupCode] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState(null);

  // Modals & Popovers
  const [customizingItem, setCustomizingItem] = useState(null);
  const [selectedCustoms, setSelectedCustoms] = useState({});
  const [qrOrder, setQrOrder] = useState(null);
  const [reviewOrder, setReviewOrder] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');

  // Profile form
  const [profName, setProfName] = useState(user.name);
  const [profRoll, setProfRoll] = useState(user.rollNumber || '');
  const [profDept, setProfDept] = useState(user.department || '');
  const [profDiet, setProfDiet] = useState(user.dietaryPreference || 'all');
  const [profUpi, setProfUpi] = useState(user.upiId || '');
  const [profBreaks, setProfBreaks] = useState(user.breakWindowIds || []);
  const [profSaved, setProfSaved] = useState(false);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  async function loadAll() {
    try {
      const [boot, ordRes, ntfRes] = await Promise.all([
        apiFetch('/api/campus/bootstrap'),
        apiFetch('/api/orders'),
        apiFetch('/api/notifications'),
      ]);
      setCanteens(boot.canteens || []);
      setVendors(boot.vendors || []);
      setBreakWindows(boot.breakWindows || []);
      setPickupSlots(boot.pickupSlots || []);
      if (!selectedSlotId && boot.pickupSlots && boot.pickupSlots.length > 0) {
        setSelectedSlotId(boot.pickupSlots[0].id);
      }
      setMenuItems(boot.menuItems || []);
      setCongestion(boot.congestion || []);
      setDemandForecast(boot.demandForecast || []);
      setHeatmap(boot.heatmap || []);
      setRecommendations(boot.recommendations || []);
      setEconomy(boot.economy || null);
      setOrders(ordRes.orders || []);
      setNotifications(ntfRes.notifications || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socketTick]);

  const activeShop = useMemo(
    () => vendors.find(v => v.id === selectedShopId) || null,
    [vendors, selectedShopId]
  );

  const shopMenuItems = useMemo(() => {
    if (!selectedShopId) return [];
    return menuItems.filter(m => m.vendorId === selectedShopId);
  }, [menuItems, selectedShopId]);

  const categories = useMemo(() => {
    const set = new Set(shopMenuItems.map(m => m.category));
    return ['All', ...Array.from(set)];
  }, [shopMenuItems]);

  const filteredItems = useMemo(() => {
    return shopMenuItems.filter(item => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (vegOnly && !item.isVeg) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !item.name.toLowerCase().includes(q) &&
          !item.description.toLowerCase().includes(q) &&
          !(item.tags || []).some(t => t.toLowerCase().includes(q))
        ) {
          return false;
        }
      }
      return true;
    });
  }, [shopMenuItems, selectedCategory, vegOnly, searchQuery]);

  const cartVendorId = cart.length > 0 ? cart[0].item.vendorId : null;
  const cartTotal = cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  const activeOrders = orders.filter(
    o => o.status === 'scheduled' || o.status === 'queued' || o.status === 'preparing' || o.status === 'ready'
  );
  const doneOrders = orders.filter(o => o.status === 'collected');
  const cancelledOrders = orders.filter(o => o.status === 'cancelled' || o.status === 'no_show');
  const filteredHistoryOrders = useMemo(() => {
    const base =
      historyFilter === 'pending'
        ? activeOrders
        : historyFilter === 'done'
        ? doneOrders
        : historyFilter === 'cancelled'
        ? cancelledOrders
        : orders;
    const q = historySearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      o =>
        o.tokenCode.toLowerCase().includes(q) ||
        o.vendorName.toLowerCase().includes(q) ||
        o.items.some(it => it.name.toLowerCase().includes(q))
    );
  }, [orders, activeOrders, doneOrders, cancelledOrders, historyFilter, historySearch]);

  const myAnalytics = useMemo(() => computeOrderAnalytics(orders, menuItems), [orders, menuItems]);

  const unreadNotifs = notifications.filter(n => !n.read).length;

  function openShop(vendorId) {
    setSelectedShopId(vendorId);
    setSelectedCategory('All');
    setSearchQuery('');
  }

  function openCustomize(item) {
    if (cartVendorId && cartVendorId !== item.vendorId) {
      setOrderError('Cart contains items from another shop. Clear cart or complete that order first.');
      setCartOpen(true);
      return;
    }
    if (!item.customizations || item.customizations.length === 0) {
      addToCart(item, item.price, []);
      return;
    }
    const defaults = {};
    item.customizations.forEach(g => {
      if (g.options.length > 0) defaults[g.name] = g.options[0].label;
    });
    setSelectedCustoms(defaults);
    setCustomizingItem(item);
  }

  function addToCart(item, unitPrice, customs) {
    const key = `${item.id}::${customs.join('|')}`;
    setCart(prev => {
      const existing = prev.find(c => c.key === key);
      if (existing) {
        return prev.map(c => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { key, item, qty: 1, unitPrice, customizations: customs }];
    });
    setOrderError(null);
  }

  function confirmCustomize() {
    if (!customizingItem) return;
    let delta = 0;
    const labels = [];
    (customizingItem.customizations || []).forEach(g => {
      const chosen = selectedCustoms[g.name];
      if (chosen) {
        labels.push(chosen);
        const opt = g.options.find(o => o.label === chosen);
        if (opt) delta += opt.priceDelta;
      }
    });
    addToCart(customizingItem, customizingItem.price + delta, labels);
    setCustomizingItem(null);
    setCartOpen(true);
  }

  async function handleCheckout(e) {
    e.preventDefault();
    if (cart.length === 0 || !cartVendorId) return;
    setPlacingOrder(true);
    setOrderError(null);
    try {
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          vendorId: cartVendorId,
          slotId: selectedSlotId,
          paymentMethod,
          groupAction: groupMode === 'none' ? undefined : groupMode,
          groupCode: groupMode === 'join' ? joinGroupCode : undefined,
          items: cart.map(c => ({
            itemId: c.item.id,
            qty: c.qty,
            unitPrice: c.unitPrice,
            customizations: c.customizations,
          })),
        }),
      });
      setCart([]);
      setCartOpen(false);
      setGroupMode('none');
      setJoinGroupCode('');
      setQrOrder(res.order);
      setTab('tracking');
      await loadAll();
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setPlacingOrder(false);
    }
  }

  async function handleCancelOrder(orderId) {
    try {
      await apiFetch(`/api/orders/${orderId}/cancel`, { method: 'POST' });
      await loadAll();
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to cancel order');
    }
  }

  function handleQuickReorder(ord) {
    const newCart = [];
    for (const it of ord.items) {
      const menu = menuItems.find(m => m.id === it.itemId);
      if (menu && menu.available && menu.stock > 0) {
        newCart.push({
          key: `${menu.id}::${(it.customizations || []).join('|')}`,
          item: menu,
          qty: it.qty,
          unitPrice: menu.price,
          customizations: it.customizations || [],
        });
      }
    }
    if (newCart.length > 0) {
      setCart(newCart);
      setCartOpen(true);
      setTab('menu');
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    if (!reviewOrder) return;
    await apiFetch(`/api/orders/${reviewOrder.id}/review`, {
      method: 'POST',
      body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
    });
    setReviewOrder(null);
    setReviewComment('');
    await loadAll();
  }

  async function saveProfile(e) {
    e.preventDefault();
    const res = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        name: profName,
        rollNumber: profRoll,
        department: profDept,
        dietaryPreference: profDiet,
        upiId: profUpi,
        breakWindowIds: profBreaks,
      }),
    });
    onUserUpdated(res.user);
    setProfSaved(true);
    setTimeout(() => setProfSaved(false), 2500);
  }

  async function markNotifsRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }

  const navItems = [
    { id: 'menu', label: 'Shops & Menu', icon: Store },
    { id: 'tracking', label: 'Live Pickup', icon: Clock, badge: activeOrders.length },
    { id: 'rush', label: 'Rush & Slots', icon: Flame },
    { id: 'history', label: 'Order History', icon: History, badge: orders.length },
    { id: 'analytics', label: 'My Analytics', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  const isFaculty = user.role === 'faculty';

  return (
    <div className="min-h-screen flex bg-[#FBF8F1] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Forest Green Sidebar Navigation */}
      <aside className="w-64 bg-[#14532D] text-white hidden md:flex flex-col justify-between shrink-0 border-r border-emerald-950">
        <div>
          <div className="px-5 py-5 border-b border-emerald-800/80">
            <div className="font-display text-base font-bold tracking-tight">QuickCrave</div>
            <div className="text-[11px] text-emerald-200/80 mt-0.5">
              {isFaculty ? 'Faculty Portal' : 'Student Portal'}
            </div>
          </div>
          <nav className="p-3 space-y-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-white text-[#14532D] font-semibold'
                      : 'text-emerald-100 hover:bg-emerald-800/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-[#CCFBF1] text-[#0D9488] font-bold">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-emerald-800/80">
          <div className="text-xs font-semibold text-white truncate">{user.name}</div>
          <div className="text-[11px] text-emerald-200/80 truncate mb-3">
            {user.rollNumber || (isFaculty ? 'Faculty' : 'Student')} · {user.department || 'Campus'}
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-950/50 hover:bg-emerald-950 border border-emerald-800 text-xs font-semibold text-emerald-100 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-sm font-bold text-[#14532D] dark:text-emerald-400 whitespace-nowrap">
              {navItems.find(n => n.id === tab)?.label}
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">
              · {vendors.length} Shops · {canteens.length} Canteens
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              title={soundOn ? 'Ready Chime On' : 'Ready Chime Muted'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-[#0D9488]" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>

            <button
              type="button"
              onClick={onToggleDark}
              title="Toggle Theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  if (!notifOpen && unreadNotifs > 0) markNotifsRead();
                }}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#15803D] text-white text-[10px] font-mono flex items-center justify-center">
                    {unreadNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl z-40 p-3">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">Alerts</span>
                    <button onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-slate-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <div className="text-xs text-slate-500 py-4 text-center">No notifications</div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} className="p-2.5 rounded-lg bg-[#FBF8F1] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Cart ({cartCount})</span>
              {cartTotal > 0 && <span className="font-mono text-amber-300">₹{cartTotal}</span>}
            </button>
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="md:hidden flex items-center gap-1 overflow-x-auto bg-[#14532D] px-3 py-2">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === item.id ? 'bg-white text-[#14532D]' : 'text-emerald-100 bg-emerald-800/50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-52 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : tab === 'menu' ? (
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Next Break & Slot Strip */}
              {breakWindows.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#CCFBF1] dark:bg-teal-950 text-[#0D9488] dark:text-teal-300 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {breakWindows[0].label} ({breakWindows[0].startTime} – {breakWindows[0].endTime})
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedShopId ? 'Select items to pre-order' : 'Select a vendor shop below to view menu'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">Next Slot</span>
                    <span className="font-mono text-xs font-semibold text-[#0D9488] bg-[#CCFBF1] dark:bg-teal-950 px-2.5 py-1 rounded">
                      {pickupSlots[0]?.label}
                    </span>
                  </div>
                </div>
              )}

              {/* Compact Daily Economy Banner when active */}
              {economy && economy.adjustmentPct !== 0 && (
                <div className="bg-[#FEF3C7]/80 dark:bg-amber-950/35 border border-[#FDE68A] dark:border-amber-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-[#92400E] dark:text-amber-200">
                    <TrendingUp className="w-4 h-4 text-[#D97706] shrink-0" />
                    <span>
                      <strong className="font-bold">Daily Economy Active:</strong> {economy.regimeLabel} ({economy.adjustmentPct > 0 ? `+${economy.adjustmentPct}%` : `${economy.adjustmentPct}%`} across all campus shops)
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#B45309] dark:text-amber-300">
                    {economy.dateLabel}
                  </span>
                </div>
              )}

              {/* STEP 1: VENDOR SHOPS DIRECTORY */}
              {!selectedShopId ? (
                <>
                  <section>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Store className="w-4 h-4 text-[#14532D] dark:text-emerald-400" />
                        <span>Campus Vendor Shops ({vendors.length})</span>
                      </h2>
                    </div>

                    {vendors.length === 0 ? (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
                        <Store className="w-8 h-8 text-[#14532D] dark:text-emerald-400 mx-auto mb-3 opacity-80" />
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          No vendor shops registered yet
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                          Campus vendor shops are registered through Campus Admin. Once a shop is added, its menu and live wait times will appear here.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {vendors.map(vendor => {
                          const c = congestion.find(x => x.vendorId === vendor.id);
                          const canteen = canteens.find(cn => cn.id === vendor.canteenId);
                          const shopItemCount = menuItems.filter(m => m.vendorId === vendor.id && m.available).length;
                          const rushLevel = c?.rushLevel ?? 'Low';
                          return (
                            <button
                              key={vendor.id}
                              type="button"
                              onClick={() => openShop(vendor.id)}
                              className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#14532D] dark:hover:border-emerald-500 p-5 transition-all flex flex-col justify-between group"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-3 min-w-0">
                                    {vendor.logoUrl && (
                                      <img
                                        src={vendor.logoUrl}
                                        alt={`${vendor.name} logo`}
                                        referrerPolicy="no-referrer"
                                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white"
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <span className="inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#DCFCE7] dark:bg-emerald-950 text-[#15803D] dark:text-emerald-300 mb-2">
                                        {vendor.counterCode} · {canteen?.name || 'Campus'}
                                      </span>
                                      <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-[#14532D] dark:group-hover:text-emerald-400 truncate">
                                        {vendor.name}
                                      </h3>
                                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                        {vendor.cuisine}
                                      </div>
                                    </div>
                                  </div>
                                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border shrink-0 ${rushBadgeClass(rushLevel)}`}>
                                    {rushLevel} Rush
                                  </span>
                                </div>

                                <div className="mt-4 flex items-center justify-between text-xs">
                                  <span className="font-mono text-[#0D9488] font-semibold">
                                    Wait ~{c?.estimatedWaitMins ?? Math.round(vendor.avgPrepMins)}m
                                  </span>
                                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700 dark:text-slate-300">
                                    <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                                    {vendor.rating}
                                  </span>
                                </div>

                                <div className="mt-2 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      rushLevel === 'High'
                                        ? 'bg-red-500'
                                        : rushLevel === 'Moderate'
                                        ? 'bg-[#D97706]'
                                        : 'bg-[#0D9488]'
                                    }`}
                                    style={{ width: `${c?.utilizationPct ?? 25}%` }}
                                  />
                                </div>

                                {c?.recommendedSwitchTo && (
                                  <div className="mt-2.5 text-[11px] font-medium text-[#14532D] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-950/50 px-2.5 py-1 rounded-md">
                                    AI Tip: Faster pickup at {c.recommendedSwitchTo}
                                  </div>
                                )}
                              </div>

                              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
                                <span className="text-slate-500 dark:text-slate-400 font-mono">
                                  {shopItemCount} {shopItemCount === 1 ? 'dish' : 'dishes'}
                                </span>
                                <span className="text-[#14532D] dark:text-emerald-400">
                                  {vendor.status === 'paused' ? 'Paused' : 'Open Shop Menu →'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* AI Smart Picks */}
                  {recommendations.length > 0 && (
                    <section className="bg-[#DCFCE7]/55 dark:bg-emerald-950/25 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-4 h-4 text-[#15803D] dark:text-emerald-400" />
                        <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300">AI Smart Picks · Low Wait</h2>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {recommendations.map(rec => (
                          <div key={rec.item.id} className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900/70 rounded-xl p-3.5 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                                <button
                                  type="button"
                                  onClick={() => openShop(rec.item.vendorId)}
                                  className="truncate font-semibold text-[#15803D] dark:text-emerald-400 hover:underline"
                                >
                                  {rec.vendorName}
                                </button>
                                <span className="font-mono text-[#0D9488] font-semibold">~{rec.estimatedWaitMins}m</span>
                              </div>
                              <div className="text-sm font-bold text-slate-900 dark:text-white">{rec.item.name}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{rec.reason}</div>
                            </div>
                            <div className="mt-3 flex items-center justify-between">
                              <div>
                                <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">₹{rec.item.price}</span>
                                {typeof rec.item.basePrice === 'number' && rec.item.basePrice > 0 && rec.item.basePrice !== rec.item.price && (
                                  <span className="ml-1.5 font-mono text-xs line-through text-slate-400">
                                    ₹{rec.item.basePrice}
                                  </span>
                                )}
                              </div>
                              <button
                                onClick={() => openCustomize(rec.item)}
                                className="px-2.5 py-1 rounded-md bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
                              >
                                + Add
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              ) : (
                /* STEP 2: SELECTED SHOP FOOD MENU */
                <div className="space-y-5">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setSelectedShopId(null)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#DCFCE7] dark:bg-emerald-950 text-[#15803D] dark:text-emerald-300 hover:bg-emerald-200/70 text-xs font-bold"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>All Shops</span>
                      </button>
                      {activeShop?.logoUrl && (
                        <img
                          src={activeShop.logoUrl}
                          alt={`${activeShop.name} logo`}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white"
                        />
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{activeShop?.name}</h2>
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] font-semibold">
                            {activeShop?.counterCode}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {activeShop?.cuisine} · ★ {activeShop?.rating}
                        </div>
                      </div>
                    </div>

                    {(() => {
                      const c = congestion.find(x => x.vendorId === selectedShopId);
                      if (!c) return null;
                      return (
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs font-semibold text-[#0D9488]">Wait ~{c.estimatedWaitMins}m</span>
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded border ${rushBadgeClass(c.rushLevel)}`}>
                            {c.rushLevel} Rush ({c.utilizationPct}%)
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Leaf Green & Warm Gold Food Category Filters */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {categories.map((cat, idx) => {
                        const active = selectedCategory === cat;
                        const warmStyle = idx % 2 === 1;
                        return (
                          <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border ${
                              active
                                ? warmStyle
                                  ? 'bg-[#D97706] text-white border-[#D97706]'
                                  : 'bg-[#15803D] text-white border-[#15803D]'
                                : warmStyle
                                ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A] hover:bg-amber-200/70'
                                : 'bg-[#DCFCE7] text-[#14532D] border-[#BBF7D0] hover:bg-emerald-200/70'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] bg-[#DCFCE7] border border-[#BBF7D0] px-3 py-1.5 rounded-lg">
                        <input
                          type="checkbox"
                          checked={vegOnly}
                          onChange={e => setVegOnly(e.target.checked)}
                          className="accent-[#15803D]"
                        />
                        <span>Veg Only</span>
                      </label>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          placeholder="Search menu..."
                          className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-[#14532D] w-44"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Shop Menu Grid */}
                  {filteredItems.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">No dishes available</div>
                      <button
                        type="button"
                        onClick={() => setSelectedShopId(null)}
                        className="mt-3 px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                      >
                        Browse Other Shops
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredItems.map(item => {
                        const soldOut = !item.available || item.stock <= 0;
                        return (
                          <div key={item.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between">
                            <div>
                              <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute top-2.5 left-2.5 text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                                  {item.category}
                                </span>
                              </div>
                              <div className="p-4">
                                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                                  <span className={item.isVeg ? 'text-[#15803D] font-semibold' : 'text-[#D97706] font-semibold'}>
                                    {item.isVeg ? 'Veg' : 'Non-Veg'}
                                  </span>
                                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 dark:text-slate-200">
                                    <Star className="w-3 h-3 text-[#D97706] fill-[#D97706]" />
                                    {item.rating}
                                  </span>
                                </div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white">{item.name}</h3>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">{item.description}</p>
                                <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                                  <span>Prep ~{item.basePrepMinutes}m</span>
                                  <span>·</span>
                                  <span>{item.stock} left</span>
                                </div>
                              </div>
                            </div>

                            <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                              <div>
                                <span className="font-mono text-base font-bold text-slate-900 dark:text-white">₹{item.price}</span>
                                {typeof item.basePrice === 'number' && item.basePrice > 0 && item.basePrice !== item.price && (
                                  <span className="ml-1.5 font-mono text-xs line-through text-slate-400">
                                    ₹{item.basePrice}
                                  </span>
                                )}
                              </div>
                              <button
                                disabled={soldOut || activeShop?.status === 'paused'}
                                onClick={() => openCustomize(item)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-40 transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{soldOut ? 'Sold Out' : 'Add'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : tab === 'tracking' ? (
            <div className="max-w-5xl mx-auto space-y-5">
              {activeOrders.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
                  <div className="text-sm font-bold text-slate-900 dark:text-white mb-3">No active orders</div>
                  <button
                    onClick={() => setTab('menu')}
                    className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold"
                  >
                    Browse Shops
                  </button>
                </div>
              ) : (
                activeOrders.map(ord => {
                  const steps = ['scheduled', 'queued', 'preparing', 'ready'];
                  const stepIdx = Math.max(0, steps.indexOf(ord.status));
                  const countdown = formatCountdown(ord.predictedPickupEtaIso, nowMs);

                  return (
                    <div key={ord.id} className="bg-white dark:bg-slate-900 border border-[#99F6E4] dark:border-teal-900 rounded-2xl p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-lg font-bold text-slate-900 dark:text-white">{ord.tokenCode}</span>
                            <span
                              className={`text-xs font-semibold px-2.5 py-0.5 rounded uppercase border ${
                                ord.status === 'ready'
                                  ? 'bg-[#0D9488] text-white border-[#0D9488]'
                                  : 'bg-[#CCFBF1] text-[#0D9488] border-[#99F6E4]'
                              }`}
                            >
                              {ord.status}
                            </span>
                            {ord.groupCode && (
                              <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold px-2 py-0.5 rounded bg-[#DCFCE7] text-[#14532D] border border-[#BBF7D0]">
                                <Users className="w-3 h-3" /> {ord.groupCode}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {ord.vendorName} · {ord.slotLabel} · {ord.paymentMethod}
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="text-[11px] font-medium text-[#15803D] dark:text-emerald-400">AI Pickup ETA</div>
                            <div className="font-mono text-xl font-bold text-[#0D9488]">
                              {ord.status === 'ready' ? 'READY NOW' : countdown}
                            </div>
                          </div>
                          <button
                            onClick={() => setQrOrder(ord)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold"
                          >
                            <QrCode className="w-4 h-4" />
                            <span>QR Token</span>
                          </button>
                        </div>
                      </div>

                      {ord.delayMinutes > 0 && (
                        <div className="mt-4 px-3.5 py-2 rounded-lg bg-[#FEF3C7] border border-[#FDE68A] flex items-center gap-2 text-xs text-[#92400E] font-medium">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>+{ord.delayMinutes}m kitchen buffer applied</span>
                        </div>
                      )}

                      {/* Mint Teal Live Progress Tracker */}
                      <div className="grid grid-cols-4 gap-2 my-5">
                        {[
                          { key: 'scheduled', label: 'Scheduled' },
                          { key: 'queued', label: 'In Queue' },
                          { key: 'preparing', label: 'Cooking' },
                          { key: 'ready', label: 'Ready' },
                        ].map((s, idx) => {
                          const reached = idx <= stepIdx;
                          return (
                            <div key={s.key} className="space-y-1.5">
                              <div className={`h-2 rounded-full ${reached ? 'bg-[#0D9488]' : 'bg-slate-200 dark:bg-slate-800'}`} />
                              <div className={`text-[11px] font-semibold ${reached ? 'text-[#0D9488]' : 'text-slate-400'}`}>
                                {s.label}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-xs text-slate-700 dark:text-slate-300">
                          {ord.items.map(i => `${i.qty}× ${i.name}`).join(' · ')}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-bold">₹{ord.total}</span>
                          {(ord.status === 'scheduled' || ord.status === 'queued') && (
                            <button
                              onClick={() => handleCancelOrder(ord.id)}
                              className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                            >
                              Cancel &amp; Refund
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : tab === 'rush' ? (
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Live Rush Heatmap</h2>
                {vendors.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">
                    No vendor shops registered yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                          <th className="py-2.5 pr-4 font-semibold">Shop</th>
                          {pickupSlots.map(s => (
                            <th key={s.id} className="py-2.5 px-2 font-mono font-medium whitespace-nowrap">
                              {s.label.split('–')[0].trim()}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {vendors.map(v => (
                          <tr key={v.id} className="border-b border-slate-100 dark:border-slate-800">
                            <td className="py-3 pr-4 font-semibold whitespace-nowrap">{v.name}</td>
                            {pickupSlots.map(s => {
                              const cell = heatmap.find(h => h.vendorId === v.id && h.slotId === s.id);
                              const pct = cell ? cell.predictedLoadPct : 0;
                              const level = cell ? cell.rushLevel : 'Low';
                              return (
                                <td key={s.id} className="py-2 px-1.5">
                                  <div className={`px-2 py-2 rounded-md border text-center font-mono font-semibold ${rushBadgeClass(level)}`}>
                                    {pct}%
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-[#DCFCE7]/55 dark:bg-emerald-950/25 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-6">
                <h2 className="text-base font-bold text-[#14532D] dark:text-emerald-300 mb-3">AI Demand Forecast</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {demandForecast.map(df => (
                    <div key={df.slotId} className="p-3.5 rounded-xl border border-[#BBF7D0] dark:border-emerald-900 bg-white dark:bg-slate-900">
                      <div className="text-[11px] font-medium text-slate-500">{df.breakLabel}</div>
                      <div className="font-mono text-xs font-bold mt-0.5">{df.slotLabel}</div>
                      <div className="mt-2.5 flex items-center justify-between text-xs">
                        <span className="font-mono text-[#15803D] dark:text-emerald-400 font-semibold">{df.predictedOrders} orders</span>
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${rushBadgeClass(df.rushLevel)}`}>
                          {df.rushLevel}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : tab === 'history' ? (
            <div className="max-w-5xl mx-auto space-y-5">
              {/* Order History Summary & Filter Bar */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'all', label: 'All Orders', count: orders.length },
                    { id: 'pending', label: 'Pending / Active', count: activeOrders.length },
                    { id: 'done', label: 'Done', count: doneOrders.length },
                    { id: 'cancelled', label: 'Cancelled', count: cancelledOrders.length },
                  ].map(f => {
                    const active = historyFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setHistoryFilter(f.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[#14532D] text-white border-[#14532D]'
                            : 'bg-[#FBF8F1] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#14532D]'
                        }`}
                      >
                        <span>{f.label}</span>
                        <span
                          className={`font-mono px-1.5 py-0.5 rounded text-[10px] ${
                            active ? 'bg-white/20 text-white' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {f.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={e => setHistorySearch(e.target.value)}
                    placeholder="Search token, shop, dish..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg focus:outline-none focus:border-[#14532D] w-56"
                  />
                </div>
              </div>

              {filteredHistoryOrders.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
                  No orders in this list
                </div>
              ) : (
                filteredHistoryOrders.map(ord => {
                  const isActive =
                    ord.status === 'scheduled' ||
                    ord.status === 'queued' ||
                    ord.status === 'preparing' ||
                    ord.status === 'ready';
                  const isCancelled = ord.status === 'cancelled' || ord.status === 'no_show';
                  const statusBadge = isCancelled
                    ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900'
                    : ord.status === 'collected'
                    ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                    : ord.status === 'ready'
                    ? 'bg-[#0D9488] text-white border-[#0D9488]'
                    : 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]';

                  return (
                    <div
                      key={ord.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold">{ord.tokenCode}</span>
                          <span className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded border ${statusBadge}`}>
                            {ord.status === 'collected' ? 'done' : ord.status.replace('_', ' ')}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                              ord.paymentStatus === 'refunded'
                                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {ord.paymentMethod} · {ord.paymentStatus}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {ord.vendorName} · {ord.items.map(i => `${i.qty}× ${i.name}`).join(', ')}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {new Date(ord.createdAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · {ord.slotLabel} · ₹{ord.total}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isActive && (
                          <button
                            type="button"
                            onClick={() => setQrOrder(ord)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>QR</span>
                          </button>
                        )}
                        {ord.status === 'collected' && !ord.reviewed && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewOrder(ord);
                              setReviewRating(5);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] text-xs font-semibold"
                          >
                            Rate
                          </button>
                        )}
                        {ord.reviewed && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] px-2">
                            <Star className="w-3.5 h-3.5 fill-[#D97706]" /> Rated
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleQuickReorder(ord)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Reorder</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : tab === 'analytics' ? (
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Top Customer KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500">Orders Placed</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {myAnalytics.totalOrders}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    {myAnalytics.completedOrdersCount} done · {myAnalytics.activeOrdersCount} active · {myAnalytics.cancelledOrdersCount} cancelled
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500">Total Spend</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#15803D] dark:text-emerald-400 mt-1">
                    ₹{myAnalytics.totalRevenueOrSpend}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    Avg order ₹{myAnalytics.avgOrderValue}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <div className="text-xs font-medium text-[#15803D] dark:text-emerald-400 flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5" />
                    <span>Favorite Food</span>
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-white mt-1 truncate">
                    {myAnalytics.favoriteOrTopDish ? myAnalytics.favoriteOrTopDish.name : 'No orders yet'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    {myAnalytics.favoriteOrTopDish
                      ? `${myAnalytics.favoriteOrTopDish.totalQty} units · ₹${myAnalytics.favoriteOrTopDish.totalAmount} · ${myAnalytics.favoriteOrTopDish.mealBucket}`
                      : 'Order a dish to unlock favorite insights'}
                  </div>
                </div>

                <div className="bg-[#FEF3C7]/70 dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800 rounded-2xl p-5">
                  <div className="text-xs font-semibold text-[#B45309] dark:text-amber-300 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>My Highest Order</span>
                  </div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#92400E] dark:text-amber-200 mt-1">
                    {myAnalytics.highestOrder ? `₹${myAnalytics.highestOrder.total}` : '₹0'}
                  </div>
                  <div className="text-[11px] text-[#92400E]/90 dark:text-amber-300/90 mt-1 truncate">
                    {myAnalytics.highestOrder
                      ? `${myAnalytics.highestOrder.tokenCode} · ${myAnalytics.highestOrder.itemsSummary}`
                      : 'No highest order recorded yet'}
                  </div>
                </div>
              </div>

              {myAnalytics.totalOrders === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    Personal Order Analytics Ready
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                    Place your first campus order to view your favorite food, highest order comparison, and Breakfast, Lunch, Dinner, and Beverages charts.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('menu')}
                    className="mt-4 px-4 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
                  >
                    Browse Vendor Shops
                  </button>
                </div>
              ) : (
                <>
                  {/* Highest Order by Mealtime Cards: Breakfast, Lunch, Dinner, Beverages */}
                  <section>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Highest Order by Meal Category
                      </h2>
                      <span className="text-xs text-slate-500">
                        Breakfast · Lunch · Dinner · Beverages
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {myAnalytics.mealBreakdown.map(mb => (
                        <div
                          key={mb.bucket}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#14532D] dark:text-emerald-400">
                                {mb.bucket}
                              </span>
                              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                                {mb.ordersCount} orders · ₹{mb.totalAmount}
                              </span>
                            </div>

                            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                              <div className="text-[11px] text-slate-500">Highest Order</div>
                              {mb.highestOrder ? (
                                <>
                                  <div className="font-mono tabular-nums text-lg font-bold text-[#D97706] mt-0.5">
                                    ₹{mb.highestOrder.total}{' '}
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                      ({mb.highestOrder.tokenCode})
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                                    {mb.highestOrder.itemsSummary}
                                  </div>
                                </>
                              ) : (
                                <div className="text-xs text-slate-400 mt-1">No {mb.bucket.toLowerCase()} orders yet</div>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">Top Dish</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                              {mb.highestItem ? `${mb.highestItem.name} (${mb.highestItem.totalQty}×)` : '—'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Charts Row 1: Order Spend Trend (Highest Depicted in Gold) & Foods Ordered */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          My Orders &amp; Highest Order Value (₹)
                        </h3>
                        {myAnalytics.highestOrder && (
                          <span className="text-xs font-mono font-semibold text-[#B45309] dark:text-amber-300">
                            Highest: {myAnalytics.highestOrder.tokenCode} · ₹{myAnalytics.highestOrder.total}
                          </span>
                        )}
                      </div>
                      <div className="h-64">
                        <Bar
                          data={{
                            labels: myAnalytics.orderTrend.map(o =>
                              o.isHighest ? `${o.tokenCode} (Highest)` : o.tokenCode
                            ),
                            datasets: [
                              {
                                label: 'Order Total (₹)',
                                data: myAnalytics.orderTrend.map(o => o.total),
                                backgroundColor: myAnalytics.orderTrend.map(o =>
                                  o.isHighest ? '#D97706' : '#15803D'
                                ),
                                borderRadius: 6,
                              },
                            ],
                          }}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: false } },
                          }}
                        />
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Foods I Ordered &amp; Favorite Dish (Qty)
                        </h3>
                        {myAnalytics.favoriteOrTopDish && (
                          <span className="text-xs font-semibold text-[#15803D] dark:text-emerald-400">
                            Fav: {myAnalytics.favoriteOrTopDish.name} ({myAnalytics.favoriteOrTopDish.totalQty}×)
                          </span>
                        )}
                      </div>
                      <div className="h-64">
                        <Bar
                          data={{
                            labels: myAnalytics.dishBreakdown.slice(0, 8).map(d => d.name),
                            datasets: [
                              {
                                label: 'Quantity Ordered',
                                data: myAnalytics.dishBreakdown.slice(0, 8).map(d => d.totalQty),
                                backgroundColor: myAnalytics.dishBreakdown
                                  .slice(0, 8)
                                  .map((_, i) => (i === 0 ? '#14532D' : '#0D9488')),
                                borderRadius: 6,
                              },
                            ],
                          }}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: false } },
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Charts Row 2: Breakfast / Lunch / Dinner / Beverages Analytics */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                        Breakfast, Lunch, Dinner &amp; Beverages · Highest Order vs Total Spend (₹)
                      </h3>
                      <div className="h-64">
                        <Bar
                          data={{
                            labels: myAnalytics.mealBreakdown.map(m => m.bucket),
                            datasets: [
                              {
                                label: 'Highest Single Order (₹)',
                                data: myAnalytics.mealBreakdown.map(m => m.highestOrder?.total ?? 0),
                                backgroundColor: '#D97706',
                                borderRadius: 6,
                              },
                              {
                                label: 'Total Spend (₹)',
                                data: myAnalytics.mealBreakdown.map(m => m.totalAmount),
                                backgroundColor: '#0D9488',
                                borderRadius: 6,
                              },
                            ],
                          }}
                          options={{ responsive: true, maintainAspectRatio: false }}
                        />
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                        Spend Share Across Meal Categories (₹)
                      </h3>
                      <div className="h-64">
                        <Doughnut
                          data={{
                            labels: myAnalytics.mealBreakdown.map(m => m.bucket),
                            datasets: [
                              {
                                data: myAnalytics.mealBreakdown.map(m => m.totalAmount),
                                backgroundColor: ['#D97706', '#15803D', '#14532D', '#0D9488'],
                                borderWidth: 1,
                              },
                            ],
                          }}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { position: 'bottom' } },
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Customer Order & Dish Ledger Highlighting Highest Order */}
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        My Orders &amp; Items Breakdown ({myAnalytics.orderTrend.length})
                      </h3>
                      <span className="text-xs font-mono text-[#D97706] font-semibold">
                        Highest order highlighted
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                            <th className="py-2 pr-4">Token</th>
                            <th className="py-2 pr-4">Shop</th>
                            <th className="py-2 pr-4">Meal</th>
                            <th className="py-2 pr-4">Foods Ordered</th>
                            <th className="py-2 pr-4">Status</th>
                            <th className="py-2 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...myAnalytics.orderTrend].reverse().map(ord => (
                            <tr
                              key={ord.orderId}
                              className={`border-b border-slate-100 dark:border-slate-800 ${
                                ord.isHighest ? 'bg-[#FEF3C7]/45 dark:bg-amber-950/25' : ''
                              }`}
                            >
                              <td className="py-2.5 pr-4 font-mono font-bold whitespace-nowrap">
                                {ord.tokenCode}
                                {ord.isHighest && (
                                  <span className="ml-2 text-[10px] font-sans font-bold text-[#B45309] dark:text-amber-300">
                                    Highest Order
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pr-4 whitespace-nowrap">{ord.vendorName}</td>
                              <td className="py-2.5 pr-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                {ord.mealBucket}
                              </td>
                              <td className="py-2.5 pr-4">{ord.itemsSummary}</td>
                              <td className="py-2.5 pr-4 uppercase font-semibold text-[#0D9488]">
                                {ord.status === 'collected' ? 'done' : ord.status}
                              </td>
                              <td className="py-2.5 text-right font-mono tabular-nums font-bold">
                                ₹{ord.total}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
              <h2 className="text-base font-bold mb-4">
                {isFaculty ? 'Faculty Profile & Break Windows' : 'Student Profile & Break Windows'}
              </h2>
              <form onSubmit={saveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Full Name</label>
                    <input
                      type="text"
                      value={profName}
                      onChange={e => setProfName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {isFaculty ? 'Faculty ID' : 'Roll Number'}
                    </label>
                    <input
                      type="text"
                      value={profRoll}
                      onChange={e => setProfRoll(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Department</label>
                    <input
                      type="text"
                      value={profDept}
                      onChange={e => setProfDept(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">UPI ID</label>
                    <input
                      type="text"
                      value={profUpi}
                      onChange={e => setProfUpi(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Dietary Preference</label>
                  <select
                    value={profDiet}
                    onChange={e => setProfDiet(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  >
                    <option value="all">All Dishes</option>
                    <option value="veg">Veg Only</option>
                    <option value="high-protein">High Protein</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-2">Break Windows</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {breakWindows.map(bw => {
                      const checked = profBreaks.includes(bw.id);
                      return (
                        <label key={bw.id} className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={e =>
                              setProfBreaks(prev =>
                                e.target.checked ? [...prev, bw.id] : prev.filter(id => id !== bw.id)
                              )
                            }
                            className="accent-[#14532D]"
                          />
                          <div>
                            <div className="font-semibold">{bw.label}</div>
                            <div className="font-mono text-[11px] text-slate-500">{bw.startTime} – {bw.endTime}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
                  >
                    Save Profile
                  </button>
                  {profSaved && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                      <CheckCircle2 className="w-4 h-4" /> Saved
                    </span>
                  )}
                </div>
              </form>
            </div>
          )}
        </main>
        <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>QuickCrave · {isFaculty ? 'Faculty Dining Portal' : 'Student Dining Portal'}</span>
          <span>Live Queue &amp; QR Pickup</span>
        </footer>
      </div>

      {/* Customize Modal */}
      {customizingItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-bold">{customizingItem.name}</h3>
                <p className="text-xs text-slate-500">Options</p>
              </div>
              <button onClick={() => setCustomizingItem(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {(customizingItem.customizations || []).map(group => (
                <div key={group.name}>
                  <div className="text-xs font-semibold mb-2">{group.name}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {group.options.map(opt => {
                      const active = selectedCustoms[group.name] === opt.label;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setSelectedCustoms(prev => ({ ...prev, [group.name]: opt.label }))}
                          className={`px-3 py-2 rounded-lg border text-xs font-medium text-left flex items-center justify-between ${
                            active
                              ? 'border-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {opt.priceDelta > 0 && <span className="font-mono">+₹{opt.priceDelta}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={confirmCustomize}
              className="mt-6 w-full py-2.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold"
            >
              Add to Cart
            </button>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex justify-end">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md h-full flex flex-col justify-between border-l border-slate-200 dark:border-slate-800">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Pre-Order Cart</h3>
                <p className="text-xs text-slate-500">Select pickup slot &amp; payment</p>
              </div>
              <button onClick={() => setCartOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCheckout} className="flex-1 overflow-y-auto p-5 space-y-5">
              {orderError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {orderError}
                </div>
              )}

              {cart.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500">Cart is empty</div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map(c => (
                      <div key={c.key} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{c.item.name}</div>
                          {c.customizations.length > 0 && (
                            <div className="text-[11px] text-slate-500">{c.customizations.join(', ')}</div>
                          )}
                          <div className="font-mono text-xs text-slate-600 dark:text-slate-400 mt-0.5">₹{c.unitPrice}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setCart(prev =>
                                prev
                                  .map(x => (x.key === c.key ? { ...x, qty: x.qty - 1 } : x))
                                  .filter(x => x.qty > 0)
                              )
                            }
                            className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 text-xs font-bold"
                          >
                            -
                          </button>
                          <span className="font-mono text-xs font-bold w-4 text-center">{c.qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCart(prev => prev.map(x => (x.key === c.key ? { ...x, qty: x.qty + 1 } : x)))
                            }
                            className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 text-xs font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-2">Pickup Slot</label>
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {pickupSlots.map(slot => {
                        const df = demandForecast.find(d => d.slotId === slot.id);
                        const active = selectedSlotId === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => setSelectedSlotId(slot.id)}
                            className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between text-xs ${
                              active
                                ? 'border-[#0D9488] bg-[#CCFBF1]/60 dark:bg-teal-950/60'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div>
                              <div className="font-mono font-semibold">{slot.label}</div>
                              <div className="text-[11px] text-slate-500">{df?.breakLabel}</div>
                            </div>
                            {df && (
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${rushBadgeClass(df.rushLevel)}`}>
                                {df.rushLevel}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-2">Group Order</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'none', label: 'Solo' },
                        { id: 'create', label: 'New Group' },
                        { id: 'join', label: 'Join Code' },
                      ].map(g => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGroupMode(g.id)}
                          className={`py-1.5 rounded-md border text-xs font-semibold ${
                            groupMode === g.id
                              ? 'border-[#14532D] bg-[#14532D] text-white'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                    {groupMode === 'join' && (
                      <input
                        type="text"
                        required
                        value={joinGroupCode}
                        onChange={e => setJoinGroupCode(e.target.value)}
                        placeholder="GRP-XXXX"
                        className="mt-2 w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg uppercase"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-2">Payment</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['UPI', 'Razorpay Card', 'Campus Wallet'].map(pm => (
                        <button
                          key={pm}
                          type="button"
                          onClick={() => setPaymentMethod(pm)}
                          className={`py-2 px-2 rounded-md border text-[11px] font-semibold ${
                            paymentMethod === pm
                              ? 'border-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {pm}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {cart.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>Total</span>
                    <span className="font-mono text-base">₹{cartTotal}</span>
                  </div>
                  <button
                    type="submit"
                    disabled={placingOrder}
                    className="w-full py-2.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {placingOrder ? 'Processing...' : `Pay ₹${cartTotal} & Get QR`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="w-full py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    Clear Cart
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* QR Token Modal */}
      {qrOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#99F6E4] dark:border-teal-900 max-w-sm w-full p-6 text-center">
            <div className="flex justify-end">
              <button onClick={() => setQrOrder(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="font-mono text-xs font-semibold text-[#0D9488] uppercase">Pickup Token</div>
            <h3 className="text-2xl font-bold font-mono mt-1">{qrOrder.tokenCode}</h3>
            <p className="text-xs text-slate-500 mt-1">
              <MapPin className="w-3 h-3 inline mr-1" />
              {qrOrder.vendorName} · {qrOrder.slotLabel}
            </p>
            <div className="my-5 flex justify-center">
              <img src={qrOrder.qrDataUrl} alt={`QR Code ${qrOrder.tokenCode}`} className="w-44 h-44 border border-slate-200 rounded-xl p-2 bg-white" />
            </div>
            <div className="text-xs font-mono bg-[#CCFBF1] py-1.5 px-3 rounded-md text-[#0D9488] font-semibold inline-block">
              {qrOrder.qrToken}
            </div>
            {qrOrder.groupCode && (
              <div className="mt-3 text-xs text-[#14532D] bg-[#DCFCE7] border border-[#BBF7D0] rounded-lg py-2 px-3">
                Group Code: <span className="font-mono font-bold">{qrOrder.groupCode}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <form onSubmit={submitReview} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Rate {reviewOrder.tokenCode}</h3>
              <button type="button" onClick={() => setReviewOrder(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" onClick={() => setReviewRating(n)} className="p-1">
                  <Star className={`w-6 h-6 ${n <= reviewRating ? 'text-[#D97706] fill-[#D97706]' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={reviewComment}
              onChange={e => setReviewComment(e.target.value)}
              placeholder="Feedback..."
              className="w-full p-3 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
            />
            <button type="submit" className="w-full py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold">
              Submit
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
