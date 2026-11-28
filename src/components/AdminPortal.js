import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  CalendarClock,
  Coins,
  Download,
  ImagePlus,
  LineChart,
  LogOut,
  Moon,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Store,
  Sun,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { apiFetch, getStoredToken } from '../lib/api';
import { computeOrderAnalytics } from '../lib/analytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Tooltip, Legend);

const ECONOMY_PRESETS = [
  { label: 'Student Relief (-10%)', pct: -10, regime: 'Student Relief Discount' },
  { label: 'Subsidized (-5%)', pct: -5, regime: 'Subsidized Campus Day' },
  { label: 'Normal Day (0%)', pct: 0, regime: 'Normal Economy' },
  { label: 'Supply Inflation (+8%)', pct: 8, regime: 'Supply Cost Inflation' },
  { label: 'Peak Cost (+15%)', pct: 15, regime: 'Peak Commodity Surge' },
];

function rushBadge(level) {
  if (level === 'High') return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900';
  if (level === 'Moderate') return 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900';
  return 'bg-[#CCFBF1] text-[#0D9488] border-[#99F6E4] dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900';
}

function compressLogoToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 360;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export const AdminPortal = ({
  user,
  onLogout,
  socketTick,
  dark,
  onToggleDark,
  soundOn,
  onToggleSound,
}) => {
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [registeredStudentsCount, setRegisteredStudentsCount] = useState(0);
  const [registeredFacultyCount, setRegisteredFacultyCount] = useState(0);
  const [registeredVendorsCount, setRegisteredVendorsCount] = useState(0);
  const [canteens, setCanteens] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [breakWindows, setBreakWindows] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [demandForecast, setDemandForecast] = useState([]);
  const [congestion, setCongestion] = useState([]);
  const [heatmap, setHeatmap] = useState([]);
  const [wastageForecast, setWastageForecast] = useState([]);
  const [accuracy, setAccuracy] = useState(null);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalNetProfit, setTotalNetProfit] = useState(0);
  const [vendorComparison, setVendorComparison] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);

  // Daily Economy state
  const [economy, setEconomy] = useState(null);
  const [econPct, setEconPct] = useState('0');
  const [econRegime, setEconRegime] = useState('Normal Economy');
  const [econDate, setEconDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [econNote, setEconNote] = useState('');
  const [econSaving, setEconSaving] = useState(false);
  const [econFeedback, setEconFeedback] = useState(null);

  // Scoped shop analytics & user role editor state
  const [selectedAnalyticsVendorId, setSelectedAnalyticsVendorId] = useState('all');
  const [updatingUserId, setUpdatingUserId] = useState(null);

  // Forms
  const [canteenName, setCanteenName] = useState('');
  const [canteenBuilding, setCanteenBuilding] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [vendorCuisine, setVendorCuisine] = useState('');
  const [vendorCanteenId, setVendorCanteenId] = useState('cnt-1');
  const [vendorCounterCode, setVendorCounterCode] = useState('C-01');
  const [vendorCapacity, setVendorCapacity] = useState('12');
  const [vendorOwnerName, setVendorOwnerName] = useState('');
  const [vendorOwnerEmail, setVendorOwnerEmail] = useState('');
  const [vendorOwnerPassword, setVendorOwnerPassword] = useState('');
  const [vendorLogoUrl, setVendorLogoUrl] = useState('');
  const [vendorFormError, setVendorFormError] = useState(null);
  const [vendorFormSuccess, setVendorFormSuccess] = useState(null);
  const [confirmDeleteVendorId, setConfirmDeleteVendorId] = useState(null);
  const [brkLabel, setBrkLabel] = useState('');
  const [brkStart, setBrkStart] = useState('14:00');
  const [brkEnd, setBrkEnd] = useState('14:20');
  const [brkStudents, setBrkStudents] = useState('300');
  const [orderSearch, setOrderSearch] = useState('');
  const [confirmClearAllOrders, setConfirmClearAllOrders] = useState(false);
  const [orderCleanupMsg, setOrderCleanupMsg] = useState(null);

  async function loadAdmin() {
    try {
      const [dash, ntf] = await Promise.all([
        apiFetch('/api/admin/dashboard'),
        apiFetch('/api/notifications'),
      ]);
      setUsers(dash.users);
      setRegisteredStudentsCount(dash.registeredStudentsCount);
      setRegisteredFacultyCount(dash.registeredFacultyCount ?? 0);
      setRegisteredVendorsCount(dash.registeredVendorsCount);
      setCanteens(dash.canteens);
      setVendors(dash.vendors);
      setBreakWindows(dash.breakWindows);
      setMenuItems(dash.menuItems || []);
      setOrders(dash.orders);
      setDemandForecast(dash.demandForecast);
      setCongestion(dash.congestion);
      setHeatmap(dash.heatmap);
      setWastageForecast(dash.wastageForecast);
      setAccuracy(dash.accuracy);
      setTotalRevenue(dash.totalRevenue);
      setTotalNetProfit(dash.totalNetProfit);
      setVendorComparison(dash.vendorComparison);
      if (dash.economy) {
        setEconomy(dash.economy);
        setEconPct(String(dash.economy.adjustmentPct ?? 0));
        setEconRegime(dash.economy.regimeLabel || 'Normal Economy');
        setEconDate(dash.economy.dateLabel || new Date().toISOString().slice(0, 10));
        setEconNote(dash.economy.note || '');
      }
      setNotifications(ntf.notifications);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmin();
  }, [socketTick]);

  async function markNotifsRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }

  async function exportReport(format) {
    const token = getStoredToken();
    const res = await fetch(`/api/admin/export?format=${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'csv' ? 'quickcrave-orders.csv' : 'quickcrave-report.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submitEconomyUpdate(e) {
    if (e) e.preventDefault();
    const numericPct = Number(econPct);
    if (!Number.isFinite(numericPct)) {
      setEconFeedback({ ok: false, text: 'Enter a valid numeric adjustment percentage.' });
      return;
    }
    setEconSaving(true);
    setEconFeedback(null);
    try {
      const res = await apiFetch('/api/admin/economy', {
        method: 'POST',
        body: JSON.stringify({
          adjustmentPct: numericPct,
          regimeLabel: econRegime,
          dateLabel: econDate,
          note: econNote,
        }),
      });
      setEconomy(res.economy);
      setEconFeedback({
        ok: true,
        text: `Updated ${res.itemsUpdatedCount} food item${res.itemsUpdatedCount === 1 ? '' : 's'} across ${res.shopsUpdatedCount} shop${res.shopsUpdatedCount === 1 ? '' : 's'} to ${res.economy.adjustmentPct >= 0 ? `+${res.economy.adjustmentPct}%` : `${res.economy.adjustmentPct}%`} (${res.economy.regimeLabel}).`,
      });
      await loadAdmin();
    } catch (err) {
      setEconFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to apply daily economy pricing.',
      });
    } finally {
      setEconSaving(false);
    }
  }

  async function resetEconomyBaseline() {
    setEconSaving(true);
    setEconFeedback(null);
    try {
      const res = await apiFetch('/api/admin/economy/reset', { method: 'POST' });
      setEconomy(res.economy);
      setEconPct('0');
      setEconRegime('Normal Economy');
      setEconNote(res.economy.note || '');
      setEconFeedback({
        ok: true,
        text: `Reset ${res.itemsUpdatedCount} food item${res.itemsUpdatedCount === 1 ? '' : 's'} across ${res.shopsUpdatedCount} shop${res.shopsUpdatedCount === 1 ? '' : 's'} back to original base prices.`,
      });
      await loadAdmin();
    } catch (err) {
      setEconFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to reset base pricing.',
      });
    } finally {
      setEconSaving(false);
    }
  }

  async function addCanteen(e) {
    e.preventDefault();
    if (!canteenName.trim()) return;
    await apiFetch('/api/admin/canteens', {
      method: 'POST',
      body: JSON.stringify({ name: canteenName, building: canteenBuilding }),
    });
    setCanteenName('');
    setCanteenBuilding('');
    await loadAdmin();
  }

  async function handleVendorLogoFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressLogoToDataUrl(file);
      setVendorLogoUrl(dataUrl);
      setVendorFormError(null);
    } catch (err) {
      setVendorFormError(err instanceof Error ? err.message : 'Unable to process logo image');
    }
  }

  async function addVendor(e) {
    e.preventDefault();
    setVendorFormError(null);
    setVendorFormSuccess(null);
    if (!vendorName.trim()) return;
    try {
      const res = await apiFetch('/api/admin/vendors', {
        method: 'POST',
        body: JSON.stringify({
          name: vendorName,
          cuisine: vendorCuisine,
          canteenId: vendorCanteenId,
          counterCode: vendorCounterCode,
          capacityPerSlot: Number(vendorCapacity || 12),
          ownerName: vendorOwnerName.trim() || undefined,
          ownerEmail: vendorOwnerEmail.trim() || undefined,
          ownerPassword: vendorOwnerPassword || undefined,
          logoUrl: vendorLogoUrl.trim() || undefined,
        }),
      });
      setVendorFormSuccess(
        res.owner
          ? `Registered shop "${res.vendor.name}" and login (${res.owner.email}).`
          : `Registered shop "${res.vendor.name}".`
      );
      setVendorName('');
      setVendorCuisine('');
      setVendorCounterCode('C-02');
      setVendorCapacity('12');
      setVendorOwnerName('');
      setVendorOwnerEmail('');
      setVendorOwnerPassword('');
      setVendorLogoUrl('');
      await loadAdmin();
    } catch (err) {
      setVendorFormError(err instanceof Error ? err.message : 'Unable to register vendor shop');
    }
  }

  async function deleteVendor(vendorId) {
    setVendorFormError(null);
    try {
      await apiFetch(`/api/admin/vendors/${vendorId}`, { method: 'DELETE' });
      setConfirmDeleteVendorId(null);
      if (selectedAnalyticsVendorId === vendorId) {
        setSelectedAnalyticsVendorId('all');
      }
      await loadAdmin();
    } catch (err) {
      setVendorFormError(err instanceof Error ? err.message : 'Unable to remove vendor shop');
    }
  }

  async function cleanLiveOrders(scope) {
    setOrderCleanupMsg(null);
    const res = await apiFetch(
      scope === 'all' ? '/api/admin/orders/live?scope=all' : '/api/admin/orders/live',
      { method: 'DELETE' }
    );
    setConfirmClearAllOrders(false);
    setOrderCleanupMsg(
      res.clearedCount > 0
        ? `Cleaned up ${res.clearedCount} ${scope === 'all' ? '' : 'live '}order${res.clearedCount === 1 ? '' : 's'}.`
        : 'No matching orders to clean.'
    );
    await loadAdmin();
  }

  async function addBreak(e) {
    e.preventDefault();
    if (!brkLabel.trim()) return;
    await apiFetch('/api/admin/breaks', {
      method: 'POST',
      body: JSON.stringify({
        label: brkLabel,
        startTime: brkStart,
        endTime: brkEnd,
        expectedStudents: Number(brkStudents),
      }),
    });
    setBrkLabel('');
    await loadAdmin();
  }

  async function toggleUserActive(u) {
    await apiFetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !u.active }),
    });
    await loadAdmin();
  }

  async function updateUserRole(u, nextRole, nextVendorId) {
    setUpdatingUserId(u.id);
    try {
      await apiFetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          role: nextRole,
          ...(nextRole === 'vendor' ? { vendorId: nextVendorId || u.vendorId || vendors[0]?.id } : {}),
        }),
      });
      await loadAdmin();
    } finally {
      setUpdatingUserId(null);
    }
  }

  const scopedOrders = useMemo(
    () =>
      selectedAnalyticsVendorId === 'all'
        ? orders
        : orders.filter(o => o.vendorId === selectedAnalyticsVendorId),
    [orders, selectedAnalyticsVendorId]
  );

  const scopedAnalytics = useMemo(
    () => computeOrderAnalytics(scopedOrders, menuItems),
    [scopedOrders, menuItems]
  );

  const selectedShop = vendors.find(v => v.id === selectedAnalyticsVendorId) || null;
  const scopedProfitRow = vendorComparison.find(vc => vc.vendorId === selectedAnalyticsVendorId) || null;

  const slotLabels = Array.from(new Set(heatmap.map(h => h.slotLabel)));
  const activeCount = orders.filter(
    o => o.status === 'scheduled' || o.status === 'queued' || o.status === 'preparing' || o.status === 'ready'
  ).length;
  const unreadNotifs = notifications.filter(n => !n.read).length;
  const filteredOrders = orders.filter(
    o =>
      !orderSearch.trim() ||
      o.tokenCode.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.studentName.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.vendorName.toLowerCase().includes(orderSearch.toLowerCase())
  );

  const previewPctNum = Number.isFinite(Number(econPct))
    ? Math.max(-50, Math.min(100, Math.round(Number(econPct) * 10) / 10))
    : 0;
  const previewMultiplier = Math.round((1 + previewPctNum / 100) * 10000) / 10000;
  const previewSamplePrice = Math.max(1, Math.round(100 * previewMultiplier));

  const vendorNameById = useMemo(() => {
    const map = new Map();
    for (const v of vendors) {
      map.set(v.id, v.name);
    }
    return map;
  }, [vendors]);

  const navItems = [
    { id: 'overview', label: 'Analytics & Profit', icon: Activity },
    { id: 'economy', label: 'Daily Economy', icon: Coins },
    { id: 'ai', label: 'AI Demand & Wastage', icon: LineChart },
    { id: 'vendors', label: 'Vendors & Shops', icon: Building2 },
    { id: 'users', label: 'Users & Breaks', icon: Users },
    { id: 'orders', label: 'Live Orders', icon: CalendarClock },
  ];

  function renderVendorProfitTable() {
    return (
      <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900/70 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300">
            Vendors, Owners &amp; Net Profit Breakdown ({vendorComparison.length})
          </h2>
          <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded bg-[#CCFBF1] text-[#0D9488]">
            Total Net Profit: ₹{totalNetProfit}
          </span>
        </div>
        {vendorComparison.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No vendor shops registered yet. Use the Register Vendor Shop form below to add your own vendor shop details.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                  <th className="py-2 pr-3">Shop &amp; Counter</th>
                  <th className="py-2 pr-3">Owner</th>
                  <th className="py-2 pr-3">Canteen</th>
                  <th className="py-2 pr-3">Items / Staff</th>
                  <th className="py-2 pr-3">Orders</th>
                  <th className="py-2 pr-3">Revenue</th>
                  <th className="py-2 pr-3">COGS</th>
                  <th className="py-2 pr-3">Wastage</th>
                  <th className="py-2 pr-3">Net Profit</th>
                  <th className="py-2 pr-3">Prep / ★</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody>
                {vendorComparison.map(vc => (
                  <tr key={vc.vendorId} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        {vc.logoUrl ? (
                          <img
                            src={vc.logoUrl}
                            alt={`${vc.name} logo`}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-[#DCFCE7] dark:bg-emerald-950 border border-[#BBF7D0] dark:border-emerald-900 flex items-center justify-center shrink-0">
                            <Store className="w-4 h-4 text-[#14532D] dark:text-emerald-400" />
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{vc.name}</div>
                          <div className="font-mono text-[11px] text-[#15803D] dark:text-emerald-400">{vc.counterCode} · {vc.cuisine}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold">{vc.ownerName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{vc.ownerEmail}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{vc.canteenName}</td>
                    <td className="py-2.5 pr-3 font-mono">{vc.itemsCount} / {vc.activeStaff}</td>
                    <td className="py-2.5 pr-3 font-mono">
                      {vc.orders} <span className="text-slate-400">({vc.collectedOrders} done)</span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#14532D] dark:text-emerald-400">₹{vc.revenue}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500">₹{vc.cogsCost}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#D97706]">₹{vc.wastageCost}</td>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#16A34A]">
                      ₹{vc.netProfit} <span className="text-[10px] text-[#0D9488]">({vc.profitMarginPct}%)</span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{vc.avgPrepMins}m · ★{vc.rating}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                        vc.status === 'open' ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-red-50 text-red-700'
                      }`}>
                        {vc.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      {confirmDeleteVendorId === vc.vendorId ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => deleteVendor(vc.vendorId)}
                            className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-semibold"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteVendorId(null)}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px]"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteVendorId(vc.vendorId)}
                          className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
                          title="Remove vendor shop"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#FBF8F1] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Unified Forest Green Admin Sidebar */}
      <aside className="w-64 bg-[#14532D] text-white hidden md:flex flex-col justify-between shrink-0 border-r border-emerald-950">
        <div>
          <div className="px-5 py-5 border-b border-emerald-800/80">
            <div className="font-display text-base font-bold tracking-tight">QuickCrave</div>
            <div className="text-[11px] text-emerald-200/80 mt-0.5">Admin Operations &amp; Economy</div>
          </div>
          <nav className="p-3 space-y-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-white text-[#14532D] font-semibold'
                      : 'text-emerald-100 hover:bg-emerald-800/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'economy' && economy && economy.adjustmentPct !== 0 && (
                    <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold ${
                      economy.adjustmentPct > 0
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : 'bg-[#CCFBF1] text-[#0D9488]'
                    }`}>
                      {economy.adjustmentPct > 0 ? `+${economy.adjustmentPct}%` : `${economy.adjustmentPct}%`}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-emerald-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-white mb-3">
            <ShieldCheck className="w-4 h-4 text-[#2DD4BF]" />
            <span className="truncate">{user.name}</span>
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

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="text-sm font-bold text-[#14532D] dark:text-emerald-400">
              {navItems.find(n => n.id === tab)?.label}
            </div>
            {economy && (
              <button
                type="button"
                onClick={() => setTab('economy')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#FDE68A] bg-[#FEF3C7]/70 dark:bg-amber-950/40 dark:border-amber-800 text-[11px] font-mono font-semibold text-[#92400E] dark:text-amber-200"
              >
                <Coins className="w-3.5 h-3.5 text-[#D97706]" />
                <span>
                  Economy: {economy.adjustmentPct >= 0 ? `+${economy.adjustmentPct}%` : `${economy.adjustmentPct}%`} ({economy.regimeLabel})
                </span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleSound}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              title={soundOn ? 'Sound On' : 'Muted'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-[#0D9488]" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>

            <button
              type="button"
              onClick={onToggleDark}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              title="Toggle Theme"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  if (!notifOpen && unreadNotifs > 0) markNotifsRead();
                }}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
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
                    <span className="text-xs font-bold">Campus Alerts</span>
                    <button onClick={() => setNotifOpen(false)} className="text-slate-400">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <div className="text-xs text-slate-500 py-4 text-center">No alerts</div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} className="p-2.5 rounded-lg bg-[#FBF8F1] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                          <div className="text-xs font-semibold">{n.title}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => exportReport('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={() => exportReport('json')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> JSON
            </button>
          </div>
        </header>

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
            <div className="h-64 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 animate-pulse" />
          ) : tab === 'overview' ? (
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Key KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Registered Students</div>
                  <div className="font-mono text-2xl font-bold text-[#14532D] dark:text-emerald-400 mt-1">{registeredStudentsCount}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Registered Faculty</div>
                  <div className="font-mono text-2xl font-bold text-[#15803D] dark:text-emerald-300 mt-1">{registeredFacultyCount}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-[#99F6E4] dark:border-teal-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Registered Vendors</div>
                  <div className="font-mono text-2xl font-bold text-[#0D9488] mt-1">{registeredVendorsCount}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Campus Revenue</div>
                  <div className="font-mono text-2xl font-bold mt-1">₹{totalRevenue}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Total Vendor Profit</div>
                  <div className="font-mono text-2xl font-bold text-[#16A34A] mt-1">₹{totalNetProfit}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-[#99F6E4] dark:border-teal-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Live Orders / ETA Acc</div>
                  <div className="font-mono text-2xl font-bold text-[#0D9488] mt-1">
                    {activeCount} <span className="text-sm text-[#15803D] dark:text-emerald-400">({accuracy?.etaAccuracyPct ?? 94}%)</span>
                  </div>
                </div>
              </div>

              {/* Daily Economy Quick Status Banner in Overview */}
              <div className="bg-[#FEF3C7]/60 dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#D97706] text-white flex items-center justify-center shrink-0">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#92400E] dark:text-amber-200 flex flex-wrap items-center gap-2">
                      <span>Daily Economy Index: {economy?.regimeLabel || 'Normal Economy'}</span>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900 text-[#B45309] dark:text-amber-300 border border-[#FDE68A]">
                        {economy && economy.adjustmentPct >= 0 ? `+${economy.adjustmentPct}%` : `${economy?.adjustmentPct ?? 0}%`} ({economy?.multiplier ?? 1}×)
                      </span>
                    </div>
                    <div className="text-xs text-[#92400E]/85 dark:text-amber-300/85 mt-0.5">
                      Applies automatically across all {vendors.length} vendor shop{vendors.length === 1 ? '' : 's'} ({menuItems.length} food item{menuItems.length === 1 ? '' : 's'}). Date: {economy?.dateLabel || econDate}.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setTab('economy')}
                  className="px-4 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold shrink-0"
                >
                  Adjust Daily Economy →
                </button>
              </div>

              {/* Analytics Scope Selector (Overall Campus vs Particular Shop) */}
              <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-[#14532D] dark:text-emerald-400" />
                  <div>
                    <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300">
                      Analytics Scope: {selectedShop ? selectedShop.name : 'All Campus Shops Overall'}
                    </h2>
                    <div className="text-[11px] text-slate-500">
                      Filter highest orders, dishes &amp; Breakfast / Lunch / Dinner / Beverages metrics by shop
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedAnalyticsVendorId('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      selectedAnalyticsVendorId === 'all'
                        ? 'bg-[#14532D] text-white'
                        : 'bg-[#DCFCE7]/70 dark:bg-emerald-950/40 text-[#14532D] dark:text-emerald-300 hover:bg-[#DCFCE7]'
                    }`}
                  >
                    All Shops Overall
                  </button>
                  {vendors.map(v => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedAnalyticsVendorId(v.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        selectedAnalyticsVendorId === v.id
                          ? 'bg-[#0D9488] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scoped Highlights */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500">
                    {selectedShop ? `${selectedShop.name} Revenue & Net Profit` : 'Overall Campus Revenue & Profit'}
                  </div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#14532D] dark:text-emerald-400 mt-1">
                    ₹{scopedProfitRow ? scopedProfitRow.revenue : totalRevenue}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#16A34A] font-semibold mt-1">
                    Net Profit: ₹{scopedProfitRow ? scopedProfitRow.netProfit : totalNetProfit} · {scopedAnalytics.totalOrders} orders
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-[#99F6E4] dark:border-teal-900 rounded-2xl p-5">
                  <div className="text-xs font-semibold text-[#0D9488] flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5" />
                    <span>Highest Ordered Dish ({selectedShop ? selectedShop.name : 'Campus'})</span>
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-white mt-1 truncate">
                    {scopedAnalytics.favoriteOrTopDish ? scopedAnalytics.favoriteOrTopDish.name : 'No dishes yet'}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                    {scopedAnalytics.favoriteOrTopDish
                      ? `${scopedAnalytics.favoriteOrTopDish.totalQty} units · ₹${scopedAnalytics.favoriteOrTopDish.totalAmount} · ${scopedAnalytics.favoriteOrTopDish.mealBucket}`
                      : '—'}
                  </div>
                </div>

                <div className="bg-[#FEF3C7]/70 dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800 rounded-2xl p-5">
                  <div className="text-xs font-semibold text-[#B45309] dark:text-amber-300 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>Highest Single Order ({selectedShop ? selectedShop.name : 'Campus'})</span>
                  </div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#92400E] dark:text-amber-200 mt-1">
                    {scopedAnalytics.highestOrder ? `₹${scopedAnalytics.highestOrder.total}` : '₹0'}
                  </div>
                  <div className="text-[11px] text-[#92400E]/90 dark:text-amber-300/90 mt-1 truncate">
                    {scopedAnalytics.highestOrder
                      ? `${scopedAnalytics.highestOrder.tokenCode} · ${scopedAnalytics.highestOrder.studentName} · ${scopedAnalytics.highestOrder.vendorName}`
                      : '—'}
                  </div>
                </div>
              </div>

              {/* 4 Meal Category Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {scopedAnalytics.mealBreakdown.map(mb => (
                  <div
                    key={mb.bucket}
                    className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900/70 rounded-2xl p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#14532D] dark:text-emerald-300">
                          {mb.bucket}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-[#0D9488] font-semibold">
                          {mb.ordersCount} orders · ₹{mb.totalAmount}
                        </span>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[11px] text-slate-500">Highest Order in {mb.bucket}</div>
                        {mb.highestOrder ? (
                          <>
                            <div className="font-mono tabular-nums text-lg font-bold text-[#D97706] mt-0.5">
                              ₹{mb.highestOrder.total}{' '}
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                ({mb.highestOrder.tokenCode})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                              {mb.highestOrder.vendorName} · {mb.highestOrder.itemsSummary}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-slate-400 mt-1">No {mb.bucket.toLowerCase()} orders</div>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Top Food</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[155px]">
                        {mb.highestItem ? `${mb.highestItem.name} (${mb.highestItem.totalQty}×)` : '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300 mb-3">
                    Highest Ordered Foods ({selectedShop ? selectedShop.name : 'All Shops'})
                  </h2>
                  <div className="h-60">
                    <Bar
                      data={{
                        labels: scopedAnalytics.dishBreakdown.slice(0, 7).map(d => d.name),
                        datasets: [
                          {
                            label: 'Units Ordered',
                            data: scopedAnalytics.dishBreakdown.slice(0, 7).map(d => d.totalQty),
                            backgroundColor: scopedAnalytics.dishBreakdown
                              .slice(0, 7)
                              .map((_, i) => (i === 0 ? '#D97706' : '#15803D')),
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

                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300 mb-3">
                    Breakfast, Lunch, Dinner &amp; Beverages (Highest Order vs Revenue ₹)
                  </h2>
                  <div className="h-60">
                    <Bar
                      data={{
                        labels: scopedAnalytics.mealBreakdown.map(m => m.bucket),
                        datasets: [
                          {
                            label: 'Highest Order (₹)',
                            data: scopedAnalytics.mealBreakdown.map(m => m.highestOrder?.total ?? 0),
                            backgroundColor: '#D97706',
                            borderRadius: 6,
                          },
                          {
                            label: 'Meal Revenue (₹)',
                            data: scopedAnalytics.mealBreakdown.map(m => m.totalAmount),
                            backgroundColor: '#15803D',
                            borderRadius: 6,
                          },
                        ],
                      }}
                      options={{ responsive: true, maintainAspectRatio: false }}
                    />
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300 mb-3">
                    Meal Category Revenue Share (₹)
                  </h2>
                  <div className="h-60">
                    <Doughnut
                      data={{
                        labels: scopedAnalytics.mealBreakdown.map(m => m.bucket),
                        datasets: [
                          {
                            data: scopedAnalytics.mealBreakdown.map(m => m.totalAmount),
                            backgroundColor: ['#D97706', '#16A34A', '#14532D', '#0D9488'],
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

              {/* Revenue vs Net Profit & Demand Forecast */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300 mb-3">
                    Vendor Revenue vs Net Profit (₹)
                  </h2>
                  <div className="h-60">
                    <Bar
                      data={{
                        labels: vendorComparison.map(v => v.name),
                        datasets: [
                          {
                            label: 'Gross Revenue (₹)',
                            data: vendorComparison.map(v => v.revenue),
                            backgroundColor: '#14532D',
                          },
                          {
                            label: 'Net Profit (₹)',
                            data: vendorComparison.map(v => v.netProfit),
                            backgroundColor: '#0D9488',
                          },
                        ],
                      }}
                      options={{ responsive: true, maintainAspectRatio: false }}
                    />
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300 mb-3">
                    AI Predicted vs Actual Slot Demand
                  </h2>
                  <div className="h-60">
                    <Line
                      data={{
                        labels: demandForecast.map(d => d.slotLabel.split('–')[0].trim()),
                        datasets: [
                          {
                            label: 'AI Predicted Orders',
                            data: demandForecast.map(d => d.predictedOrders),
                            borderColor: '#15803D',
                            backgroundColor: '#15803D',
                            tension: 0.3,
                          },
                          {
                            label: 'Actual Orders',
                            data: demandForecast.map(d => d.actualOrders),
                            borderColor: '#0D9488',
                            backgroundColor: '#2DD4BF',
                            tension: 0.3,
                          },
                        ],
                      }}
                      options={{ responsive: true, maintainAspectRatio: false }}
                    />
                  </div>
                </div>
              </div>

              {renderVendorProfitTable()}

              {/* Congestion Heatmap */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <h2 className="text-sm font-bold mb-3">Campus Congestion Heatmap</h2>
                {vendors.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">
                    No vendor shops registered yet. Add shops in Vendors &amp; Shops to track slot congestion.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                          <th className="py-2 pr-4">Vendor</th>
                          {slotLabels.map(lbl => (
                            <th key={lbl} className="py-2 px-2 font-mono whitespace-nowrap">{lbl.split('–')[0].trim()}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {vendors.map(v => (
                          <tr key={v.id} className="border-b border-slate-100 dark:border-slate-800">
                            <td className="py-2.5 pr-4 font-semibold whitespace-nowrap">{v.name}</td>
                            {slotLabels.map(lbl => {
                              const cell = heatmap.find(h => h.vendorId === v.id && h.slotLabel === lbl);
                              return (
                                <td key={lbl} className="py-2 px-1.5">
                                  <div className={`px-2 py-1.5 rounded border text-center font-mono font-semibold ${rushBadge(cell?.rushLevel || 'Low')}`}>
                                    {cell?.predictedLoadPct ?? 0}%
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
            </div>
          ) : tab === 'economy' ? (
            /* ==================== DAILY ECONOMY PRICING TAB ==================== */
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Top Economy Metrics Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-[#FDE68A] dark:border-amber-800 rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>Today&apos;s Economy Status</span>
                  </div>
                  <div className="text-lg font-bold text-[#92400E] dark:text-amber-200 mt-1 truncate">
                    {economy?.regimeLabel || 'Normal Economy'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-1">
                    Date: {economy?.dateLabel || econDate}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500">Active Price Index</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#14532D] dark:text-emerald-400 mt-1 flex items-center gap-2">
                    <span>
                      {economy && economy.adjustmentPct >= 0
                        ? `+${economy.adjustmentPct}%`
                        : `${economy?.adjustmentPct ?? 0}%`}
                    </span>
                    {economy && economy.adjustmentPct > 0 ? (
                      <TrendingUp className="w-5 h-5 text-[#D97706]" />
                    ) : economy && economy.adjustmentPct < 0 ? (
                      <TrendingDown className="w-5 h-5 text-[#0D9488]" />
                    ) : null}
                  </div>
                  <div className="text-[11px] font-mono text-[#0D9488] mt-1">
                    Multiplier: {economy?.multiplier ?? 1}×
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-[#99F6E4] dark:border-teal-900 rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500">Shops Automatically Synced</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#0D9488] mt-1">
                    {vendors.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    All registered campus counters
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500">Dishes Auto-Priced</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#15803D] dark:text-emerald-400 mt-1">
                    {menuItems.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Last updated by {economy?.updatedBy || 'Campus Admin'}
                  </div>
                </div>
              </div>

              {/* Daily Economy Update Controls & Live Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={submitEconomyUpdate}
                  className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#14532D] dark:text-emerald-300">
                        Update Money Based on Economy of the Current Day
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Saving automatically recalculates food prices across every registered vendor shop from each dish&apos;s base price.
                      </p>
                    </div>
                  </div>

                  {econFeedback && (
                    <div
                      className={`p-3 rounded-xl border text-xs font-semibold ${
                        econFeedback.ok
                          ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#14532D]'
                          : 'bg-red-50 border-red-200 text-red-700'
                      }`}
                    >
                      {econFeedback.text}
                    </div>
                  )}

                  {/* Quick Presets */}
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Daily Economy Presets
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ECONOMY_PRESETS.map(p => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setEconPct(String(p.pct));
                            setEconRegime(p.regime);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            Number(econPct) === p.pct
                              ? 'bg-[#14532D] text-white border-[#14532D]'
                              : 'bg-[#FBF8F1] dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#14532D]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Slider + Exact Percentage */}
                  <div className="p-4 rounded-xl bg-[#FBF8F1] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Economy Price Adjustment (%)
                      </label>
                      <span className="font-mono text-sm font-bold text-[#14532D] dark:text-emerald-400">
                        ₹100 Base Dish → ₹{previewSamplePrice} ({previewPctNum >= 0 ? `+${previewPctNum}%` : `${previewPctNum}%`})
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <input
                        type="range"
                        min={-50}
                        max={100}
                        step={1}
                        value={previewPctNum}
                        onChange={e => setEconPct(e.target.value)}
                        className="sm:col-span-9 accent-[#14532D] cursor-pointer"
                      />
                      <div className="sm:col-span-3 flex items-center gap-1">
                        <input
                          type="number"
                          min={-50}
                          max={100}
                          step="0.5"
                          value={econPct}
                          onChange={e => setEconPct(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-mono font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg"
                        />
                        <span className="text-xs font-mono font-bold text-slate-500">%</span>
                      </div>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-slate-400">
                      <span>-50% (Max Relief)</span>
                      <span>0% (Base)</span>
                      <span>+100% (Double)</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Economy Date
                      </label>
                      <input
                        type="date"
                        value={econDate}
                        onChange={e => setEconDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Current Economy Label
                      </label>
                      <input
                        type="text"
                        value={econRegime}
                        onChange={e => setEconRegime(e.target.value)}
                        placeholder="e.g. Daily Inflation Index"
                        className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Reason / Market Note
                    </label>
                    <input
                      type="text"
                      value={econNote}
                      onChange={e => setEconNote(e.target.value)}
                      placeholder="e.g. Updated due to today's wholesale produce & dairy index"
                      className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={econSaving}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Coins className="w-4 h-4 text-amber-300" />
                      <span>
                        {econSaving
                          ? 'Updating All Shops...'
                          : `Update All Shop Prices (${vendors.length} Shops · ${menuItems.length} Items)`}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={econSaving}
                      onClick={resetEconomyBaseline}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset to Base Prices</span>
                    </button>
                  </div>
                </form>

                {/* Live Impact Summary & Economy History */}
                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
                      Economy Update History
                    </h3>
                    <p className="text-[11px] text-slate-500 mb-3">
                      Every daily economy adjustment is logged and synced in real time across student, faculty, and vendor menus.
                    </p>
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {(!economy?.history || economy.history.length === 0) ? (
                        <div className="text-xs text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                          No daily economy changes logged yet.
                        </div>
                      ) : (
                        economy.history.map(h => (
                          <div
                            key={h.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FBF8F1]/60 dark:bg-slate-950/60"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-white">
                                {h.regimeLabel}
                              </span>
                              <span
                                className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                                  h.adjustmentPct > 0
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : h.adjustmentPct < 0
                                    ? 'bg-[#CCFBF1] text-[#0D9488]'
                                    : 'bg-[#DCFCE7] text-[#15803D]'
                                }`}
                              >
                                {h.adjustmentPct >= 0 ? `+${h.adjustmentPct}%` : `${h.adjustmentPct}%`} ({h.multiplier}×)
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                              {h.note}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 mt-1.5 flex items-center justify-between">
                              <span>{h.dateLabel} · {h.updatedBy}</span>
                              <span>{h.shopsUpdatedCount} shops · {h.itemsUpdatedCount} dishes</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Live All-Shops Food Pricing Matrix */}
              <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#14532D] dark:text-emerald-300">
                      All Shops Food Pricing Matrix ({menuItems.length} Dishes)
                    </h3>
                    <div className="text-[11px] text-slate-500">
                      Shows base dish price, active economy price, and live delta across every shop
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#0D9488] font-semibold">
                    Preview multiplier: {previewMultiplier}×
                  </span>
                </div>

                {menuItems.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No food items added to shops yet. Once vendor shops add menu items, every dish across all shops automatically updates when you adjust the daily economy here.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                          <th className="py-2 pr-4">Shop Name</th>
                          <th className="py-2 pr-4">Food Item</th>
                          <th className="py-2 pr-4">Category</th>
                          <th className="py-2 pr-4">Base Price</th>
                          <th className="py-2 pr-4">Active Economy Price</th>
                          <th className="py-2 text-right">Preview at {previewPctNum >= 0 ? `+${previewPctNum}%` : `${previewPctNum}%`}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {menuItems.map(item => {
                          const base = typeof item.basePrice === 'number' && item.basePrice > 0 ? item.basePrice : item.price;
                          const delta = item.price - base;
                          const projected = Math.max(1, Math.round(base * previewMultiplier));
                          return (
                            <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800">
                              <td className="py-2.5 pr-4 font-semibold text-[#14532D] dark:text-emerald-400">
                                {vendorNameById.get(item.vendorId) || item.vendorId}
                              </td>
                              <td className="py-2.5 pr-4 font-semibold">{item.name}</td>
                              <td className="py-2.5 pr-4 text-slate-500">{item.category}</td>
                              <td className="py-2.5 pr-4 font-mono">₹{base}</td>
                              <td className="py-2.5 pr-4 font-mono font-bold">
                                ₹{item.price}
                                {delta !== 0 && (
                                  <span className={`ml-1.5 text-[10px] ${delta > 0 ? 'text-[#D97706]' : 'text-[#0D9488]'}`}>
                                    ({delta > 0 ? `+₹${delta}` : `-₹${Math.abs(delta)}`})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 text-right font-mono font-semibold text-[#15803D] dark:text-emerald-300">
                                ₹{projected}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'ai' ? (
            <div className="max-w-7xl mx-auto space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300 mb-4">AI Demand Forecast vs Actuals</h2>
                <div className="h-64">
                  <Line
                    data={{
                      labels: demandForecast.map(d => d.slotLabel.split('–')[0].trim()),
                      datasets: [
                        {
                          label: 'Predicted Orders',
                          data: demandForecast.map(d => d.predictedOrders),
                          borderColor: '#15803D',
                          backgroundColor: '#15803D',
                          tension: 0.3,
                        },
                        {
                          label: 'Actual Orders',
                          data: demandForecast.map(d => d.actualOrders),
                          borderColor: '#0D9488',
                          backgroundColor: '#0D9488',
                          tension: 0.3,
                        },
                      ],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false }}
                  />
                </div>
              </div>

              {accuracy && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                  <h2 className="text-sm font-bold mb-3">Adaptive ETA Factors</h2>
                  {accuracy.adaptiveFactors.length === 0 ? (
                    <div className="text-xs text-slate-500">No vendor shops registered yet.</div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {accuracy.adaptiveFactors.map(af => (
                        <div key={af.vendorId} className="p-3.5 rounded-xl border border-[#BBF7D0] dark:border-emerald-900 bg-[#DCFCE7]/50 dark:bg-emerald-950/20">
                          <div className="text-xs font-bold">{af.vendorName}</div>
                          <div className="font-mono text-xs text-slate-600 dark:text-slate-300 mt-1">
                            Factor <span className="font-bold text-[#15803D] dark:text-emerald-400">{af.factor}×</span> · Avg {af.avgPrepMins}m
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <h2 className="text-sm font-bold mb-3">Wastage &amp; Inventory Prediction</h2>
                {wastageForecast.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4">No vendor menu items added yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                          <th className="py-2 pr-4">Dish</th>
                          <th className="py-2 pr-4">Shop</th>
                          <th className="py-2 pr-4">Stock</th>
                          <th className="py-2 pr-4">Pred. Need</th>
                          <th className="py-2 pr-4">Unsold Est.</th>
                          <th className="py-2 pr-4">Wastage (₹)</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {wastageForecast.map(w => (
                          <tr key={w.itemId} className="border-b border-slate-100 dark:border-slate-800">
                            <td className="py-2.5 pr-4 font-semibold">{w.itemName}</td>
                            <td className="py-2.5 pr-4 text-slate-500">{w.vendorName}</td>
                            <td className="py-2.5 pr-4 font-mono">{w.stockRemaining}</td>
                            <td className="py-2.5 pr-4 font-mono text-[#15803D] font-semibold">{w.predictedRemainingDemand}</td>
                            <td className="py-2.5 pr-4 font-mono">{w.projectedUnsoldUnits}</td>
                            <td className="py-2.5 pr-4 font-mono">₹{w.estimatedWastageCost}</td>
                            <td className="py-2.5">
                              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                                w.stockStatus === 'Low Stock Risk'
                                  ? 'bg-red-50 text-red-700'
                                  : w.stockStatus === 'Surplus Wastage Risk'
                                  ? 'bg-[#FEF3C7] text-[#B45309]'
                                  : 'bg-[#CCFBF1] text-[#0D9488]'
                              }`}>
                                {w.stockStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'vendors' ? (
            <div className="max-w-7xl mx-auto space-y-6">
              {renderVendorProfitTable()}

              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                <form onSubmit={addVendor} className="lg:col-span-3 bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#14532D] dark:text-emerald-300">
                      Register Vendor Shop ({vendors.length})
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Vendors register their shop through Admin. Creates the shop counter and optional vendor login account together.
                    </p>
                  </div>

                  {vendorFormError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                      {vendorFormError}
                    </div>
                  )}
                  {vendorFormSuccess && (
                    <div className="p-2.5 rounded-lg bg-[#DCFCE7] border border-[#BBF7D0] text-xs text-[#14532D] font-medium">
                      {vendorFormSuccess}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Shop Name *</label>
                      <input
                        type="text"
                        required
                        value={vendorName}
                        onChange={e => setVendorName(e.target.value)}
                        placeholder="e.g. Spice Route Express"
                        className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Cuisine / Category</label>
                      <input
                        type="text"
                        value={vendorCuisine}
                        onChange={e => setVendorCuisine(e.target.value)}
                        placeholder="e.g. South Indian, Bowls & Beverages"
                        className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Canteen *</label>
                      <select
                        value={vendorCanteenId}
                        onChange={e => setVendorCanteenId(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      >
                        {canteens.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Counter Code *</label>
                      <input
                        type="text"
                        required
                        value={vendorCounterCode}
                        onChange={e => setVendorCounterCode(e.target.value)}
                        placeholder="C-01"
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Slot Capacity</label>
                      <input
                        type="number"
                        min={4}
                        max={60}
                        value={vendorCapacity}
                        onChange={e => setVendorCapacity(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-[11px] font-bold text-[#14532D] dark:text-emerald-300">
                      Shop Logo Image (Optional)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <label className="sm:col-span-5 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                        <ImagePlus className="w-3.5 h-3.5 text-[#14532D] dark:text-emerald-400" />
                        <span>{vendorLogoUrl ? 'Change Logo File' : 'Upload Logo (Optional)'}</span>
                        <input type="file" accept="image/*" onChange={handleVendorLogoFile} className="hidden" />
                      </label>
                      <input
                        type="url"
                        value={vendorLogoUrl.startsWith('data:') ? '' : vendorLogoUrl}
                        onChange={e => setVendorLogoUrl(e.target.value)}
                        placeholder="Or paste logo image URL (optional)"
                        className="sm:col-span-7 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    {vendorLogoUrl && (
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={vendorLogoUrl}
                          alt="Shop logo preview"
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setVendorLogoUrl('')}
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Remove logo
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-[11px] font-bold text-[#14532D] dark:text-emerald-300 mb-2">
                      Vendor Login Account (1 Account = 1 Shop)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={vendorOwnerName}
                        onChange={e => setVendorOwnerName(e.target.value)}
                        placeholder="Owner Name"
                        className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                      <input
                        type="email"
                        value={vendorOwnerEmail}
                        onChange={e => setVendorOwnerEmail(e.target.value)}
                        placeholder="Owner Email (optional)"
                        className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                      <input
                        type="password"
                        value={vendorOwnerPassword}
                        onChange={e => setVendorOwnerPassword(e.target.value)}
                        placeholder="Login Password"
                        className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                  </div>

                  <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold">
                    <Plus className="w-3.5 h-3.5" /> Register Vendor Shop
                  </button>
                </form>

                <form onSubmit={addCanteen} className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 self-start">
                  <h3 className="text-sm font-bold">Add Canteen ({canteens.length})</h3>
                  <input
                    type="text"
                    required
                    value={canteenName}
                    onChange={e => setCanteenName(e.target.value)}
                    placeholder="Canteen name"
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    value={canteenBuilding}
                    onChange={e => setCanteenBuilding(e.target.value)}
                    placeholder="Building"
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  />
                  <button type="submit" className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold">
                    <Plus className="w-3.5 h-3.5" /> Add Canteen
                  </button>
                </form>
              </div>
            </div>
          ) : tab === 'users' ? (
            <div className="max-w-7xl mx-auto space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Registered Students</div>
                  <div className="font-mono text-2xl font-bold text-[#14532D] dark:text-emerald-400 mt-1">{registeredStudentsCount}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Registered Faculty</div>
                  <div className="font-mono text-2xl font-bold text-[#15803D] dark:text-emerald-300 mt-1">{registeredFacultyCount}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-[#99F6E4] dark:border-teal-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Registered Vendors</div>
                  <div className="font-mono text-2xl font-bold text-[#0D9488] mt-1">{registeredVendorsCount}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Total Accounts</div>
                  <div className="font-mono text-2xl font-bold text-[#16A34A] mt-1">{users.length}</div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <h2 className="text-sm font-bold mb-3">Break Windows</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                  {breakWindows.map(b => (
                    <div key={b.id} className="p-3 rounded-xl border border-[#BBF7D0] dark:border-emerald-900 bg-[#DCFCE7]/40 dark:bg-emerald-950/20">
                      <div className="text-xs font-bold">{b.label}</div>
                      <div className="font-mono text-xs text-slate-500 mt-0.5">{b.startTime} – {b.endTime}</div>
                      <div className="text-[11px] font-mono text-[#0D9488] font-semibold mt-1">~{b.expectedStudents} students</div>
                    </div>
                  ))}
                </div>

                <form onSubmit={addBreak} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    required
                    value={brkLabel}
                    onChange={e => setBrkLabel(e.target.value)}
                    placeholder="Break label"
                    className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  />
                  <input type="time" value={brkStart} onChange={e => setBrkStart(e.target.value)} className="px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg" />
                  <input type="time" value={brkEnd} onChange={e => setBrkEnd(e.target.value)} className="px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg" />
                  <button type="submit" className="px-3 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold">
                    + Add Break
                  </button>
                </form>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h2 className="text-sm font-bold">Registered Users &amp; Role Assignment ({users.length})</h2>
                  <span className="text-[11px] text-slate-500">
                    Assign customer, faculty, vendor shop, or admin access to any registered account
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                        <th className="py-2 pr-4">Name</th>
                        <th className="py-2 pr-4">Email</th>
                        <th className="py-2 pr-4">Assigned Role</th>
                        <th className="py-2 pr-4">Assigned Shop</th>
                        <th className="py-2 pr-4">Orders</th>
                        <th className="py-2 pr-4">No-Shows</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map(u => {
                        const isSelf = u.id === user.id;
                        return (
                          <tr key={u.id} className="border-b border-slate-100 dark:border-slate-800">
                            <td className="py-2.5 pr-4 font-semibold">{u.name}</td>
                            <td className="py-2.5 pr-4 font-mono text-slate-500">{u.email}</td>
                            <td className="py-2.5 pr-4">
                              <select
                                disabled={isSelf || updatingUserId === u.id}
                                value={u.role}
                                onChange={e => updateUserRole(u, e.target.value)}
                                className="px-2 py-1 text-xs font-semibold uppercase rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[#14532D] dark:text-emerald-400 disabled:opacity-60"
                              >
                                <option value="student">Student</option>
                                <option value="faculty">Faculty</option>
                                <option value="vendor">Vendor</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td className="py-2.5 pr-4">
                              {u.role === 'vendor' ? (
                                vendors.length === 0 ? (
                                  <span className="text-[11px] text-slate-400 font-mono">No shops yet</span>
                                ) : (
                                  <select
                                    disabled={updatingUserId === u.id}
                                    value={u.vendorId || vendors[0]?.id || ''}
                                    onChange={e => updateUserRole(u, 'vendor', e.target.value)}
                                    className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                                  >
                                    {vendors.map(v => (
                                      <option key={v.id} value={v.id}>{v.name}</option>
                                    ))}
                                  </select>
                                )
                              ) : (
                                <span className="text-slate-400 font-mono">—</span>
                              )}
                            </td>
                            <td className="py-2.5 pr-4 font-mono tabular-nums">{u.totalOrders}</td>
                            <td className="py-2.5 pr-4 font-mono tabular-nums text-red-600">{u.noShowCount}</td>
                            <td className="py-2.5 text-right">
                              <button
                                disabled={isSelf}
                                onClick={() => toggleUserActive(u)}
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold disabled:opacity-50 ${
                                  u.active ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-red-50 text-red-700'
                                }`}
                              >
                                {u.active ? 'Active' : 'Suspended'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold">
                    Live Order Ledger ({filteredOrders.length})
                  </h2>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                    {activeCount} active live · {orders.length} total recorded
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={e => setOrderSearch(e.target.value)}
                      placeholder="Filter token, student, vendor..."
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg w-56"
                    />
                  </div>
                  {activeCount > 0 && (
                    <button
                      type="button"
                      onClick={() => cleanLiveOrders('live')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40 text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clean Up Live Orders
                    </button>
                  )}
                  {orders.length > 0 && (
                    confirmClearAllOrders ? (
                      <span className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => cleanLiveOrders('all')}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                        >
                          Confirm Clear All
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearAllOrders(false)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearAllOrders(true)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
                      >
                        Clear All Orders
                      </button>
                    )
                  )}
                </div>
              </div>

              {orderCleanupMsg && (
                <div className="p-2.5 rounded-lg bg-[#DCFCE7] border border-[#BBF7D0] text-xs text-[#14532D] font-medium">
                  {orderCleanupMsg}
                </div>
              )}

              {filteredOrders.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Live order list is clean. New campus orders will appear here in real time.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                        <th className="py-2 pr-4">Token</th>
                        <th className="py-2 pr-4">Customer</th>
                        <th className="py-2 pr-4">Shop</th>
                        <th className="py-2 pr-4">Slot</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 pr-4">Pred / Actual</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map(o => (
                        <tr key={o.id} className="border-b border-slate-100 dark:border-slate-800">
                          <td className="py-2.5 pr-4 font-mono font-bold">{o.tokenCode}</td>
                          <td className="py-2.5 pr-4">{o.studentName}</td>
                          <td className="py-2.5 pr-4">{o.vendorName}</td>
                          <td className="py-2.5 pr-4 font-mono text-slate-500">{o.slotLabel}</td>
                          <td className="py-2.5 pr-4 uppercase font-semibold text-[#0D9488]">{o.status}</td>
                          <td className="py-2.5 pr-4 font-mono">{o.predictedPrepMinutes}m / {o.actualPrepMinutes ? `${o.actualPrepMinutes}m` : '—'}</td>
                          <td className="py-2.5 text-right font-mono font-bold">₹{o.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
        <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>QuickCrave · Campus Admin Analytics &amp; Daily Economy</span>
          <span>Students · Faculty · Vendors · Revenue</span>
        </footer>
      </div>
    </div>
  );
};
