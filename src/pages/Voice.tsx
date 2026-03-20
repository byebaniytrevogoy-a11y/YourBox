import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../App';
import { getStoredOrdersByPhone, getOrders, issueOrder, addOrder, getFreeCells, getSettings } from '../store';
import { Mic, MicOff, Volume2, Search, PackageOpen, PackagePlus, AlertCircle } from 'lucide-react';
import type { Order } from '../types';

const speak = (text: string) => {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ru-RU'; u.rate = 1;
  window.speechSynthesis.speak(u);
};

export default function Voice() {
  const { user } = useAuth();
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [status, setStatus] = useState('');
  const [results, setResults] = useState<Order[]>([]);
  const [, setMode] = useState<'search' | 'issue' | 'receive' | 'idle'>('idle');
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [wakeWordActive, setWakeWordActive] = useState(false);
  const recognitionRef = useRef<any>(null);
  const wakeRef = useRef<any>(null);

  const startListening = useCallback((onResult: (text: string) => void) => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setStatus('Распознавание речи не поддерживается браузером'); return; }
    const rec = new SR();
    rec.lang = 'ru-RU'; rec.continuous = false; rec.interimResults = false;
    rec.onresult = (e: any) => { const t = e.results[0][0].transcript; setTranscript(t); onResult(t); };
    rec.onerror = () => { setListening(false); setStatus('Ошибка распознавания'); };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }, []);

  const extractPhone = (text: string): string | null => {
    const digits = text.replace(/\D/g, '');
    if (digits.length >= 10) return digits.slice(-10);
    return null;
  };

  const handleSearchVoice = () => {
    setStatus('Говорите номер телефона...');
    speak('Назовите номер телефона клиента');
    setTimeout(() => {
      startListening((text) => {
        const phone = extractPhone(text);
        if (!phone) { setStatus(`Не удалось распознать номер: "${text}"`); speak('Не удалось распознать номер телефона'); return; }
        if (phone.length !== 10) { setStatus(`Номер должен содержать 10 цифр: "${phone}"`); speak('Номер телефона должен содержать 10 цифр'); return; }
        setStatus(`Распознан телефон: ${phone}`);
        const orders = getStoredOrdersByPhone(phone);
        setResults(orders);
        if (orders.length === 0) { speak('Заказов по данному номеру не найдено'); setStatus(`Заказов не найдено для ${phone}`); }
        else if (orders.length === 1) {
          const o = orders[0];
          speak(`Найден заказ номер ${o.orderNumber}. Стеллаж ${o.cell.shelfNumber}, ячейка ${o.cell.cellNumber}`);
          setStatus(`Найден 1 заказ: #${o.orderNumber} → С${o.cell.shelfNumber}-Я${o.cell.cellNumber}`);
          setMode('issue');
        } else {
          speak(`Найдено ${orders.length} заказов`);
          setMode('issue');
        }
      });
    }, 1500);
  };

  const handleIssueVoice = (order: Order) => {
    speak(`Выдать заказ ${order.orderNumber}? Скажите да для подтверждения`);
    setPendingAction(order.id);
    setStatus('Ожидание подтверждения выдачи...');
    setTimeout(() => {
      startListening((text) => {
        const lower = text.toLowerCase();
        if (lower.includes('да') || lower.includes('подтвержд') || lower.includes('выдать')) {
          const issued = issueOrder(order.id, user!.id, order.phoneNumber);
          if (issued) {
            speak('Заказ выдан успешно');
            setStatus(`Заказ #${order.orderNumber} выдан!`);
            setResults(results.filter(r => r.id !== order.id));
          }
        } else {
          speak('Выдача отменена');
          setStatus('Выдача отменена');
        }
        setPendingAction(null);
      });
    }, 2000);
  };

  const handleReceiveVoice = () => {
    speak('Назовите номер заказа');
    setStatus('Говорите номер заказа...');
    setTimeout(() => {
      startListening((text) => {
        const orderNum = text.replace(/\s/g, '').replace(/номер/gi, '');
        setTranscript(orderNum);
        const existing = getOrders().find(o => o.orderNumber === orderNum);
        if (existing) {
          speak(`Заказ ${orderNum} уже на складе`);
          setStatus(`Заказ ${orderNum} уже существует на складе`);
        } else {
          speak(`Заказ ${orderNum} не найден. Зарегистрировать новый? Скажите да`);
          setStatus(`Заказ ${orderNum} не найден. Ожидание подтверждения регистрации...`);
          setTimeout(() => {
            startListening((confirmText) => {
              if (confirmText.toLowerCase().includes('да')) {
                const free = getFreeCells();
                if (free.length === 0) { speak('Нет свободных ячеек на складе'); setStatus('Нет свободных ячеек'); return; }
                const cell = free[0];
                const settings = getSettings();
                const deadline = new Date();
                deadline.setDate(deadline.getDate() + settings.defaultStorageDays);
                try {
                  addOrder({
                    orderNumber: orderNum,
                    phoneNumber: '',
                    cell,
                    storageDeadline: deadline.toISOString(),
                    receivedAt: new Date().toISOString(),
                    receivedBy: user!.id,
                    isSmall: false,
                    status: 'stored',
                  });
                  speak(`Заказ зарегистрирован. Стеллаж ${cell.shelfNumber}, ячейка ${cell.cellNumber}`);
                  setStatus(`Заказ ${orderNum} → С${cell.shelfNumber}-Я${cell.cellNumber}`);
                } catch (e: any) {
                  speak('Заказ с таким номером уже существует');
                  setStatus(e?.message || 'Ошибка регистрации заказа');
                }
              } else {
                speak('Регистрация отменена');
                setStatus('Регистрация отменена');
              }
            });
          }, 2500);
        }
      });
    }, 1500);
  };

  // Wake word listener
  useEffect(() => {
    if (!wakeWordActive) { if (wakeRef.current) { wakeRef.current.stop(); wakeRef.current = null; } return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const startWake = () => {
      const rec = new SR();
      rec.lang = 'ru-RU'; rec.continuous = true; rec.interimResults = true;
      rec.onresult = (e: any) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript.toLowerCase();
          if (t.includes('алиса') || t.includes('yourbox') || t.includes('бокс')) {
            rec.stop();
            setWakeWordActive(false);
            setStatus('Ключевое слово распознано! Говорите номер телефона...');
            handleSearchVoice();
            return;
          }
        }
      };
      rec.onerror = () => { if (wakeWordActive) setTimeout(startWake, 500); };
      rec.onend = () => { if (wakeWordActive) setTimeout(startWake, 300); };
      wakeRef.current = rec;
      rec.start();
    };
    startWake();
    return () => { if (wakeRef.current) { try { wakeRef.current.stop(); } catch {} } };
  }, [wakeWordActive]);

  return (
    <div className="space-y-6 animate-fadeIn">
      <h1 className="text-2xl font-bold text-slate-800">Голосовое управление</h1>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <button onClick={handleSearchVoice} disabled={listening}
          className="p-6 bg-white rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-all text-center group disabled:opacity-50">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-indigo-50 flex items-center justify-center group-hover:bg-indigo-100 transition-colors">
            <Search size={24} className="text-indigo-500" />
          </div>
          <div className="font-medium text-slate-800 text-sm">Найти заказ</div>
          <div className="text-xs text-slate-400 mt-1">По номеру телефона</div>
        </button>

        <button onClick={() => { setMode('issue'); handleSearchVoice(); }} disabled={listening}
          className="p-6 bg-white rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-all text-center group disabled:opacity-50">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-emerald-50 flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
            <PackageOpen size={24} className="text-emerald-500" />
          </div>
          <div className="font-medium text-slate-800 text-sm">Выдать заказ</div>
          <div className="text-xs text-slate-400 mt-1">Голосовая выдача</div>
        </button>

        <button onClick={handleReceiveVoice} disabled={listening}
          className="p-6 bg-white rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-all text-center group disabled:opacity-50">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-50 flex items-center justify-center group-hover:bg-amber-100 transition-colors">
            <PackagePlus size={24} className="text-amber-500" />
          </div>
          <div className="font-medium text-slate-800 text-sm">Принять заказ</div>
          <div className="text-xs text-slate-400 mt-1">Голосовая приёмка</div>
        </button>

        <button onClick={() => setWakeWordActive(!wakeWordActive)}
          className={`p-6 rounded-2xl shadow-sm border transition-all text-center group ${wakeWordActive ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-100 hover:shadow-md'}`}>
          <div className={`w-14 h-14 mx-auto mb-3 rounded-2xl flex items-center justify-center transition-colors ${wakeWordActive ? 'bg-rose-100 animate-pulse-slow' : 'bg-purple-50 group-hover:bg-purple-100'}`}>
            {wakeWordActive ? <MicOff size={24} className="text-rose-500" /> : <Mic size={24} className="text-purple-500" />}
          </div>
          <div className="font-medium text-slate-800 text-sm">{wakeWordActive ? 'Остановить' : 'Ключевое слово'}</div>
          <div className="text-xs text-slate-400 mt-1">{wakeWordActive ? 'Слушаю «Алиса»...' : 'Активация: «Алиса»'}</div>
        </button>
      </div>

      {(status || listening) && (
        <div className={`p-4 rounded-2xl flex items-center gap-3 ${listening ? 'bg-indigo-50 border border-indigo-200' : 'bg-slate-50 border border-slate-200'}`}>
          {listening ? <Mic size={20} className="text-indigo-500 animate-pulse" /> : <Volume2 size={20} className="text-slate-500" />}
          <div>
            <div className="text-sm font-medium text-slate-800">{listening ? 'Слушаю...' : 'Статус'}</div>
            <div className="text-sm text-slate-600">{status}</div>
            {transcript && <div className="text-xs text-slate-400 mt-1">Распознано: «{transcript}»</div>}
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-4">Найденные заказы ({results.length})</h3>
          <div className="space-y-3">
            {results.map(o => (
              <div key={o.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <div className="font-semibold text-slate-800">#{o.orderNumber}</div>
                  <div className="text-sm text-slate-500">Стеллаж №{o.cell.shelfNumber}, Ячейка №{o.cell.cellNumber}</div>
                </div>
                <button onClick={() => handleIssueVoice(o)} disabled={listening || pendingAction === o.id}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 disabled:opacity-50 transition-colors">
                  <PackageOpen size={16} />{pendingAction === o.id ? 'Ожидание...' : 'Выдать голосом'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200">
        <h3 className="font-medium text-slate-700 mb-3 flex items-center gap-2"><AlertCircle size={16} />Голосовые команды</h3>
        <div className="grid md:grid-cols-2 gap-3 text-sm text-slate-600">
          <div className="p-3 bg-white rounded-lg border border-slate-100">🔍 <b>«Найти заказ»</b> — поиск по телефону с озвучкой ячейки</div>
          <div className="p-3 bg-white rounded-lg border border-slate-100">📦 <b>«Выдать заказ»</b> — выдача с голосовым подтверждением</div>
          <div className="p-3 bg-white rounded-lg border border-slate-100">📥 <b>«Принять заказ»</b> — приёмка с авто-назначением ячейки</div>
          <div className="p-3 bg-white rounded-lg border border-slate-100">🗣️ <b>«Алиса»</b> — ключевое слово для активации</div>
        </div>
      </div>
    </div>
  );
}
