import { useState, useEffect, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { getNotifications, getStoredOrdersByPhone } from '../store';
import {
  startPolling,
  stopPolling,
  isPollingActive,
  getAllTelegramUsers,
  sendMessage,
  getTelegramUserByPhone,
  getBotInfo,
  TelegramUser,
  BOT_USERNAME,
} from '../services/telegram';
import {
  isServerAvailable,
  getServerBotStatus,
  getServerBotUsers,
  serverSendMessage,
} from '../services/api';
import {
  Bot, Bell, ExternalLink, Search, Package, Users, Power, PowerOff,
  RefreshCw, Send, CheckCircle2, XCircle, Wifi, WifiOff, MessageSquare,
  Zap, Copy, Check, Server, Cloud, CloudOff,
} from 'lucide-react';

export default function BotPage() {
  const [phone, setPhone] = useState('');
  const [showOrders, setShowOrders] = useState(false);
  const [botUsername, setBotUsername] = useState(BOT_USERNAME);
  const [polling, setPolling] = useState(isPollingActive());
  const [tgUsers, setTgUsers] = useState<TelegramUser[]>([]);
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('');
  const [sendStatus, setSendStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [copied, setCopied] = useState(false);
  const [serverOnline, setServerOnline] = useState(false);
  const [serverStatus, setServerStatus] = useState<any>(null);
  const [serverUsers, setServerUsers] = useState<any[]>([]);

  const notifs = getNotifications();
  const customerOrders = phone ? getStoredOrdersByPhone(phone) : [];
  const botLink = `https://t.me/${botUsername}`;

  const checkServer = useCallback(async () => {
    const available = await isServerAvailable();
    setServerOnline(available);
    if (available) {
      const status = await getServerBotStatus();
      setServerStatus(status);
      if (status?.botUsername) setBotUsername(status.botUsername);
      const users = await getServerBotUsers();
      setServerUsers(users);
    } else {
      const botInfo = await getBotInfo();
      if (botInfo?.username) setBotUsername(botInfo.username);
      setTgUsers(getAllTelegramUsers());
    }
  }, []);

  useEffect(() => {
    checkServer();
    const interval = setInterval(() => {
      if (!serverOnline) {
        setTgUsers(getAllTelegramUsers());
        setPolling(isPollingActive());
      } else {
        checkServer();
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [checkServer, serverOnline]);

  const togglePolling = () => {
    if (serverOnline) return; // Server handles polling
    if (polling) {
      stopPolling();
    } else {
      startPolling();
    }
    setPolling(!polling);
  };

  const handleTestSend = async () => {
    if (!testPhone || !testMessage) return;
    setSendStatus('sending');

    let ok = false;
    if (serverOnline) {
      ok = await serverSendMessage(testPhone, testMessage);
    } else {
      const user = getTelegramUserByPhone(testPhone);
      if (user) {
        ok = await sendMessage(user.chatId, testMessage);
      }
    }

    setSendStatus(ok ? 'success' : 'error');
    setTimeout(() => setSendStatus('idle'), 3000);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(botLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const displayUsers = serverOnline ? serverUsers : tgUsers;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-slate-800">Telegram бот</h1>
        <div className="flex items-center gap-3">
          {/* Server status badge */}
          {serverOnline ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
              <Server size={14} />
              <span>Сервер 24/7</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
              <CloudOff size={14} />
              <span>Режим браузера</span>
            </div>
          )}

          {/* Polling control (only for browser mode) */}
          {!serverOnline && (
            <>
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${polling ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                {polling ? <Wifi size={14} /> : <WifiOff size={14} />}
                {polling ? 'Polling активен' : 'Polling остановлен'}
              </div>
              <button onClick={togglePolling}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all shadow-sm ${polling
                  ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                  : 'bg-emerald-500 text-white hover:bg-emerald-600'}`}>
                {polling ? <PowerOff size={16} /> : <Power size={16} />}
                {polling ? 'Остановить' : 'Запустить'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Server info banner */}
      {serverOnline && (
        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl p-4 border border-emerald-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
            <Cloud size={24} className="text-emerald-600" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-emerald-800">Бот работает на сервере 24/7</h3>
            <p className="text-sm text-emerald-600">
              Telegram бот запущен на сервере и обрабатывает сообщения постоянно, даже когда браузер закрыт.
              {serverStatus && ` Подключено пользователей: ${serverStatus.tgUsersCount}. Активных заказов: ${serverStatus.ordersCount}.`}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-emerald-500">Сервер онлайн</div>
            {serverStatus?.serverTime && (
              <div className="text-xs text-emerald-400 mt-1">
                {new Date(serverStatus.serverTime).toLocaleString('ru-RU')}
              </div>
            )}
          </div>
        </div>
      )}

      {!serverOnline && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl p-4 border border-amber-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center">
            <CloudOff size={24} className="text-amber-600" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-amber-800">Режим браузера</h3>
            <p className="text-sm text-amber-600">
              Бот работает только пока открыта эта вкладка. Для работы 24/7 запустите сервер командой: <code className="bg-amber-100 px-2 py-0.5 rounded font-mono text-xs">node server.js</code>
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Bot Info & QR */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 text-center">
          <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-200">
            <Bot size={40} className="text-white" />
          </div>

          <h3 className="text-xl font-bold text-slate-800">YourBox ПВЗ</h3>
          <p className="text-sm text-indigo-500 font-medium mb-1">@{botUsername}</p>

          <p className="text-sm text-slate-500 mb-6">Сканируйте QR-код или перейдите по ссылке для подключения к боту</p>

          <div className="inline-block p-5 bg-white rounded-2xl shadow-lg border border-slate-100 mb-4">
            <QRCodeSVG value={botLink} size={220} level="H"
              bgColor="#ffffff" fgColor="#1e1b4b"
              imageSettings={{ src: '', x: undefined, y: undefined, height: 0, width: 0, excavate: false }} />
          </div>

          <div className="mt-4 space-y-3">
            <a href={botLink} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg shadow-blue-200">
              <ExternalLink size={16} />Открыть @{botUsername}
            </a>
            <div>
              <button onClick={copyLink}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Скопировано!' : `t.me/${botUsername}`}
              </button>
            </div>
          </div>

          <div className="mt-6 text-left bg-gradient-to-br from-slate-50 to-indigo-50/50 rounded-xl p-5 border border-slate-100">
            <h4 className="font-semibold text-sm text-slate-700 mb-3 flex items-center gap-2">
              <Zap size={14} className="text-amber-500" /> Возможности бота:
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center text-xs shrink-0">📲</span>
                <span>Регистрация по номеру телефона (кнопка или текст)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-emerald-100 flex items-center justify-center text-xs shrink-0">📦</span>
                <span>Автоматическое уведомление о прибытии заказа</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-amber-100 flex items-center justify-center text-xs shrink-0">⏰</span>
                <span>Предупреждение за 1 день до конца срока хранения</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-green-100 flex items-center justify-center text-xs shrink-0">✅</span>
                <span>Уведомление о выдаче заказа</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-yellow-100 flex items-center justify-center text-xs shrink-0">⭐</span>
                <span>Оценка работы сотрудника (inline-кнопки 1-5)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-purple-100 flex items-center justify-center text-xs shrink-0">💬</span>
                <span>Текстовый и голосовой отзыв о работе ПВЗ</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-indigo-100 flex items-center justify-center text-xs shrink-0">📋</span>
                <span>Просмотр всех активных заказов одной командой</span>
              </li>
              {serverOnline && (
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-emerald-100 flex items-center justify-center text-xs shrink-0">🌐</span>
                  <span className="text-emerald-700 font-medium">Работает 24/7 на сервере!</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Registered Telegram Users */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Users size={18} className="text-indigo-500" />
              Зарегистрированные пользователи
              <span className="ml-auto bg-indigo-100 text-indigo-600 px-2.5 py-0.5 rounded-full text-xs font-bold">{displayUsers.length}</span>
              {serverOnline && <span className="bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full text-xs">сервер</span>}
            </h3>
            {displayUsers.length === 0 ? (
              <div className="text-center py-6">
                <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-slate-100 flex items-center justify-center">
                  <Users size={24} className="text-slate-300" />
                </div>
                <p className="text-slate-400 text-sm">Пока никто не зарегистрировался</p>
                <p className="text-slate-300 text-xs mt-1">Запустите бота и попросите клиентов отправить /start</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {displayUsers.map((u: any) => (
                  <div key={u.chatId} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-sm font-bold">
                      {(u.firstName || '?').charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-800 truncate">
                        {u.firstName || 'Пользователь'} {u.username ? `(@${u.username})` : ''}
                      </div>
                      <div className="text-xs text-slate-500">📱 {u.phoneNumber}</div>
                    </div>
                    <div className="text-xs text-slate-400">
                      {new Date(u.registeredAt).toLocaleDateString('ru-RU')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Test Send Message */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Send size={18} className="text-indigo-500" />Отправить сообщение клиенту
            </h3>
            <div className="space-y-3">
              <input type="tel" value={testPhone} onChange={e => setTestPhone(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Номер телефона клиента" />
              <textarea value={testMessage} onChange={e => setTestMessage(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                rows={3} placeholder="Текст сообщения..." />
              <div className="flex items-center gap-3">
                <button onClick={handleTestSend}
                  disabled={sendStatus === 'sending' || !testPhone || !testMessage}
                  className="flex items-center gap-2 px-4 py-2.5 bg-indigo-500 text-white rounded-xl text-sm font-medium hover:bg-indigo-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  {sendStatus === 'sending' ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                  Отправить
                </button>
                {sendStatus === 'success' && (
                  <span className="flex items-center gap-1 text-emerald-600 text-sm"><CheckCircle2 size={16} />Отправлено!</span>
                )}
                {sendStatus === 'error' && (
                  <span className="flex items-center gap-1 text-red-500 text-sm"><XCircle size={16} />Ошибка (клиент не зарегистрирован?)</span>
                )}
              </div>
            </div>
          </div>

          {/* Customer Orders Check */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Search size={18} className="text-indigo-500" />Проверка заказов клиента
            </h3>
            <div className="flex gap-3 mb-4">
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)}
                className="flex-1 px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Номер телефона клиента" />
              <button onClick={() => setShowOrders(true)}
                className="px-4 py-2.5 bg-indigo-500 text-white rounded-xl text-sm font-medium hover:bg-indigo-600 transition-colors">
                Проверить
              </button>
            </div>
            {showOrders && phone && (
              customerOrders.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-4">📭 Активных заказов не найдено</p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 mb-2 font-medium">Заказы на ПВЗ ({customerOrders.length}):</p>
                  {customerOrders.map(o => (
                    <div key={o.id} className="flex items-center gap-3 p-3 bg-blue-50 rounded-xl border border-blue-100">
                      <Package size={18} className="text-blue-500" />
                      <div>
                        <div className="text-sm font-medium text-slate-800">Заказ #{o.orderNumber}</div>
                        <div className="text-xs text-slate-500">
                          Хранение до: {new Date(o.storageDeadline).toLocaleDateString('ru-RU')} •
                          Ячейка: С{o.cell.shelfNumber}-Я{o.cell.cellNumber}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>

          {/* Notifications Log */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Bell size={18} className="text-indigo-500" />
              Журнал уведомлений
              <span className="ml-auto bg-slate-100 text-slate-500 px-2.5 py-0.5 rounded-full text-xs font-bold">{notifs.length}</span>
            </h3>
            {notifs.length === 0 ? (
              <div className="text-center py-6">
                <MessageSquare size={24} className="mx-auto text-slate-300 mb-2" />
                <p className="text-slate-400 text-sm">Уведомлений пока нет</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {[...notifs].reverse().slice(0, 20).map(n => (
                  <div key={n.id} className={`p-3 rounded-xl border text-sm ${
                    n.type === 'arrival' ? 'bg-blue-50 border-blue-100' :
                    n.type === 'expiring' ? 'bg-amber-50 border-amber-100' :
                    n.type === 'issued' ? 'bg-emerald-50 border-emerald-100' :
                    n.type === 'rate' ? 'bg-purple-50 border-purple-100' :
                    'bg-slate-50 border-slate-100'
                  }`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-slate-700">
                        {n.type === 'arrival' ? '📦 Прибытие' :
                         n.type === 'expiring' ? '⏰ Истечение' :
                         n.type === 'issued' ? '✅ Выдача' :
                         n.type === 'rate' ? '⭐ Оценка' : '📋 Уведомление'}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(n.createdAt).toLocaleString('ru-RU')}
                      </span>
                    </div>
                    <p className="text-slate-600 text-xs">{n.message}</p>
                    <p className="text-slate-400 text-xs mt-1">📱 {n.phoneNumber} • Заказ #{n.orderNumber}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
