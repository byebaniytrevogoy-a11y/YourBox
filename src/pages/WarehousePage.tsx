import { useState } from 'react';
import { getShelves, addShelf, removeShelf, updateShelf, getOrders } from '../store';
import { Plus, Trash2, Edit2, Save, X, Package } from 'lucide-react';

export default function WarehousePage() {
  const [, setTick] = useState(0);
  const refresh = () => setTick(t => t + 1);
  const shelves = getShelves();
  const orders = getOrders().filter(o => o.status === 'stored');
  const [newNum, setNewNum] = useState('');
  const [newCells, setNewCells] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [editCells, setEditCells] = useState('');

  const handleAdd = () => {
    const num = parseInt(newNum);
    const cells = parseInt(newCells);
    if (!num || !cells || num <= 0 || cells <= 0) { alert('Введите корректные значения'); return; }
    if (shelves.some(s => s.number === num)) { alert('Стеллаж с таким номером уже существует'); return; }
    addShelf({ number: num, cellCount: cells });
    setNewNum(''); setNewCells('');
    refresh();
  };

  const handleRemove = (num: number) => {
    const hasOrders = orders.some(o => o.cell.shelfNumber === num);
    if (hasOrders) { alert('Нельзя удалить стеллаж с заказами!'); return; }
    if (confirm(`Удалить стеллаж №${num}?`)) { removeShelf(num); refresh(); }
  };

  const handleEdit = (num: number) => {
    const sh = shelves.find(s => s.number === num);
    if (sh) { setEditing(num); setEditCells(String(sh.cellCount)); }
  };

  const handleSave = (num: number) => {
    const cells = parseInt(editCells);
    if (!cells || cells <= 0) { alert('Введите корректное количество ячеек'); return; }
    const maxUsed = Math.max(0, ...orders.filter(o => o.cell.shelfNumber === num).map(o => o.cell.cellNumber));
    if (cells < maxUsed) { alert(`Нельзя уменьшить: ячейка №${maxUsed} занята`); return; }
    updateShelf(num, cells);
    setEditing(null);
    refresh();
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <h1 className="text-2xl font-bold text-slate-800">Управление складом</h1>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
        <h3 className="font-semibold text-slate-800 mb-4">Добавить стеллаж</h3>
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Номер стеллажа</label>
            <input type="number" value={newNum} onChange={e => setNewNum(e.target.value)} min="1"
              className="w-32 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" placeholder="№" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Кол-во ячеек</label>
            <input type="number" value={newCells} onChange={e => setNewCells(e.target.value)} min="1"
              className="w-32 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" placeholder="Ячеек" />
          </div>
          <button onClick={handleAdd} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-500 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-indigo-600 hover:to-indigo-700 transition-all shadow-sm">
            <Plus size={16} />Добавить
          </button>
        </div>
      </div>

      {shelves.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 shadow-sm border border-slate-100 text-center">
          <Package size={48} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-400">Стеллажи не созданы. Добавьте первый стеллаж.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shelves.sort((a, b) => a.number - b.number).map(sh => {
            const cellOrders = (cellNum: number) => orders.filter(o => o.cell.shelfNumber === sh.number && o.cell.cellNumber === cellNum);
            return (
              <div key={sh.number} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-semibold text-slate-800">Стеллаж №{sh.number}</h4>
                  <div className="flex gap-1">
                    {editing === sh.number ? (
                      <>
                        <button onClick={() => handleSave(sh.number)} className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"><Save size={16} /></button>
                        <button onClick={() => setEditing(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-50"><X size={16} /></button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => handleEdit(sh.number)} className="p-1.5 rounded-lg text-indigo-500 hover:bg-indigo-50"><Edit2 size={16} /></button>
                        <button onClick={() => handleRemove(sh.number)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 size={16} /></button>
                      </>
                    )}
                  </div>
                </div>
                {editing === sh.number ? (
                  <div className="mb-3">
                    <label className="text-xs text-slate-500">Кол-во ячеек:</label>
                    <input type="number" value={editCells} onChange={e => setEditCells(e.target.value)} min="1"
                      className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: sh.cellCount }, (_, i) => i + 1).map(cn => {
                      const co = cellOrders(cn);
                      const hasSmall = co.some(o => o.isSmall);
                      return (
                        <div key={cn} title={co.length > 0 ? co.map(o => `#${o.orderNumber}`).join(', ') : 'Свободна'}
                          className={`aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-medium transition-colors ${co.length === 0 ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-indigo-50 text-indigo-600 border border-indigo-200'}`}>
                          <span>{cn}</span>
                          {co.length > 0 && <span className="text-[10px]">{co.length}{hasSmall ? '📦' : ''}</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="mt-3 text-xs text-slate-400">
                  {sh.cellCount} яч. • {orders.filter(o => o.cell.shelfNumber === sh.number).length} заказов
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
