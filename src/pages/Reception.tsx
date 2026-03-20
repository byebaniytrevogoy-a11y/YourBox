import { useState } from 'react';
import { useAuth } from '../App';
import { addOrder, getFreeCells, getCellsForSmall, recommendCellForSmall, isCellFree, isCellAvailableForSmall, getSettings, getAllCells, generateOrderNumber, orderNumberExists } from '../store';
import { PackagePlus, Zap, Hand, CheckCircle, AlertTriangle, Printer } from 'lucide-react';

export default function Reception() {
  const { user } = useAuth();
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [orderNum, setOrderNum] = useState('');
  const [phone, setPhone] = useState('');
  const [isSmall, setIsSmall] = useState(false);
  const [manualShelf, setManualShelf] = useState('');
  const [manualCell, setManualCell] = useState('');
  const [manualDays, setManualDays] = useState('');
  const [showFree, setShowFree] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const settings = getSettings();
  const freeCells = isSmall ? getCellsForSmall() : getFreeCells();
  const allCells = getAllCells();

  const handleSubmit = () => {
    if (!orderNum.trim() || !phone.trim()) { setError('Заполните номер заказа и телефон'); return; }
    if (orderNumberExists(orderNum)) { setError('Заказ с таким номером уже существует'); return; }
    if (allCells.length === 0) { setError('Склад не настроен. Обратитесь к администратору.'); return; }
    if (freeCells.length === 0 && !isSmall) { setError('На складе нет свободных ячеек!'); return; }
    if (isSmall && getCellsForSmall().length === 0) { setError('Нет доступных ячеек даже для небольших заказов!'); return; }

    let cell;
    let deadline: string;

    if (mode === 'auto') {
      if (isSmall) {
        const rec = recommendCellForSmall();
        if (!rec) { setError('Нет доступных ячеек'); return; }
        cell = rec;
      } else {
        const free = getFreeCells();
        if (free.length === 0) { setError('Нет свободных ячеек'); return; }
        cell = free[0];
      }
      const d = new Date();
      d.setDate(d.getDate() + settings.defaultStorageDays);
      deadline = d.toISOString();
    } else {
      const sn = parseInt(manualShelf);
      const cn = parseInt(manualCell);
      if (!sn || !cn) { setError('Укажите стеллаж и ячейку'); return; }
      cell = { shelfNumber: sn, cellNumber: cn };
      if (!isSmall && !isCellFree(cell)) { setError(`Ячейка С${sn}-Я${cn} занята!`); return; }
      if (isSmall && !isCellAvailableForSmall(cell)) { setError(`Ячейка С${sn}-Я${cn} недоступна для небольших заказов!`); return; }
      const days = parseInt(manualDays) || settings.defaultStorageDays;
      const d = new Date();
      d.setDate(d.getDate() + days);
      deadline = d.toISOString();
    }

    let order;
    try {
      order = addOrder({
        orderNumber: orderNum.trim(),
        phoneNumber: phone.trim(),
        cell,
        storageDeadline: deadline,
        receivedAt: new Date().toISOString(),
        receivedBy: user!.id,
        isSmall,
        status: 'stored',
      });
    } catch (e: any) {
      setError(e?.message || 'Не удалось принять заказ');
      return;
    }

    const afterFree = getFreeCells();
    let warning = '';
    if (afterFree.length === 0) warning = '⚠️ Внимание! После приёма этого заказа на складе не осталось свободных ячеек!';

    setResult({ order, warning, receiverName: user!.name });
    setOrderNum(''); setPhone(''); setManualShelf(''); setManualCell(''); setManualDays(''); setIsSmall(false);
    setError('');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleAutoFillOrderNumber = () => {
    setOrderNum(generateOrderNumber());
    setError('');
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <h1 className="text-2xl font-bold text-slate-800">Приём заказов</h1>

      <div className="flex gap-3 no-print">
        <button onClick={() => setMode('auto')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all ${mode === 'auto' ? 'bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>
          <Zap size={16} />Автоматический
        </button>
        <button onClick={() => setMode('manual')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all ${mode === 'manual' ? 'bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>
          <Hand size={16} />Ручной
        </button>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 no-print">
        <h3 className="font-semibold text-slate-800 mb-4">{mode === 'auto' ? 'Автоматический приём' : 'Ручной приём'}</h3>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Номер заказа *</label>
            <div className="flex gap-2">
              <input type="text" value={orderNum} onChange={e => setOrderNum(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Введите номер заказа" />
              <button
                type="button"
                onClick={handleAutoFillOrderNumber}
                className="px-3 py-2.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-medium hover:bg-indigo-100 transition-colors"
              >
                Автозаполнение
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Телефон получателя *</label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="+7 (___) ___-__-__" />
          </div>
          {mode === 'manual' && (
            <>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Стеллаж №</label>
                <input type="number" value={manualShelf} onChange={e => setManualShelf(e.target.value)} min="1"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Номер стеллажа" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Ячейка №</label>
                <input type="number" value={manualCell} onChange={e => setManualCell(e.target.value)} min="1"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Номер ячейки" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Срок хранения (дней)</label>
                <input type="number" value={manualDays} onChange={e => setManualDays(e.target.value)} min="1"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder={String(settings.defaultStorageDays)} />
              </div>
            </>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isSmall} onChange={e => setIsSmall(e.target.checked)}
              className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500" />
            <span className="text-sm text-slate-600">Небольшой заказ 📦</span>
          </label>
          {mode === 'manual' && (
            <button onClick={() => setShowFree(!showFree)} className="text-sm text-indigo-600 hover:text-indigo-700 underline">
              {showFree ? 'Скрыть' : 'Показать'} свободные ячейки
            </button>
          )}
        </div>

        {showFree && mode === 'manual' && (
          <div className="mt-3 p-3 bg-slate-50 rounded-lg max-h-40 overflow-y-auto">
            <p className="text-xs text-slate-500 mb-2">Свободные ячейки ({freeCells.length}):</p>
            <div className="flex flex-wrap gap-1">
              {freeCells.map((c, i) => (
                <button key={i} onClick={() => { setManualShelf(String(c.shelfNumber)); setManualCell(String(c.cellNumber)); }}
                  className="px-2 py-1 text-xs bg-white border border-slate-200 rounded hover:bg-indigo-50 hover:border-indigo-300 transition-colors">
                  С{c.shelfNumber}-Я{c.cellNumber}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <div className="mt-4 p-3 bg-rose-50 text-rose-700 text-sm rounded-lg flex items-center gap-2"><AlertTriangle size={16} />{error}</div>}

        <button onClick={handleSubmit} className="mt-4 flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-lg text-sm font-medium hover:from-emerald-600 hover:to-emerald-700 transition-all shadow-sm">
          <PackagePlus size={16} />Принять заказ
        </button>
      </div>

      {result && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100" id="receipt">
          <div className="print-only text-center mb-4">
            <h2 className="text-xl font-bold">YourBox — Документ о приёме заказа</h2>
          </div>
          <div className="flex items-center gap-2 mb-4 no-print">
            <CheckCircle className="text-emerald-500" size={20} />
            <h3 className="font-semibold text-emerald-700">Заказ принят!</h3>
          </div>
          <div className="grid md:grid-cols-2 gap-3 text-sm">
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Номер заказа:</span> <b>{result.order.orderNumber}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Телефон:</span> <b>{result.order.phoneNumber}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Ячейка:</span> <b>Стеллаж №{result.order.cell.shelfNumber}, Ячейка №{result.order.cell.cellNumber}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Срок хранения до:</span> <b>{new Date(result.order.storageDeadline).toLocaleDateString('ru-RU')}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Дата и время приёмки:</span> <b>{new Date(result.order.receivedAt).toLocaleString('ru-RU')}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Принял:</span> <b>{result.receiverName}</b></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500">Тип:</span> <b>{result.order.isSmall ? 'Небольшой 📦' : 'Стандартный'}</b></div>
          </div>
          {result.warning && <div className="mt-4 p-3 bg-amber-50 text-amber-700 text-sm rounded-lg flex items-center gap-2"><AlertTriangle size={16} />{result.warning}</div>}
          <button onClick={handlePrint} className="mt-4 flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors no-print">
            <Printer size={16} />Печать / PDF
          </button>
        </div>
      )}
    </div>
  );
}
