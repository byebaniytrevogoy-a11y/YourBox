import { useState } from 'react';
import { useAuth } from '../App';
import { getOccupancyReport, getCellsReport, getExpiredOrders, removeExpiredOrders, getOrdersByPhone, getDayReport, getPeriodReport, getEmployeeRatingsReport, getHistory } from '../store';
import { BarChart3, Trash2, Printer, Search } from 'lucide-react';

type Tab = 'occupancy' | 'cells' | 'expired' | 'customer' | 'day' | 'period' | 'ratings' | 'history';

export default function Reports() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('occupancy');
  const [, setTick] = useState(0);
  const refresh = () => setTick(t => t + 1);
  const [custPhone, setCustPhone] = useState('');
  const [dayDate, setDayDate] = useState(new Date().toISOString().split('T')[0]);
  const [periodFrom, setPeriodFrom] = useState(new Date().toISOString().split('T')[0]);
  const [periodTo, setPeriodTo] = useState(new Date().toISOString().split('T')[0]);
  const [ratingFrom, setRatingFrom] = useState(new Date().toISOString().split('T')[0]);
  const [ratingTo, setRatingTo] = useState(new Date().toISOString().split('T')[0]);
  const [histOrderId, setHistOrderId] = useState('');

  const tabs: { id: Tab; label: string; admin?: boolean }[] = [
    { id: 'occupancy', label: 'Заполненность' },
    { id: 'cells', label: 'По ячейкам' },
    { id: 'expired', label: 'Просроченные' },
    { id: 'customer', label: 'По клиенту' },
    { id: 'day', label: 'За день' },
    { id: 'period', label: 'За период' },
    { id: 'ratings', label: 'Оценки', admin: true },
    { id: 'history', label: 'История заказа' },
  ];

  const filteredTabs = tabs.filter(t => !t.admin || user?.role === 'admin');

  const occ = getOccupancyReport();
  const cellsReport = getCellsReport();
  const expired = getExpiredOrders();
  const custOrders = custPhone ? getOrdersByPhone(custPhone) : [];
  const dayRep = getDayReport(dayDate);
  const periodRep = getPeriodReport(periodFrom, periodTo);
  const ratingsRep = getEmployeeRatingsReport(ratingFrom, ratingTo);
  const history = getHistory();
  const orderHistory = histOrderId ? history.filter(h => h.orderNumber.includes(histOrderId) || h.orderId.includes(histOrderId)) : [];

  const handleMassRemove = () => {
    if (!confirm(`Удалить ${expired.length} просроченных заказов?`)) return;
    const count = removeExpiredOrders(user!.id);
    alert(`Удалено ${count} заказов`);
    refresh();
  };

  const tbl = "w-full text-sm text-left";
  const th = "px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider bg-slate-50";
  const td = "px-4 py-3 text-slate-700 border-t border-slate-100";

  return (
    <div className="space-y-6 animate-fadeIn">
      <h1 className="text-2xl font-bold text-slate-800">Отчёты</h1>

      <div className="flex flex-wrap gap-2 no-print">
        {filteredTabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === t.id ? 'bg-indigo-500 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
        {tab === 'occupancy' && (
          <div>
            <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><BarChart3 size={18} className="text-indigo-500" />Текущая заполненность склада</h3>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="p-4 bg-slate-50 rounded-xl text-center"><div className="text-2xl font-bold text-slate-800">{occ.total}</div><div className="text-xs text-slate-500">Всего ячеек</div></div>
              <div className="p-4 bg-emerald-50 rounded-xl text-center"><div className="text-2xl font-bold text-emerald-600">{occ.free}</div><div className="text-xs text-slate-500">Свободно</div></div>
              <div className="p-4 bg-indigo-50 rounded-xl text-center"><div className="text-2xl font-bold text-indigo-600">{occ.occupied}</div><div className="text-xs text-slate-500">Занято</div></div>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-6 overflow-hidden">
              <div className={`h-full rounded-full flex items-center justify-center text-xs text-white font-bold ${occ.percentage >= 90 ? 'bg-rose-500' : occ.percentage >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.max(occ.percentage, 5)}%` }}>{occ.percentage}%</div>
            </div>
          </div>
        )}

        {tab === 'cells' && (
          <div>
            <h3 className="font-semibold text-slate-800 mb-4">Заполненность по ячейкам (сортировка по сроку хранения)</h3>
            {cellsReport.length === 0 ? <p className="text-slate-400">Нет занятых ячеек</p> : (
              <div className="overflow-x-auto">
                <table className={tbl}>
                  <thead><tr><th className={th}>Ячейка</th><th className={th}>Заказы</th><th className={th}>Окончание хранения</th><th className={th}>Осталось</th></tr></thead>
                  <tbody>
                    {cellsReport.map((r, i) => {
                      const dl = r.deadline ? Math.ceil((new Date(r.deadline).getTime() - Date.now()) / 86400000) : 999;
                      return (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className={td}>С{r.cell.shelfNumber}-Я{r.cell.cellNumber}</td>
                          <td className={td}>{r.orders.map(o => `#${o.orderNumber}${o.isSmall ? '📦' : ''}`).join(', ')}</td>
                          <td className={td}>{r.deadline ? new Date(r.deadline).toLocaleDateString('ru-RU') : '—'}</td>
                          <td className={td}><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${dl < 0 ? 'bg-rose-100 text-rose-700' : dl <= 1 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{dl < 0 ? 'Просрочен' : `${dl} дн.`}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'expired' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-800">Просроченные заказы ({expired.length})</h3>
              {expired.length > 0 && (
                <button onClick={handleMassRemove} className="flex items-center gap-2 px-4 py-2 bg-rose-500 text-white rounded-lg text-sm font-medium hover:bg-rose-600 transition-colors">
                  <Trash2 size={16} />Массовое изъятие
                </button>
              )}
            </div>
            {expired.length === 0 ? <p className="text-slate-400">Просроченных заказов нет</p> : (
              <div className="overflow-x-auto">
                <table className={tbl}>
                  <thead><tr><th className={th}>Заказ</th><th className={th}>Телефон</th><th className={th}>Ячейка</th><th className={th}>Срок истёк</th><th className={th}>Просрочка</th></tr></thead>
                  <tbody>
                    {expired.map(o => {
                      const days = Math.abs(Math.ceil((new Date(o.storageDeadline).getTime() - Date.now()) / 86400000));
                      return (
                        <tr key={o.id} className="hover:bg-slate-50">
                          <td className={td}>#{o.orderNumber}</td>
                          <td className={td}>{o.phoneNumber}</td>
                          <td className={td}>С{o.cell.shelfNumber}-Я{o.cell.cellNumber}</td>
                          <td className={td}>{new Date(o.storageDeadline).toLocaleDateString('ru-RU')}</td>
                          <td className={td}><span className="px-2 py-0.5 rounded-full text-xs bg-rose-100 text-rose-700">{days} дн.</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'customer' && (
          <div>
            <h3 className="font-semibold text-slate-800 mb-4">Заказы по клиенту</h3>
            <div className="flex gap-3 mb-4 no-print">
              <input type="tel" value={custPhone} onChange={e => setCustPhone(e.target.value)} className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Номер телефона" />
              <button onClick={() => refresh()} className="px-4 py-2 bg-indigo-500 text-white rounded-lg text-sm"><Search size={16} /></button>
            </div>
            {custPhone && (
              custOrders.length === 0 ? <p className="text-slate-400">Заказов не найдено</p> : (
                <div className="overflow-x-auto">
                  <table className={tbl}>
                    <thead><tr><th className={th}>Заказ</th><th className={th}>Статус</th><th className={th}>Ячейка</th><th className={th}>Дата</th></tr></thead>
                    <tbody>
                      {custOrders.map(o => (
                        <tr key={o.id} className="hover:bg-slate-50">
                          <td className={td}>#{o.orderNumber}</td>
                          <td className={td}>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${o.status === 'stored' ? 'bg-blue-100 text-blue-700' : o.status === 'issued' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                              {o.status === 'stored' ? 'На складе' : o.status === 'issued' ? 'Выдан' : 'Изъят'}
                            </span>
                          </td>
                          <td className={td}>С{o.cell.shelfNumber}-Я{o.cell.cellNumber}</td>
                          <td className={td}>{o.status === 'issued' ? new Date(o.issuedAt!).toLocaleDateString('ru-RU') : o.status === 'stored' ? `до ${new Date(o.storageDeadline).toLocaleDateString('ru-RU')}` : o.removedAt ? new Date(o.removedAt).toLocaleDateString('ru-RU') : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>
        )}

        {tab === 'day' && (
          <div>
            <h3 className="font-semibold text-slate-800 mb-4">Операции за день</h3>
            <input type="date" value={dayDate} onChange={e => setDayDate(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm mb-4 no-print focus:ring-2 focus:ring-indigo-500 outline-none" />
            {dayRep.received.length === 0 && dayRep.issued.length === 0 ? <p className="text-slate-400 mt-2">Нет операций за выбранный день</p> : (
              <div className="overflow-x-auto">
                <table className={tbl}>
                  <thead><tr><th className={th}>Операция</th><th className={th}>Заказ</th><th className={th}>Телефон</th><th className={th}>Ячейка</th><th className={th}>Время</th></tr></thead>
                  <tbody>
                    {dayRep.received.map(o => (
                      <tr key={`r-${o.id}`} className="hover:bg-slate-50">
                        <td className={td}><span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700">Принят</span></td>
                        <td className={td}>#{o.orderNumber}</td><td className={td}>{o.phoneNumber}</td>
                        <td className={td}>С{o.cell.shelfNumber}-Я{o.cell.cellNumber}</td>
                        <td className={td}>{new Date(o.receivedAt).toLocaleTimeString('ru-RU')}</td>
                      </tr>
                    ))}
                    {dayRep.issued.map(o => (
                      <tr key={`i-${o.id}`} className="hover:bg-slate-50">
                        <td className={td}><span className="px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700">Выдан</span></td>
                        <td className={td}>#{o.orderNumber}</td><td className={td}>{o.phoneNumber}</td>
                        <td className={td}>С{o.cell.shelfNumber}-Я{o.cell.cellNumber}</td>
                        <td className={td}>{o.issuedAt ? new Date(o.issuedAt).toLocaleTimeString('ru-RU') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'period' && (
          <div>
            <h3 className="font-semibold text-slate-800 mb-4">Операции за период</h3>
            <div className="flex gap-3 items-center mb-4 no-print">
              <input type="date" value={periodFrom} onChange={e => setPeriodFrom(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              <span className="text-slate-400">—</span>
              <input type="date" value={periodTo} onChange={e => setPeriodTo(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
            </div>
            {periodRep.received.length === 0 && periodRep.issued.length === 0 ? <p className="text-slate-400">Нет операций за период</p> : (
              <div className="overflow-x-auto">
                <table className={tbl}>
                  <thead><tr><th className={th}>Операция</th><th className={th}>Заказ</th><th className={th}>Телефон</th><th className={th}>Ячейка</th><th className={th}>Дата/Время</th></tr></thead>
                  <tbody>
                    {periodRep.received.map(o => (
                      <tr key={`r-${o.id}`} className="hover:bg-slate-50">
                        <td className={td}><span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700">Принят</span></td>
                        <td className={td}>#{o.orderNumber}</td><td className={td}>{o.phoneNumber}</td>
                        <td className={td}>С{o.cell.shelfNumber}-Я{o.cell.cellNumber}</td>
                        <td className={td}>{new Date(o.receivedAt).toLocaleString('ru-RU')}</td>
                      </tr>
                    ))}
                    {periodRep.issued.map(o => (
                      <tr key={`i-${o.id}`} className="hover:bg-slate-50">
                        <td className={td}><span className="px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700">Выдан</span></td>
                        <td className={td}>#{o.orderNumber}</td><td className={td}>{o.phoneNumber}</td>
                        <td className={td}>С{o.cell.shelfNumber}-Я{o.cell.cellNumber}</td>
                        <td className={td}>{o.issuedAt ? new Date(o.issuedAt).toLocaleString('ru-RU') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'ratings' && (
          <div>
            <h3 className="font-semibold text-slate-800 mb-4">Оценки сотрудников за период</h3>
            <div className="flex gap-3 items-center mb-4 no-print">
              <input type="date" value={ratingFrom} onChange={e => setRatingFrom(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              <span className="text-slate-400">—</span>
              <input type="date" value={ratingTo} onChange={e => setRatingTo(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
            </div>
            {ratingsRep.length === 0 ? <p className="text-slate-400">Нет оценок за период</p> : (
              <div className="overflow-x-auto">
                <table className={tbl}>
                  <thead><tr><th className={th}>Сотрудник</th><th className={th}>Средняя оценка</th><th className={th}>Кол-во оценок</th></tr></thead>
                  <tbody>
                    {ratingsRep.map(r => (
                      <tr key={r.employeeId} className="hover:bg-slate-50">
                        <td className={td}>{r.name}</td>
                        <td className={td}><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${parseFloat(r.avg) >= 4 ? 'bg-emerald-100 text-emerald-700' : parseFloat(r.avg) >= 3 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}`}>★ {r.avg}</span></td>
                        <td className={td}>{r.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div>
            <h3 className="font-semibold text-slate-800 mb-4">История изменений заказа</h3>
            <div className="flex gap-3 mb-4 no-print">
              <input type="text" value={histOrderId} onChange={e => setHistOrderId(e.target.value)} className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Номер заказа" />
            </div>
            {histOrderId && (
              orderHistory.length === 0 ? <p className="text-slate-400">Записей не найдено</p> : (
                <div className="space-y-3">
                  {orderHistory.map(h => (
                    <div key={h.id} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                      <div className={`w-2 h-2 rounded-full mt-2 ${h.action === 'received' ? 'bg-blue-500' : h.action === 'issued' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                      <div>
                        <div className="text-sm font-medium text-slate-800">
                          {h.action === 'received' ? 'Принят' : h.action === 'issued' ? 'Выдан' : 'Удалён'} — #{h.orderNumber}
                        </div>
                        <div className="text-xs text-slate-500">{h.details}</div>
                        <div className="text-xs text-slate-400 mt-1">{new Date(h.timestamp).toLocaleString('ru-RU')} • {h.userName}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        )}

        <button onClick={() => window.print()} className="mt-6 flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors no-print">
          <Printer size={16} />Печать / PDF
        </button>
      </div>
    </div>
  );
}
