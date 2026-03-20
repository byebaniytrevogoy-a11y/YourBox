import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { HashRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { User } from './types';
import { initStore, getUser, getUserByLogin, checkExpiringNotifications, shouldSuggestRedistribution, getRatings } from './store';
import { isServerAvailable, loadDataFromServer } from './services/api';
import { LayoutDashboard, PackageOpen, PackagePlus, Warehouse, BarChart3, Mic, Bot, Users, LogOut, Monitor, Menu, Bell, AlertTriangle, Server } from 'lucide-react';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import WarehousePage from './pages/WarehousePage';
import Reception from './pages/Reception';
import Issue from './pages/Issue';
import Reports from './pages/Reports';
import Admin from './pages/Admin';
import Voice from './pages/Voice';
import Kiosk from './pages/Kiosk';
import BotPage from './pages/BotPage';

interface AuthCtx { user: User | null; login: (u: string, p: string) => boolean; logout: () => void; }
const AuthContext = createContext<AuthCtx>({ user: null, login: () => false, logout: () => {} });
export const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const id = localStorage.getItem('currentUserId');
    return id ? getUser(id) || null : null;
  });
  const login = (u: string, p: string) => {
    const found = getUserByLogin(u, p);
    if (found) { setUser(found); localStorage.setItem('currentUserId', found.id); return true; }
    return false;
  };
  const logout = () => { setUser(null); localStorage.removeItem('currentUserId'); };
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Дашборд', roles: ['admin', 'employee'] },
  { to: '/reception', icon: PackagePlus, label: 'Приём заказов', roles: ['admin', 'employee'] },
  { to: '/issue', icon: PackageOpen, label: 'Выдача заказов', roles: ['admin', 'employee'] },
  { to: '/warehouse', icon: Warehouse, label: 'Склад', roles: ['admin'] },
  { to: '/reports', icon: BarChart3, label: 'Отчёты', roles: ['admin', 'employee'] },
  { to: '/voice', icon: Mic, label: 'Голосовое управление', roles: ['admin', 'employee'] },
  { to: '/bot', icon: Bot, label: 'Telegram бот', roles: ['admin', 'employee'] },
  { to: '/admin', icon: Users, label: 'Администрирование', roles: ['admin'] },
  { to: '/kiosk', icon: Monitor, label: 'Режим киоска', roles: ['admin', 'employee'] },
];

function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alerts, setAlerts] = useState<string[]>([]);
  const [serverOnline, setServerOnline] = useState(false);

  useEffect(() => {
    checkExpiringNotifications();
    const a: string[] = [];
    if (shouldSuggestRedistribution()) a.push('Склад заполнен более чем на 80%. Рекомендуем перераспределить заказы.');
    const neg = getRatings().filter(r => r.isNegative && !r.seen);
    if (neg.length > 0) a.push(`Получено ${neg.length} негативных отзывов!`);
    setAlerts(a);
  }, [location]);

  useEffect(() => {
    isServerAvailable().then(setServerOnline);
  }, []);

  if (!user) return <Navigate to="/login" />;
  const filtered = navItems.filter(n => n.roles.includes(user.role));

  return (
    <div className="flex h-screen bg-slate-50">
      {sidebarOpen && <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-gradient-to-b from-indigo-950 via-indigo-900 to-purple-900 text-white flex flex-col transform transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-5 flex items-center gap-3 border-b border-white/10">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center font-bold text-lg shadow-lg">YB</div>
          <div><div className="font-bold text-lg tracking-wide">YourBox</div><div className="text-xs text-indigo-300">Система ПВЗ</div></div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {filtered.map(n => {
            const active = location.pathname === n.to || (n.to !== '/' && location.pathname.startsWith(n.to));
            return (
              <Link key={n.to} to={n.to} onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${active ? 'bg-white/15 text-white shadow-lg shadow-indigo-900/30' : 'text-indigo-200 hover:bg-white/10 hover:text-white'}`}>
                <n.icon size={18} />{n.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-white/10">
          {serverOnline && (
            <div className="flex items-center gap-2 text-xs text-emerald-400 mb-2">
              <Server size={12} />
              <span>Сервер подключён</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
          )}
          <div className="text-xs text-indigo-300 mb-1">{user.name}</div>
          <div className="text-xs text-indigo-400 mb-3">{user.role === 'admin' ? 'Администратор' : 'Сотрудник'}</div>
          <button onClick={() => { logout(); navigate('/login'); }} className="flex items-center gap-2 text-sm text-indigo-300 hover:text-white transition-colors"><LogOut size={16} />Выйти</button>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between no-print shadow-sm">
          <button className="lg:hidden p-2 rounded-lg hover:bg-slate-100" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
          <div className="text-lg font-semibold text-slate-800 hidden lg:block">
            {filtered.find(n => location.pathname === n.to || (n.to !== '/' && location.pathname.startsWith(n.to)))?.label || 'YourBox'}
          </div>
          <div className="flex items-center gap-3">
            {alerts.length > 0 && (
              <div className="relative group">
                <button className="p-2 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 animate-pulse-slow"><Bell size={18} /></button>
                <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-xl border p-3 hidden group-hover:block z-50">
                  {alerts.map((a, i) => (
                    <div key={i} className="flex items-start gap-2 p-2 text-sm text-amber-700 bg-amber-50 rounded-lg mb-1"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{a}</div>
                  ))}
                </div>
              </div>
            )}
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
              {user.name.charAt(0)}
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-4 lg:p-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/reception" element={<Reception />} />
            <Route path="/issue" element={<Issue />} />
            <Route path="/warehouse" element={user.role === 'admin' ? <WarehousePage /> : <Navigate to="/" />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/voice" element={<Voice />} />
            <Route path="/bot" element={<BotPage />} />
            <Route path="/admin" element={user.role === 'admin' ? <Admin /> : <Navigate to="/" />} />
            <Route path="/kiosk" element={<Kiosk />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    initStore();

    // Check if server is available
    isServerAvailable().then(async (available) => {
      if (available) {
        // Server is running - load data from server, don't start browser polling
        console.log('🟢 Server detected - bot runs on server 24/7');
        await loadDataFromServer();
      } else {
        // No server - start browser-based polling as fallback
        console.log('🟡 No server - starting browser-based bot polling');
        import('./services/telegram').then(tg => {
          tg.startPolling();
        });
      }
    });
  }, []);

  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/kiosk-public" element={<Kiosk />} />
          <Route path="/*" element={<Layout />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  );
}
