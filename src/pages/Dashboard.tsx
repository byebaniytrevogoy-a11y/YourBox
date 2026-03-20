import { useState, useEffect } from 'react';
import { getOccupancyReport, getOrders, getExpiredOrders, getExpiringOrders, getRatings, getNotifications, shouldSuggestRedistribution, getRedistributionSuggestions, applyRedistribution } from '../store';
import { isPollingActive, getAllTelegramUsers } from '../services/telegram';
import { isServerAvailable, getServerBotStatus } from '../services/api';
import { Package, PackageCheck, AlertTriangle, Clock, Star, TrendingUp, RefreshCw, Bell, Bot, Users, Server } from 'lucide-react';
import type { RedistributionSuggestion } from '../types';

export default function Dashboard() {
  const [, setTick] = useState(0);
  const [serverOnline, setServerOnline] = useState(false);
  const [serverTgUsers, setServerTgUsers] = useState(0);
  const refresh = () => setTick(t => t + 1);

  useEffect(() => {
    isServerAvailable().then(async (available) => {
      setServerOnline(available);
      if (available) {
        const status = await getServerBotStatus();
        if (status) setServerTgUsers(status.tgUsersCount);
      }
    });
  }, []);

  const occ = getOccupancyReport();
  const orders = getOrders();
  const stored = orders.filter(o => o.status === 'stored');
  const expired = getExpiredOrders();
  const expiring = getExpiringOrders();
  const ratings = getRatings();
  const negUnread = ratings.filter(r => r.isNegative && !r.seen);
  const needRedist = shouldSuggestRedistribution();
  const [suggestions, setSuggestions] = useState<RedistributionSuggestion[]>([]);
  const notifs = getNotifications().slice(-10).reverse();

  useEffect(() => { if (needRedist) setSuggestions(getRedistributionSuggestions()); }, [needRedist]);

  const handleApplyRedist = () => {
    applyRedistribution(suggestions);
    setSuggestions([]);
    refresh();
    alert('Заказы перераспределены!');
  };

  const stats = [
    { label: 'Всего ячеек', value: occ.total, icon: Package, color: 'from-indigo-500 to-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Занято', value: occ.occupied, icon: PackageCheck, color: 'from-emerald-500 to-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Свободно', value: occ.free, icon: TrendingUp, color: 'from-blue-500 to-blue-600', bg: 'bg-blue-50' },
    { label: 'На складе', value: stored.length, icon: Package, color: 'from-purple-500 to-purple-600', bg: 'bg-purple-50' },
    { label: 'Просрочено', value: expired.length, icon: AlertTriangle, color: 'from-rose-500 to-rose-600', bg: 'bg-rose-50' },
    { label: 'Истекает завтра', value: expiring.length, icon: Clock, color: 'from-amber-500 to-amber-600', bg: 'bg-amber-50' },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Панель управления</h1>
        <button onClick={refresh} className="p-2 rounded-lg hover:bg-slate-100 transition-colors text-slate-500"><RefreshCw size={18} /></button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map((s, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
            <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center mb-3`}>
              <s.icon size={18} className={`text-${s.color.includes('rose') ? 'rose' : s.color.includes('emerald') ? 'emerald' : s.color.includes('amber') ? 'amber' : s.color.includes('purple') ? 'purple' : s.color.includes('blue') ? 'blue' : 'indigo'}-500`} />
            </div>
            <div className="text-2xl font-bold text-slate-800">{s.value}</div>
            <div className="text-xs text-slate-500 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {occ.total > 0 && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-3">Заполненность склада</h3>
          <div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-500 ${occ.percentage >= 90 ? 'bg-gradient-to-r from-rose-500 to-rose-600' : occ.percentage >= 70 ? 'bg-gradient-to-r from-amber-400 to-amber-500' : 'bg-gradient-to-r from-emerald-400 to-emerald-500'}`} style={{ width: `${occ.percentage}%` }} />
          </div>
          <div className="text-sm text-slate-500 mt-2">{occ.percentage}% занято</div>
        </div>
      )}

      {needRedist && suggestions.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3"><AlertTriangle className="text-amber-600" size={20} /><h3 className="font-semibold text-amber-800">Рекомендация: перераспределите заказы</h3></div>
          <p className="text-sm text-amber-700 mb-3">Склад заполнен более чем на 80%. Предлагаем объединить небольшие заказы:</p>
          <div className="space-y-2 mb-4">
            {suggestions.map((sg, i) => (
              <div key={i} className="text-sm text-amber-800 bg-white/60 rounded-lg px-3 py-2">
                Заказ <b>{sg.orderNumber}</b>: С{sg.fromCell.shelfNumber}-Я{sg.fromCell.cellNumber} → С{sg.toCell.shelfNumber}-Я{sg.toCell.cellNumber}
              </div>
            ))}
          </div>
          <button onClick={handleApplyRedist} className="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 transition-colors">Применить перераспределение</button>
        </div>
      )}

      {negUnread.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-2"><Star className="text-rose-500" size={20} /><h3 className="font-semibold text-rose-800">Негативные отзывы ({negUnread.length})</h3></div>
          {negUnread.slice(0, 3).map(r => (
            <div key={r.id} className="text-sm text-rose-700 bg-white/60 rounded-lg px-3 py-2 mt-2">
              Заказ {r.orderNumber}: оценка {r.rating}/5 {r.review && `— "${r.review}"`}
            </div>
          ))}
        </div>
      )}

      {/* Bot status */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center gap-4">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${serverOnline || isPollingActive() ? 'bg-emerald-100' : 'bg-slate-100'}`}>
          {serverOnline ? <Server size={20} className="text-emerald-600" /> : <Bot size={20} className={isPollingActive() ? 'text-emerald-600' : 'text-slate-400'} />}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-slate-800">Telegram бот</span>
            {serverOnline ? (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Сервер 24/7
              </span>
            ) : (
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isPollingActive() ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                {isPollingActive() ? '● Браузер' : '○ Остановлен'}
              </span>
            )}
          </div>
          <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
            <Users size={12} /> {serverOnline ? serverTgUsers : getAllTelegramUsers().length} зарегистрированных пользователей
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><Bell size={18} className="text-indigo-500" />Последние уведомления бота</h3>
          {notifs.length === 0 ? <p className="text-sm text-slate-400">Нет уведомлений</p> : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {notifs.map(n => (
                <div key={n.id} className="text-sm p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${n.type === 'arrival' ? 'bg-emerald-100 text-emerald-700' : n.type === 'expiring' ? 'bg-amber-100 text-amber-700' : n.type === 'issued' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                      {n.type === 'arrival' ? 'Прибытие' : n.type === 'expiring' ? 'Истекает' : n.type === 'issued' ? 'Выдача' : 'Оценка'}
                    </span>
                    <span className="text-xs text-slate-400">{new Date(n.createdAt).toLocaleString('ru-RU')}</span>
                  </div>
                  <p className="text-slate-600">{n.message}</p>
                  <p className="text-xs text-slate-400 mt-1">📱 {n.phoneNumber}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><Clock size={18} className="text-indigo-500" />Последние заказы на складе</h3>
          {stored.length === 0 ? <p className="text-sm text-slate-400">Нет заказов на складе</p> : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {stored.slice(-10).reverse().map(o => {
                const daysLeft = Math.ceil((new Date(o.storageDeadline).getTime() - Date.now()) / 86400000);
                return (
                  <div key={o.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div>
                      <div className="font-medium text-sm text-slate-800">#{o.orderNumber}</div>
                      <div className="text-xs text-slate-400">С{o.cell.shelfNumber}-Я{o.cell.cellNumber} {o.isSmall && '📦'}</div>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${daysLeft < 0 ? 'bg-rose-100 text-rose-700' : daysLeft <= 1 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      {daysLeft < 0 ? 'Просрочен' : daysLeft === 0 ? 'Сегодня' : `${daysLeft} дн.`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
