import { useState, useRef } from 'react';
import { getStoredOrdersByPhone } from '../store';
import { Search, Package, Mic, MicOff, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Order } from '../types';

const speak = (text: string) => {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ru-RU'; u.rate = 1;
  window.speechSynthesis.speak(u);
};

export default function Kiosk() {
  const [phone, setPhone] = useState('');
  const [results, setResults] = useState<Order[]>([]);
  const [searched, setSearched] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<any>(null);

  const handleSearch = () => {
    if (!phone.trim()) return;
    const orders = getStoredOrdersByPhone(phone.trim());
    setResults(orders);
    setSearched(true);
    if (orders.length === 0) speak('Заказов не найдено');
    else speak(`Найдено ${orders.length} заказов`);
  };

  const handleVoiceInput = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert('Распознавание речи не поддерживается'); return; }
    const rec = new SR();
    rec.lang = 'ru-RU'; rec.continuous = false; rec.interimResults = false;
    rec.onresult = (e: any) => {
      const text = e.results[0][0].transcript;
      const digits = text.replace(/\D/g, '');
      if (digits.length >= 10) {
        const phoneNum = digits.slice(-10);
        setPhone(phoneNum);
        const orders = getStoredOrdersByPhone(phoneNum);
        setResults(orders);
        setSearched(true);
        if (orders.length === 0) speak('Заказов не найдено');
        else if (orders.length === 1) speak(`Найден заказ ${orders[0].orderNumber}. Стеллаж ${orders[0].cell.shelfNumber}, ячейка ${orders[0].cell.cellNumber}`);
        else speak(`Найдено ${orders.length} заказов`);
      } else {
        speak('Не удалось распознать номер телефона. Попробуйте ещё раз.');
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
    speak('Назовите ваш номер телефона');
  };

  const reset = () => {
    setPhone(''); setResults([]); setSearched(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-purple-900 to-indigo-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-lg animate-fadeIn">
        <Link to="/" className="absolute -top-12 left-0 text-indigo-300 hover:text-white text-sm flex items-center gap-1 transition-colors no-print"><ArrowLeft size={16} />Вернуться</Link>

        <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-white/10">
          <div className="text-center mb-8">
            <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30 mb-4">
              <Package className="text-white" size={40} />
            </div>
            <h1 className="text-3xl font-bold text-white mb-1">YourBox</h1>
            <p className="text-indigo-300">Информационный киоск</p>
            <p className="text-indigo-400 text-sm mt-1">Введите номер телефона для проверки заказов</p>
          </div>

          {!searched ? (
            <div className="space-y-4">
              <div className="relative">
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSearch()}
                  className="w-full px-5 py-4 bg-white/10 border border-white/20 rounded-2xl text-white text-lg placeholder-indigo-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50 text-center tracking-widest"
                  placeholder="Номер телефона" />
              </div>
              <div className="flex gap-3">
                <button onClick={handleSearch}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white font-semibold rounded-xl hover:from-amber-500 hover:to-orange-600 transition-all shadow-lg">
                  <Search size={20} />Найти заказы
                </button>
                <button onClick={handleVoiceInput} disabled={listening}
                  className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-lg ${listening ? 'bg-rose-500 text-white animate-pulse' : 'bg-white/10 text-white border border-white/20 hover:bg-white/20'}`}>
                  {listening ? <MicOff size={20} /> : <Mic size={20} />}
                </button>
              </div>
            </div>
          ) : (
            <div>
              {results.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-indigo-300 text-lg mb-4">Заказов по номеру «{phone}» не найдено</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {results.map(o => (
                    <div key={o.id} className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/10">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-white font-bold text-lg">#{o.orderNumber}</div>
                          <div className="text-indigo-300 text-sm mt-1">
                            Стеллаж №{o.cell.shelfNumber}, Ячейка №{o.cell.cellNumber}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-indigo-400">Хранение до</div>
                          <div className="text-amber-400 font-medium">{new Date(o.storageDeadline).toLocaleDateString('ru-RU')}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={reset}
                className="w-full mt-4 py-3 bg-white/10 text-white border border-white/20 rounded-xl hover:bg-white/20 transition-all font-medium">
                Новый поиск
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-indigo-500 text-xs mt-4">Для получения заказа обратитесь к сотруднику ПВЗ</p>
      </div>
    </div>
  );
}
