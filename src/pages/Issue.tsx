import { useState } from 'react';
import { useAuth } from '../App';
import { getStoredOrdersByPhone, issueOrder, addRating } from '../store';
import { Search, PackageOpen, CheckCircle, Printer, Star } from 'lucide-react';
import type { Order } from '../types';

export default function Issue() {
  const { user } = useAuth();
  const [phone, setPhone] = useState('');
  const [found, setFound] = useState<Order[]>([]);
  const [searched, setSearched] = useState(false);
  const [issueResult, setIssueResult] = useState<any>(null);
  const [showRating, setShowRating] = useState(false);
  const [ratingValue, setRatingValue] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [lastIssuedOrder, setLastIssuedOrder] = useState<Order | null>(null);

  const handleSearch = () => {
    if (!phone.trim()) return;
    const results = getStoredOrdersByPhone(phone.trim());
    setFound(results);
    setSearched(true);
    setIssueResult(null);
  };

  const handleIssue = (order: Order) => {
    if (!confirm(`Выдать заказ #${order.orderNumber}?`)) return;
    const issued = issueOrder(order.id, user!.id, phone.trim());
    if (issued) {
      setIssueResult({
        order: issued,
        issuedBy: user!.name,
        customerPhone: phone.trim(),
      });
      setLastIssuedOrder(issued);
      setFound(found.filter(o => o.id !== order.id));
      setShowRating(true);
    }
  };

  const handleRate = () => {
    if (ratingValue > 0 && lastIssuedOrder) {
      addRating({
        orderId: lastIssuedOrder.id,
        orderNumber: lastIssuedOrder.orderNumber,
        employeeId: user!.id,
        employeeName: user!.name,
        rating: ratingValue,
        review: reviewText || undefined,
        phoneNumber: phone.trim(),
      });
      setShowRating(false);
      setRatingValue(0);
      setReviewText('');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <h1 className="text-2xl font-bold text-slate-800">Выдача заказов</h1>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 no-print">
        <h3 className="font-semibold text-slate-800 mb-4">Поиск заказа по телефону</h3>
        <div className="flex gap-3">
          <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSearch()}
            className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Номер телефона получателя" />
          <button onClick={handleSearch} className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-500 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-indigo-600 hover:to-indigo-700 transition-all shadow-sm">
            <Search size={16} />Найти
          </button>
        </div>
      </div>

      {searched && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 no-print">
          {found.length === 0 ? (
            <p className="text-slate-400 text-center py-8">Заказов по телефону «{phone}» на складе не найдено</p>
          ) : (
            <>
              <h3 className="font-semibold text-slate-800 mb-4">Найдено заказов: {found.length}</h3>
              <div className="space-y-3">
                {found.map(o => {
                  const daysLeft = Math.ceil((new Date(o.storageDeadline).getTime() - Date.now()) / 86400000);
                  return (
                    <div key={o.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100 transition-colors">
                      <div>
                        <div className="font-semibold text-slate-800">Заказ #{o.orderNumber}</div>
                        <div className="text-sm text-slate-500 mt-1">
                          Ячейка: Стеллаж №{o.cell.shelfNumber}, Ячейка №{o.cell.cellNumber}
                          {o.isSmall && ' 📦'}
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          Хранение до: {new Date(o.storageDeadline).toLocaleDateString('ru-RU')}
                          <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${daysLeft < 0 ? 'bg-rose-100 text-rose-600' : daysLeft <= 1 ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
                            {daysLeft < 0 ? 'Просрочен' : `${daysLeft} дн.`}
                          </span>
                        </div>
                      </div>
                      <button onClick={() => handleIssue(o)} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-lg text-sm font-medium hover:from-emerald-600 hover:to-emerald-700 transition-all">
                        <PackageOpen size={16} />Выдать
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {showRating && lastIssuedOrder && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 no-print">
          <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2"><Star className="text-amber-500" size={20} />Оцените работу сотрудника</h3>
          <p className="text-sm text-slate-500 mb-4">Заказ #{lastIssuedOrder.orderNumber}</p>
          <div className="flex gap-2 mb-4">
            {[1, 2, 3, 4, 5].map(v => (
              <button key={v} onClick={() => setRatingValue(v)}
                className={`w-12 h-12 rounded-xl text-lg font-bold transition-all ${ratingValue >= v ? 'bg-amber-400 text-white shadow-md' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}>
                {v}
              </button>
            ))}
          </div>
          <textarea value={reviewText} onChange={e => setReviewText(e.target.value)} rows={3}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none mb-3" placeholder="Отзыв о работе ПВЗ (необязательно)" />
          <div className="flex gap-2">
            <button onClick={handleRate} disabled={ratingValue === 0} className="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Отправить оценку</button>
            <button onClick={() => setShowRating(false)} className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm hover:bg-slate-200 transition-colors">Пропустить</button>
          </div>
        </div>
      )}

      {issueResult && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100" id="issue-receipt">
          <div className="print-only text-center mb-4">
            <h2 className="text-xl font-bold">YourBox — Документ о выдаче заказа</h2>
          </div>
          <div className="flex items-center gap-2 mb-4 no-print">
            <CheckCircle className="text-emerald-500" size={20} />
            <h3 className="font-semibold text-emerald-700">Заказ выдан!</h3>
          </div>
          <div className="grid md:grid-cols-2 gap-3 text-sm">
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Номер заказа:</span> <b>{issueResult.order.orderNumber}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Ячейка:</span> <b>Стеллаж №{issueResult.order.cell.shelfNumber}, Ячейка №{issueResult.order.cell.cellNumber}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Дата и время выдачи:</span> <b>{new Date(issueResult.order.issuedAt).toLocaleString('ru-RU')}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Клиент (телефон):</span> <b>{issueResult.customerPhone}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Выдал:</span> <b>{issueResult.issuedBy}</b></div>
          </div>
          <button onClick={() => window.print()} className="mt-4 flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors no-print">
            <Printer size={16} />Печать / PDF
          </button>
        </div>
      )}
    </div>
  );
}
