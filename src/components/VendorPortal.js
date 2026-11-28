import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CheckCircle2,
  ChefHat,
  Clock,
  Coins,
  History,
  ImagePlus,
  Layers,
  LogOut,
  Moon,
  Package,
  Pencil,
  Play,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Store,
  Sun,
  Timer,
  Trash2,
  Trophy,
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

function formatElapsed(startedIso, nowMs) {
  if (!startedIso) return '00:00';
  const secs = Math.max(0, Math.floor((nowMs - new Date(startedIso).getTime()) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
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
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export const VendorPortal = ({
  user,
  onLogout,
  socketTick,
  dark,
  onToggleDark,
  soundOn,
  onToggleSound,
}) => {
  const [tab, setTab] = useState('queue');
  const [loading, setLoading] = useState(true);
  const [vendor, setVendor] = useState(null);
  const [orders, setOrders] = useState([]);
  const [prepSchedule, setPrepSchedule] = useState([]);
  const [batches, setBatches] = useState([]);
  const [congestion, setCongestion] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [wastage, setWastage] = useState([]);
  const [economy, setEconomy] = useState(null);
  const [insights, setInsights] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);

  // QR Verify & Order History
  const [qrInput, setQrInput] = useState('');
  const [verifyMsg, setVerifyMsg] = useState(null);
  const [historyFilter, setHistoryFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');

  // Create Menu Item form
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('Snacks');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('80');
  const [newPrep, setNewPrep] = useState('5');
  const [newStock, setNewStock] = useState('35');
  const [newIsVeg, setNewIsVeg] = useState(true);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [savingMenu, setSavingMenu] = useState(false);

  // Edit Menu Item modal
  const [editingItem, setEditingItem] = useState(null);
  const [editName, setEditName] = useState('');
  const [editCat, setEditCat] = useState('Snacks');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('80');
  const [editPrep, setEditPrep] = useState('5');
  const [editStock, setEditStock] = useState('30');
  const [editIsVeg, setEditIsVeg] = useState(true);
  const [editImageUrl, setEditImageUrl] = useState('');

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  async function loadDashboard() {
    try {
      const [dash, ai, ntf] = await Promise.all([
        apiFetch('/api/vendor/dashboard'),
        apiFetch('/api/ai/insights'),
        apiFetch('/api/notifications'),
      ]);
      setVendor(dash.vendor);
      setOrders(dash.orders);
      setPrepSchedule(dash.prepSchedule);
      setBatches(dash.batches);
      setCongestion(dash.congestion);
      setMenuItems(dash.menuItems);
      setInventory(dash.inventory);
      setWastage(dash.wastage);
      if (dash.economy) setEconomy(dash.economy);
      setInsights(ai);
      setNotifications(ntf.notifications);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [socketTick]);

  async function markNotifsRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }

  async function updateStatus(orderId, status) {
    await apiFetch(`/api/vendor/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadDashboard();
  }

  async function startBatch(b) {
    await apiFetch('/api/vendor/orders/batch-start', {
      method: 'POST',
      body: JSON.stringify({ orderIds: b.orderIds, batchId: b.batchId }),
    });
    await loadDashboard();
  }

  async function addDelay(orderId, minutes = 5) {
    await apiFetch(`/api/vendor/orders/${orderId}/delay`, {
      method: 'POST',
      body: JSON.stringify({ minutes }),
    });
    await loadDashboard();
  }

  async function verifyCode(code) {
    setVerifyMsg(null);
    try {
      const res = await apiFetch('/api/vendor/verify-qr', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setVerifyMsg({
        ok: true,
        text: `Verified ${res.order.tokenCode} (${res.order.studentName})`,
      });
      setQrInput('');
      await loadDashboard();
    } catch (err) {
      setVerifyMsg({ ok: false, text: err instanceof Error ? err.message : 'Verification failed' });
    }
  }

  async function toggleVendorStatus() {
    if (!vendor) return;
    const next = vendor.status === 'open' ? 'paused' : 'open';
    await apiFetch('/api/vendor/status', {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    await loadDashboard();
  }

  async function handleNewImageFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file);
    setNewImageUrl(dataUrl);
  }

  async function handleEditImageFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file);
    setEditImageUrl(dataUrl);
  }

  async function createMenuItem(e) {
    e.preventDefault();
    if (!newName.trim() || savingMenu) return;
    setSavingMenu(true);
    try {
      await apiFetch('/api/vendor/menu', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          category: newCat,
          description: newDesc.trim() || undefined,
          price: Number(newPrice),
          basePrepMinutes: Number(newPrep),
          stock: Number(newStock),
          isVeg: newIsVeg,
          imageUrl: newImageUrl || undefined,
        }),
      });
      setNewName('');
      setNewDesc('');
      setNewImageUrl('');
      await loadDashboard();
    } finally {
      setSavingMenu(false);
    }
  }

  function openEditModal(item) {
    setEditingItem(item);
    setEditName(item.name);
    setEditCat(item.category);
    setEditDesc(item.description);
    setEditPrice(String(item.price));
    setEditPrep(String(item.basePrepMinutes));
    setEditStock(String(item.stock));
    setEditIsVeg(item.isVeg);
    setEditImageUrl(item.imageUrl);
  }

  async function saveEditItem(e) {
    e.preventDefault();
    if (!editingItem || savingMenu) return;
    setSavingMenu(true);
    try {
      await apiFetch(`/api/vendor/menu/${editingItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName,
          category: editCat,
          description: editDesc,
          price: Number(editPrice),
          basePrepMinutes: Number(editPrep),
          stock: Number(editStock),
          isVeg: editIsVeg,
          imageUrl: editImageUrl,
        }),
      });
      setEditingItem(null);
      await loadDashboard();
    } finally {
      setSavingMenu(false);
    }
  }

  async function updateMenuItem(id, patch) {
    await apiFetch(`/api/vendor/menu/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await loadDashboard();
  }

  async function deleteMenuItem(id) {
    await apiFetch(`/api/vendor/menu/${id}`, { method: 'DELETE' });
    await loadDashboard();
  }

  async function restockIngredient(id, current) {
    await apiFetch(`/api/vendor/inventory/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ currentStock: current + 10 }),
    });
    await loadDashboard();
  }

  const liveQueue = orders
    .filter(o => o.status === 'queued' || o.status === 'preparing' || o.status === 'ready')
    .sort((a, b) => {
      const sA = prepSchedule.find(p => p.orderId === a.id)?.priorityScore ?? a.priorityScore;
      const sB = prepSchedule.find(p => p.orderId === b.id)?.priorityScore ?? b.priorityScore;
      return sB - sA;
    });
  const scheduledOrders = orders.filter(o => o.status === 'scheduled');
  const pendingOrders = orders.filter(
    o => o.status === 'scheduled' || o.status === 'queued' || o.status === 'preparing'
  );
  const readyOrders = orders.filter(o => o.status === 'ready');
  const doneOrders = orders.filter(o => o.status === 'collected');
  const cancelledOrders = orders.filter(o => o.status === 'cancelled' || o.status === 'no_show');
  const collectedCount = doneOrders.length;
  const noShowCount = orders.filter(o => o.status === 'no_show').length;
  const revenue = orders.filter(o => o.paymentStatus === 'paid').reduce((s, o) => s + o.total, 0);
  const shopAnalytics = useMemo(() => computeOrderAnalytics(orders, menuItems), [orders, menuItems]);
  const unreadNotifs = notifications.filter(n => !n.read).length;

  const filteredHistoryOrders = (() => {
    const base =
      historyFilter === 'pending'
        ? pendingOrders
        : historyFilter === 'ready'
        ? readyOrders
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
        o.studentName.toLowerCase().includes(q) ||
        o.items.some(it => it.name.toLowerCase().includes(q))
    );
  })();

  const navItems = [
    { id: 'queue', label: 'Kitchen Queue', icon: ChefHat, badge: liveQueue.length },
    { id: 'history', label: 'Orders & History', icon: History, badge: orders.length },
    { id: 'verify', label: 'QR Handover', icon: QrCode, badge: readyOrders.length },
    { id: 'menu', label: 'Menu CRUD & Stock', icon: Package },
    { id: 'analytics', label: 'Shop Analytics', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen flex bg-[#FBF8F1] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Forest Green Vendor Sidebar with Gold Priority Accents */}
      <aside className="w-64 bg-[#14532D] text-white hidden md:flex flex-col justify-between shrink-0 border-r border-emerald-950">
        <div>
          <div className="px-5 py-5 border-b border-emerald-800/80">
            <div className="font-display text-base font-bold">QuickCrave</div>
            <div className="text-[11px] text-amber-300 font-semibold mt-0.5 truncate">
              {vendor?.name || user.name}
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
                  {typeof item.badge === 'number' && item.badge > 0 ? (
                    <span className={`text-xs font-mono px-1.5 py-0.5 rounded font-bold ${
                      active ? 'bg-[#CCFBF1] text-[#0D9488]' : 'bg-emerald-950/60 text-amber-300'
                    }`}>
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-emerald-800/80">
          <div className="text-xs font-mono font-semibold text-amber-300">{vendor?.counterCode || 'Shop'}</div>
          <div className="text-[11px] text-emerald-200/80 mb-3">
            Avg {vendor?.avgPrepMins ?? 5}m · ★ {vendor?.rating ?? 4.7}
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-950/50 hover:bg-emerald-950 border border-emerald-800 text-xs font-semibold text-emerald-100"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {vendor?.logoUrl ? (
              <img
                src={vendor.logoUrl}
                alt={`${vendor.name} logo`}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white"
              />
            ) : (
              <Store className="w-4 h-4 text-[#14532D] dark:text-emerald-400 shrink-0" />
            )}
            <span className="text-sm font-bold truncate">{vendor?.name || 'Shop Console'}</span>
            {congestion && (
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${
                congestion.rushLevel === 'High'
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : congestion.rushLevel === 'Moderate'
                  ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
                  : 'bg-[#CCFBF1] text-[#0D9488] border-[#99F6E4]'
              }`}>
                {congestion.rushLevel} ({congestion.utilizationPct}%)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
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
                    <span className="text-xs font-bold">Kitchen Alerts</span>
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

            {vendor && (
              <button
                onClick={toggleVendorStatus}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  vendor.status === 'open'
                    ? 'bg-[#DCFCE7] text-[#14532D] border-[#BBF7D0]'
                    : 'bg-red-50 text-red-800 border-red-200'
                }`}
              >
                {vendor.status === 'open' ? 'Shop Open' : 'Shop Paused'}
              </button>
            )}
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
          ) : !vendor ? (
            <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center mt-8">
              <Store className="w-9 h-9 text-[#14532D] dark:text-emerald-400 mx-auto mb-3 opacity-80" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                No Vendor Shop Assigned
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Vendor shops are registered and assigned through the Campus Admin portal. Ask Campus Admin to register your shop or link it to your account.
              </p>
            </div>
          ) : tab === 'queue' ? (
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Live Status Counts Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { id: 'all', label: 'Total Orders', count: orders.length, tone: 'border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white' },
                  { id: 'pending', label: 'Pending', count: pendingOrders.length, tone: 'border-[#FDE68A] text-[#B45309]' },
                  { id: 'ready', label: 'Ready', count: readyOrders.length, tone: 'border-[#99F6E4] text-[#0D9488]' },
                  { id: 'done', label: 'Done', count: doneOrders.length, tone: 'border-[#BBF7D0] text-[#15803D]' },
                  { id: 'cancelled', label: 'Cancelled', count: cancelledOrders.length, tone: 'border-red-200 text-red-600' },
                ].map(card => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setHistoryFilter(card.id);
                      setTab('history');
                    }}
                    className={`text-left bg-white dark:bg-slate-900 border ${card.tone} rounded-xl p-3.5 hover:shadow-xs transition-shadow`}
                  >
                    <div className="text-[11px] font-medium text-slate-500">{card.label}</div>
                    <div className="font-mono text-xl font-bold mt-0.5">{card.count}</div>
                  </button>
                ))}
              </div>

              {congestion && congestion.rushLevel === 'High' && (
                <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-xl p-4 flex items-center gap-3 text-[#92400E]">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-[#D97706]" />
                  <div className="text-xs font-semibold">
                    High Rush ({congestion.utilizationPct}% load) — Batch identical items or trigger +5m buffer.
                  </div>
                </div>
              )}

              {/* AI Batching */}
              {batches.length > 0 && (
                <section className="bg-[#DCFCE7]/55 dark:bg-emerald-950/25 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Layers className="w-4 h-4 text-[#15803D]" />
                    <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300">AI Batching</h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {batches.map(b => (
                      <div key={b.batchId} className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold">{b.totalQty}× {b.itemName}</div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">{b.tokenCodes.join(', ')}</div>
                          <div className="text-[11px] text-[#15803D] font-semibold mt-0.5">-{b.timeSavedMins}m prep</div>
                        </div>
                        <button
                          onClick={() => startBatch(b)}
                          className="px-3 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold shrink-0"
                        >
                          Batch Start
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Gold Priority Preparation Queue */}
              <section>
                <h2 className="text-sm font-bold mb-3">
                  Priority Queue ({liveQueue.length})
                </h2>
                {liveQueue.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
                    Queue is clear
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {liveQueue.map(ord => {
                      const sched = prepSchedule.find(p => p.orderId === ord.id);
                      const priorityScore = sched?.priorityScore ?? ord.priorityScore;
                      const riskPct = Math.round(ord.noShowRiskScore * 100);
                      return (
                        <div key={ord.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-base font-bold">{ord.tokenCode}</span>
                                  <span className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded border ${
                                    ord.status === 'ready'
                                      ? 'bg-[#CCFBF1] text-[#0D9488] border-[#99F6E4]'
                                      : ord.status === 'preparing'
                                      ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}>
                                    {ord.status}
                                  </span>
                                  {ord.batchGroupId && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#DCFCE7] text-[#14532D]">
                                      {ord.batchGroupId}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-500 mt-1">
                                  {ord.studentName} · {ord.slotLabel}
                                </div>
                              </div>

                              <div className="text-right">
                                <span className="inline-block font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
                                  P{priorityScore}
                                </span>
                                <div className={`text-[11px] font-mono mt-1 ${riskPct >= 30 ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
                                  No-show {riskPct}%
                                </div>
                              </div>
                            </div>

                            <div className="my-3.5 py-2.5 px-3 rounded-lg bg-[#FBF8F1] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 space-y-1">
                              {ord.items.map((it, idx) => (
                                <div key={idx} className="flex items-center justify-between text-xs">
                                  <span className="font-semibold">
                                    {it.qty}× {it.name}
                                    {it.customizations.length > 0 && (
                                      <span className="font-normal text-slate-500"> ({it.customizations.join(', ')})</span>
                                    )}
                                  </span>
                                  <span className="font-mono text-slate-500">~{it.basePrepMinutes}m</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-2 text-xs font-mono">
                              <Timer className="w-3.5 h-3.5 text-[#D97706]" />
                              {ord.status === 'preparing' ? (
                                <span className="text-[#D97706] font-bold">
                                  {formatElapsed(ord.startedAt, nowMs)} / {ord.predictedPrepMinutes}m
                                </span>
                              ) : (
                                <span className="text-slate-600 dark:text-slate-400">Est {ord.predictedPrepMinutes}m</span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {ord.status === 'queued' && (
                                <button
                                  onClick={() => updateStatus(ord.id, 'preparing')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
                                >
                                  <Play className="w-3 h-3" /> Start Prep
                                </button>
                              )}
                              {ord.status === 'preparing' && (
                                <>
                                  <button
                                    onClick={() => addDelay(ord.id, 5)}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#FDE68A] bg-[#FEF3C7] text-[#B45309] text-xs font-semibold"
                                  >
                                    +5m
                                  </button>
                                  <button
                                    onClick={() => updateStatus(ord.id, 'ready')}
                                    className="px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold"
                                  >
                                    Mark Ready
                                  </button>
                                </>
                              )}
                              {ord.status === 'ready' && (
                                <>
                                  <button
                                    onClick={() => updateStatus(ord.id, 'no_show')}
                                    className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                                  >
                                    No-Show
                                  </button>
                                  <button
                                    onClick={() => updateStatus(ord.id, 'collected')}
                                    className="px-3 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
                                  >
                                    Handed Over
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Scheduled Orders */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-4 h-4 text-[#D97706]" />
                  <h2 className="text-sm font-bold">Scheduled Pre-Orders ({scheduledOrders.length})</h2>
                </div>
                {scheduledOrders.length === 0 ? (
                  <div className="text-xs text-slate-500">No upcoming scheduled orders</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                          <th className="py-2 pr-4">Token</th>
                          <th className="py-2 pr-4">Items</th>
                          <th className="py-2 pr-4">Slot</th>
                          <th className="py-2 pr-4">AI Trigger</th>
                          <th className="py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scheduledOrders.map(ord => {
                          const sched = prepSchedule.find(p => p.orderId === ord.id);
                          return (
                            <tr key={ord.id} className="border-b border-slate-100 dark:border-slate-800">
                              <td className="py-2.5 pr-4 font-mono font-bold">{ord.tokenCode}</td>
                              <td className="py-2.5 pr-4">{ord.items.map(i => `${i.qty}× ${i.name}`).join(', ')}</td>
                              <td className="py-2.5 pr-4 font-mono text-slate-500">{ord.slotLabel}</td>
                              <td className="py-2.5 pr-4 font-mono">
                                {sched ? (
                                  <span className={sched.minutesUntilStart <= 2 ? 'text-[#D97706] font-bold' : 'text-slate-600'}>
                                    {sched.minutesUntilStart <= 0 ? 'Start Now' : `${sched.minutesUntilStart}m`}
                                  </span>
                                ) : '—'}
                              </td>
                              <td className="py-2.5 text-right">
                                <button
                                  onClick={() => updateStatus(ord.id, 'preparing')}
                                  className="px-2.5 py-1 rounded bg-[#14532D] text-white text-[11px] font-semibold"
                                >
                                  Start Early
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          ) : tab === 'history' ? (
            <div className="max-w-7xl mx-auto space-y-5">
              {/* Clickable Status Filter Cards with Live Counts */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { id: 'all', label: 'All Orders', count: orders.length },
                  { id: 'pending', label: 'Pending', count: pendingOrders.length },
                  { id: 'ready', label: 'Ready', count: readyOrders.length },
                  { id: 'done', label: 'Done', count: doneOrders.length },
                  { id: 'cancelled', label: 'Cancelled', count: cancelledOrders.length },
                ].map(f => {
                  const active = historyFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setHistoryFilter(f.id)}
                      className={`text-left rounded-xl p-4 border transition-colors ${
                        active
                          ? 'bg-[#14532D] border-[#14532D] text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-[#D97706]'
                      }`}
                    >
                      <div className={`text-xs font-medium ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                        {f.label}
                      </div>
                      <div className="font-mono text-2xl font-bold mt-1">{f.count}</div>
                    </button>
                  );
                })}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="text-sm font-bold">
                    {historyFilter === 'all'
                      ? `All Shop Orders (${filteredHistoryOrders.length})`
                      : `${historyFilter.charAt(0).toUpperCase() + historyFilter.slice(1)} Orders (${filteredHistoryOrders.length})`}
                  </h2>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={e => setHistorySearch(e.target.value)}
                      placeholder="Search token, customer, dish..."
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg w-60"
                    />
                  </div>
                </div>

                {filteredHistoryOrders.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    No orders match this status filter
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                          <th className="py-2.5 pr-4">Token</th>
                          <th className="py-2.5 pr-4">Customer</th>
                          <th className="py-2.5 pr-4">Items</th>
                          <th className="py-2.5 pr-4">Slot &amp; Time</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 pr-4">Payment</th>
                          <th className="py-2.5 pr-4">Total</th>
                          <th className="py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredHistoryOrders.map(ord => {
                          const isCancelled = ord.status === 'cancelled' || ord.status === 'no_show';
                          const statusClass =
                            ord.status === 'collected'
                              ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                              : ord.status === 'ready'
                              ? 'bg-[#CCFBF1] text-[#0D9488] border-[#99F6E4]'
                              : isCancelled
                              ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900'
                              : 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]';
                          return (
                            <tr key={ord.id} className="border-b border-slate-100 dark:border-slate-800">
                              <td className="py-3 pr-4 font-mono font-bold whitespace-nowrap">{ord.tokenCode}</td>
                              <td className="py-3 pr-4 whitespace-nowrap">{ord.studentName}</td>
                              <td className="py-3 pr-4">
                                {ord.items.map(i => `${i.qty}× ${i.name}`).join(', ')}
                              </td>
                              <td className="py-3 pr-4 font-mono text-slate-500 whitespace-nowrap">
                                <div>{ord.slotLabel}</div>
                                <div className="text-[10px]">
                                  {new Date(ord.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </td>
                              <td className="py-3 pr-4 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold uppercase ${statusClass}`}>
                                  {ord.status === 'collected' ? 'done' : ord.status.replace('_', ' ')}
                                </span>
                              </td>
                              <td className="py-3 pr-4 font-mono text-[11px] whitespace-nowrap">
                                {ord.paymentMethod} · {ord.paymentStatus}
                              </td>
                              <td className="py-3 pr-4 font-mono font-bold whitespace-nowrap">₹{ord.total}</td>
                              <td className="py-3 text-right whitespace-nowrap">
                                {(ord.status === 'scheduled' || ord.status === 'queued') && (
                                  <button
                                    type="button"
                                    onClick={() => updateStatus(ord.id, 'preparing')}
                                    className="px-2.5 py-1 rounded bg-[#14532D] text-white text-[11px] font-semibold"
                                  >
                                    Start Prep
                                  </button>
                                )}
                                {ord.status === 'preparing' && (
                                  <button
                                    type="button"
                                    onClick={() => updateStatus(ord.id, 'ready')}
                                    className="px-2.5 py-1 rounded bg-[#0D9488] text-white text-[11px] font-semibold"
                                  >
                                    Mark Ready
                                  </button>
                                )}
                                {ord.status === 'ready' && (
                                  <button
                                    type="button"
                                    onClick={() => updateStatus(ord.id, 'collected')}
                                    className="px-2.5 py-1 rounded bg-[#14532D] text-white text-[11px] font-semibold"
                                  >
                                    Handed Over
                                  </button>
                                )}
                                {(ord.status === 'collected' || isCancelled) && (
                                  <span className="text-[11px] text-slate-400 font-mono">—</span>
                                )}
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
          ) : tab === 'verify' ? (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-[#99F6E4] dark:border-teal-900 rounded-2xl p-6">
                <h2 className="text-base font-bold mb-3">QR &amp; Token Verification</h2>
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    verifyCode(qrInput);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={qrInput}
                    onChange={e => setQrInput(e.target.value)}
                    placeholder="Token code (e.g. QC-403) or QR JSON"
                    className="flex-1 px-3.5 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg focus:outline-none focus:border-[#0D9488]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold shrink-0"
                  >
                    Verify
                  </button>
                </form>

                {verifyMsg && (
                  <div className={`mt-4 p-3 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                    verifyMsg.ok ? 'bg-[#CCFBF1] border-[#99F6E4] text-[#0D9488]' : 'bg-red-50 border-red-200 text-red-700'
                  }`}>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{verifyMsg.text}</span>
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <h3 className="text-sm font-bold mb-3">Ready for Pickup ({readyOrders.length})</h3>
                {readyOrders.length === 0 ? (
                  <div className="text-xs text-slate-500">No ready orders</div>
                ) : (
                  <div className="space-y-2.5">
                    {readyOrders.map(ord => (
                      <div key={ord.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-mono text-sm font-bold">
                            {ord.tokenCode} · <span className="text-slate-500 font-normal">{ord.qrToken}</span>
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300">
                            {ord.studentName} · {ord.items.map(i => `${i.qty}× ${i.name}`).join(', ')}
                          </div>
                        </div>
                        <button
                          onClick={() => verifyCode(ord.qrToken)}
                          className="px-3 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
                        >
                          Confirm Pickup
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'menu' ? (
            <div className="max-w-6xl mx-auto space-y-6">
              {economy && economy.adjustmentPct !== 0 && (
                <div className="bg-[#FEF3C7]/70 dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-[#92400E] dark:text-amber-200">
                    <Coins className="w-4 h-4 text-[#D97706] shrink-0" />
                    <span>
                      Admin Daily Economy Active: {economy.regimeLabel} ({economy.adjustmentPct >= 0 ? `+${economy.adjustmentPct}%` : `${economy.adjustmentPct}%`}). Menu prices below reflect automatic daily adjustment.
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#B45309] dark:text-amber-300">{economy.dateLabel}</span>
                </div>
              )}

              {/* Create Food Item + Optional Image Upload */}
              <form onSubmit={createMenuItem} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-bold">Add Food Item</h2>
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    placeholder="Dish name"
                    className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  />
                  <select
                    value={newCat}
                    onChange={e => setNewCat(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  >
                    <option>Breakfast</option>
                    <option>Lunch</option>
                    <option>Dinner</option>
                    <option>Bowls &amp; Meals</option>
                    <option>Wraps &amp; Rolls</option>
                    <option>Snacks</option>
                    <option>Beverages</option>
                  </select>
                  <input
                    type="number"
                    required
                    min={1}
                    value={newPrice}
                    onChange={e => setNewPrice(e.target.value)}
                    placeholder="Base Price ₹"
                    className="px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newPrep}
                    onChange={e => setNewPrep(e.target.value)}
                    placeholder="Prep (min)"
                    className="px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newStock}
                    onChange={e => setNewStock(e.target.value)}
                    placeholder="Stock"
                    className="px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <input
                    type="text"
                    value={newDesc}
                    onChange={e => setNewDesc(e.target.value)}
                    placeholder="Short description (optional)"
                    className="sm:col-span-5 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                  />
                  <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                    <input
                      type="checkbox"
                      checked={newIsVeg}
                      onChange={e => setNewIsVeg(e.target.checked)}
                      className="accent-[#15803D]"
                    />
                    <span>Veg Dish</span>
                  </label>
                  <label className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <ImagePlus className="w-3.5 h-3.5 text-[#14532D]" />
                    <span>{newImageUrl ? 'Change Image' : 'Upload Image (Optional)'}</span>
                    <input type="file" accept="image/*" onChange={handleNewImageFile} className="hidden" />
                  </label>
                  <button
                    type="submit"
                    disabled={savingMenu}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Dish
                  </button>
                </div>

                {newImageUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <img src={newImageUrl} alt="Upload preview" className="w-16 h-12 rounded-lg object-cover border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => setNewImageUrl('')}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Remove image
                    </button>
                  </div>
                )}
              </form>

              {/* Menu List (Full CRUD) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <h2 className="text-sm font-bold mb-3">Shop Menu ({menuItems.length})</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                        <th className="py-2.5 pr-4">Dish</th>
                        <th className="py-2.5 pr-4">Category</th>
                        <th className="py-2.5 pr-4">Price</th>
                        <th className="py-2.5 pr-4">Stock</th>
                        <th className="py-2.5 pr-4">AI Demand</th>
                        <th className="py-2.5 pr-4">Wastage</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {menuItems.map(item => {
                        const wf = wastage.find(w => w.itemId === item.id);
                        const hasEconomyDiff = typeof item.basePrice === 'number' && item.basePrice > 0 && item.basePrice !== item.price;
                        return (
                          <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800">
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  className="w-11 h-9 rounded-md object-cover bg-slate-100 shrink-0"
                                />
                                <div>
                                  <div className="font-semibold">{item.name}</div>
                                  <div className="text-[11px] text-slate-500 font-mono">
                                    {item.isVeg ? 'Veg' : 'Non-Veg'} · {item.basePrepMinutes}m
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 pr-4">
                              <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] font-semibold">
                                {item.category}
                              </span>
                            </td>
                            <td className="py-3 pr-4 font-mono">
                              <span className="font-bold">₹{item.price}</span>
                              {hasEconomyDiff && (
                                <span className="ml-1.5 text-[10px] line-through text-slate-400">
                                  ₹{item.basePrice}
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-4 font-mono">
                              <div className="flex items-center gap-1.5">
                                <span>{item.stock}</span>
                                <button
                                  onClick={() => updateMenuItem(item.id, { stock: item.stock + 10 })}
                                  className="px-1.5 py-0.5 rounded bg-[#DCFCE7] text-[#14532D] text-[10px] font-bold"
                                >
                                  +10
                                </button>
                              </div>
                            </td>
                            <td className="py-3 pr-4 font-mono text-[#15803D] font-semibold">
                              {wf ? `${wf.predictedRemainingDemand}` : '—'}
                            </td>
                            <td className="py-3 pr-4">
                              {wf && (
                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                                  wf.stockStatus === 'Low Stock Risk'
                                    ? 'bg-red-50 text-red-700'
                                    : wf.stockStatus === 'Surplus Wastage Risk'
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : 'bg-[#CCFBF1] text-[#0D9488]'
                                }`}>
                                  {wf.stockStatus}
                                </span>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => updateMenuItem(item.id, { available: !item.available })}
                                  className={`px-2 py-1 rounded text-[11px] font-semibold ${
                                    item.available ? 'bg-[#15803D] text-white' : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {item.available ? 'Active' : 'Hidden'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  title="Edit item"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteMenuItem(item.id)}
                                  className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50"
                                  title="Delete item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Raw Ingredients */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <h2 className="text-sm font-bold mb-3">Ingredients</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {inventory.map(inv => {
                    const low = inv.currentStock <= inv.reorderThreshold;
                    return (
                      <div key={inv.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold">{inv.ingredient}</div>
                          <div className={`font-mono text-xs mt-0.5 ${low ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
                            {inv.currentStock} {inv.unit} {low ? '(Low)' : ''}
                          </div>
                        </div>
                        <button
                          onClick={() => restockIngredient(inv.id, inv.currentStock)}
                          className="px-2.5 py-1 rounded bg-[#14532D] text-white text-[11px] font-semibold"
                        >
                          +10 {inv.unit}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Shop Analytics KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                  <div className="text-xs text-slate-500">Shop Revenue</div>
                  <div className="font-mono tabular-nums text-2xl font-bold mt-1">₹{revenue}</div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    {shopAnalytics.totalOrders} valid orders
                  </div>
                </div>

                <div className="lg:col-span-2 bg-[#FEF3C7]/70 dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-[#B45309] dark:text-amber-300 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>Highest Ordered Food ({vendor?.name || 'Shop'})</span>
                  </div>
                  <div className="text-base font-bold text-[#92400E] dark:text-amber-200 mt-1 truncate">
                    {shopAnalytics.favoriteOrTopDish ? shopAnalytics.favoriteOrTopDish.name : 'No dishes ordered yet'}
                  </div>
                  <div className="text-[11px] text-[#92400E]/90 dark:text-amber-300/90 mt-1 font-mono tabular-nums">
                    {shopAnalytics.favoriteOrTopDish
                      ? `${shopAnalytics.favoriteOrTopDish.totalQty} units sold · ₹${shopAnalytics.favoriteOrTopDish.totalAmount} · ${shopAnalytics.favoriteOrTopDish.ordersCount} orders`
                      : 'Awaiting first shop order'}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-4">
                  <div className="text-xs font-medium text-[#15803D] dark:text-emerald-400 flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5" />
                    <span>Highest Shop Order</span>
                  </div>
                  <div className="font-mono tabular-nums text-xl font-bold text-[#14532D] dark:text-emerald-300 mt-1">
                    {shopAnalytics.highestOrder ? `₹${shopAnalytics.highestOrder.total}` : '₹0'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 truncate">
                    {shopAnalytics.highestOrder
                      ? `${shopAnalytics.highestOrder.tokenCode} · ${shopAnalytics.highestOrder.studentName}`
                      : '—'}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                  <div className="text-xs text-slate-500">Pickups Done</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#0D9488] mt-1">{collectedCount}</div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    Avg prep {vendor?.avgPrepMins}m
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                  <div className="text-xs text-slate-500">No-Shows</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-red-600 mt-1">{noShowCount}</div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    Cancelled {cancelledOrders.length}
                  </div>
                </div>
              </div>

              {/* Meal Category Cards */}
              <section>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Shop Meal Category Performance &amp; Highest Orders
                  </h2>
                  <span className="text-xs text-slate-500">
                    Breakfast · Lunch · Dinner · Beverages ({vendor?.name})
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {shopAnalytics.mealBreakdown.map(mb => (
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
                            {mb.totalUnits} units · ₹{mb.totalAmount}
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
                                {mb.highestOrder.studentName} · {mb.highestOrder.itemsSummary}
                              </div>
                            </>
                          ) : (
                            <div className="text-xs text-slate-400 mt-1">No {mb.bucket.toLowerCase()} orders yet</div>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Highest Dish</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[155px]">
                          {mb.highestItem ? `${mb.highestItem.name} (${mb.highestItem.totalQty}×)` : '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Charts Row 1 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="text-sm font-bold">Highest Ordered Foods in Shop (Units Sold)</h2>
                    {shopAnalytics.favoriteOrTopDish && (
                      <span className="text-xs font-semibold text-[#D97706]">
                        #1: {shopAnalytics.favoriteOrTopDish.name} ({shopAnalytics.favoriteOrTopDish.totalQty}×)
                      </span>
                    )}
                  </div>
                  <div className="h-64">
                    <Bar
                      data={{
                        labels: shopAnalytics.dishBreakdown.slice(0, 8).map(d => d.name),
                        datasets: [
                          {
                            label: 'Units Ordered',
                            data: shopAnalytics.dishBreakdown.slice(0, 8).map(d => d.totalQty),
                            backgroundColor: shopAnalytics.dishBreakdown
                              .slice(0, 8)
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

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                  <h2 className="text-sm font-bold mb-3">
                    Breakfast, Lunch, Dinner &amp; Beverages · Highest Order vs Shop Revenue (₹)
                  </h2>
                  <div className="h-64">
                    <Bar
                      data={{
                        labels: shopAnalytics.mealBreakdown.map(m => m.bucket),
                        datasets: [
                          {
                            label: 'Highest Single Order (₹)',
                            data: shopAnalytics.mealBreakdown.map(m => m.highestOrder?.total ?? 0),
                            backgroundColor: '#D97706',
                            borderRadius: 6,
                          },
                          {
                            label: 'Category Revenue (₹)',
                            data: shopAnalytics.mealBreakdown.map(m => m.totalAmount),
                            backgroundColor: '#14532D',
                            borderRadius: 6,
                          },
                        ],
                      }}
                      options={{ responsive: true, maintainAspectRatio: false }}
                    />
                  </div>
                </div>
              </div>

              {/* Charts Row 2 */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                  <h2 className="text-sm font-bold mb-3">Shop Orders &amp; Highest Value (₹)</h2>
                  <div className="h-56">
                    <Bar
                      data={{
                        labels: shopAnalytics.orderTrend.map(o =>
                          o.isHighest ? `${o.tokenCode} (Top)` : o.tokenCode
                        ),
                        datasets: [
                          {
                            label: 'Order Total (₹)',
                            data: shopAnalytics.orderTrend.map(o => o.total),
                            backgroundColor: shopAnalytics.orderTrend.map(o =>
                              o.isHighest ? '#D97706' : '#0D9488'
                            ),
                            borderRadius: 5,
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
                  <h2 className="text-sm font-bold mb-3">Units Ordered by Meal Category</h2>
                  <div className="h-56">
                    <Doughnut
                      data={{
                        labels: shopAnalytics.mealBreakdown.map(m => m.bucket),
                        datasets: [
                          {
                            data: shopAnalytics.mealBreakdown.map(m => m.totalUnits),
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

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                  <h2 className="text-sm font-bold mb-3">Predicted vs Actual Prep (min)</h2>
                  <div className="h-56">
                    <Bar
                      data={{
                        labels: orders.slice(0, 8).map(o => o.tokenCode),
                        datasets: [
                          {
                            label: 'Predicted (m)',
                            data: orders.slice(0, 8).map(o => o.predictedPrepMinutes),
                            backgroundColor: '#15803D',
                          },
                          {
                            label: 'Actual (m)',
                            data: orders.slice(0, 8).map(o => o.actualPrepMinutes ?? o.predictedPrepMinutes),
                            backgroundColor: '#0D9488',
                          },
                        ],
                      }}
                      options={{ responsive: true, maintainAspectRatio: false }}
                    />
                  </div>
                </div>
              </div>

              {/* Ranked Ordered Foods Ledger */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <h2 className="text-sm font-bold mb-3">
                  Shop Dish Popularity &amp; Revenue Breakdown ({shopAnalytics.dishBreakdown.length})
                </h2>
                {shopAnalytics.dishBreakdown.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4">No orders placed at this shop yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                          <th className="py-2 pr-4">Rank</th>
                          <th className="py-2 pr-4">Food Item</th>
                          <th className="py-2 pr-4">Meal Category</th>
                          <th className="py-2 pr-4">Units Ordered</th>
                          <th className="py-2 pr-4">Orders</th>
                          <th className="py-2 text-right">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shopAnalytics.dishBreakdown.map((d, idx) => (
                          <tr
                            key={d.name}
                            className={`border-b border-slate-100 dark:border-slate-800 ${
                              idx === 0 ? 'bg-[#FEF3C7]/45 dark:bg-amber-950/25' : ''
                            }`}
                          >
                            <td className="py-2.5 pr-4 font-mono tabular-nums font-bold">
                              #{idx + 1}
                              {idx === 0 && (
                                <span className="ml-2 text-[10px] font-sans font-bold text-[#B45309] dark:text-amber-300">
                                  Top Ordered
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pr-4 font-semibold">{d.name}</td>
                            <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">{d.mealBucket}</td>
                            <td className="py-2.5 pr-4 font-mono tabular-nums font-bold">{d.totalQty}</td>
                            <td className="py-2.5 pr-4 font-mono tabular-nums">{d.ordersCount}</td>
                            <td className="py-2.5 text-right font-mono tabular-nums font-bold text-[#15803D] dark:text-emerald-400">
                              ₹{d.totalAmount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {insights && (
                <div className="bg-[#DCFCE7]/55 dark:bg-emerald-950/25 border border-[#BBF7D0] dark:border-emerald-900 rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-[#15803D]" />
                    <h2 className="text-sm font-bold text-[#14532D] dark:text-emerald-300">AI Insights</h2>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mb-2">{insights.summary}</p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {insights.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </main>
        <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>QuickCrave · Vendor Kitchen Portal</span>
          <span>{vendor?.name || 'Shop Console'} · 1 Account = 1 Shop</span>
        </footer>
      </div>

      {/* Edit Dish Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={saveEditItem} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Edit {editingItem.name}</h3>
              <button type="button" onClick={() => setEditingItem(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Dish Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={editCat}
                  onChange={e => setEditCat(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                >
                  <option>Breakfast</option>
                  <option>Lunch</option>
                  <option>Dinner</option>
                  <option>Bowls &amp; Meals</option>
                  <option>Wraps &amp; Rolls</option>
                  <option>Snacks</option>
                  <option>Beverages</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <input
                type="text"
                value={editDesc}
                onChange={e => setEditDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={editPrice}
                  onChange={e => setEditPrice(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Prep (m)</label>
                <input
                  type="number"
                  min={1}
                  value={editPrep}
                  onChange={e => setEditPrep(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Stock</label>
                <input
                  type="number"
                  min={0}
                  value={editStock}
                  onChange={e => setEditStock(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={editIsVeg}
                  onChange={e => setEditIsVeg(e.target.checked)}
                  className="accent-[#15803D]"
                />
                <span>Veg Dish</span>
              </label>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 text-[#14532D]" />
                <span>Replace Image</span>
                <input type="file" accept="image/*" onChange={handleEditImageFile} className="hidden" />
              </label>
            </div>

            {editImageUrl && (
              <img src={editImageUrl} alt="Dish preview" className="w-24 h-16 rounded-lg object-cover border border-slate-200" />
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMenu}
                className="px-4 py-2 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
