import { User, Shelf, CellAddress, Order, OrderHistoryEntry, Rating, BotNotification, AppSettings, RedistributionSuggestion } from './types';
import { syncAllDataToServer, serverNotifyArrival, serverNotifyIssued, isServerAvailable } from './services/api';

const g = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const s = (k: string, v: any) => localStorage.setItem(k, JSON.stringify(v));

// Debounced sync to server
let syncTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSync() {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncAllDataToServer().catch(() => {});
  }, 500);
}

export function initStore() {
  if (!g('users')) {
    s('users', [{ id: '1', username: 'admin', password: 'admin', role: 'admin', name: 'Администратор', createdAt: new Date().toISOString() }]);
  }
  if (!g('shelves')) s('shelves', []);
  if (!g('orders')) s('orders', []);
  if (!g('history')) s('history', []);
  if (!g('ratings')) s('ratings', []);
  if (!g('notifications')) s('notifications', []);
  if (!g('settings')) s('settings', { defaultStorageDays: 7 });
}

// Users
export const getUsers = (): User[] => g('users') || [];
export const getUser = (id: string): User | undefined => getUsers().find(u => u.id === id);
export const getUserByLogin = (username: string, password: string): User | undefined => getUsers().find(u => u.username === username && u.password === password);
export function addUser(u: Omit<User, 'id' | 'createdAt'>): User {
  const users = getUsers();
  const nu: User = { ...u, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
  s('users', [...users, nu]);
  scheduleSync();
  return nu;
}
export function deleteUser(id: string) { s('users', getUsers().filter(u => u.id !== id)); scheduleSync(); }

// Shelves
export const getShelves = (): Shelf[] => g('shelves') || [];
export function addShelf(sh: Shelf) { const arr = getShelves(); arr.push(sh); s('shelves', arr); scheduleSync(); }
export function removeShelf(num: number) { s('shelves', getShelves().filter(sh => sh.number !== num)); scheduleSync(); }
export function updateShelf(num: number, cellCount: number) {
  s('shelves', getShelves().map(sh => sh.number === num ? { ...sh, cellCount } : sh));
  scheduleSync();
}

// Cells
export function getAllCells(): CellAddress[] {
  const cells: CellAddress[] = [];
  getShelves().forEach(sh => { for (let i = 1; i <= sh.cellCount; i++) cells.push({ shelfNumber: sh.number, cellNumber: i }); });
  return cells;
}

export function getFreeCells(): CellAddress[] {
  const orders = getOrders().filter(o => o.status === 'stored');
  const all = getAllCells();
  return all.filter(c => {
    const inCell = orders.filter(o => o.cell.shelfNumber === c.shelfNumber && o.cell.cellNumber === c.cellNumber);
    return inCell.length === 0;
  });
}

export function getCellsForSmall(): CellAddress[] {
  const orders = getOrders().filter(o => o.status === 'stored');
  const all = getAllCells();
  return all.filter(c => {
    const inCell = orders.filter(o => o.cell.shelfNumber === c.shelfNumber && o.cell.cellNumber === c.cellNumber);
    if (inCell.length === 0) return true;
    return inCell.every(o => o.isSmall) && inCell.length < 3;
  });
}

export function isCellFree(c: CellAddress): boolean {
  const orders = getOrders().filter(o => o.status === 'stored');
  return !orders.some(o => o.cell.shelfNumber === c.shelfNumber && o.cell.cellNumber === c.cellNumber);
}

export function isCellAvailableForSmall(c: CellAddress): boolean {
  const orders = getOrders().filter(o => o.status === 'stored');
  const inCell = orders.filter(o => o.cell.shelfNumber === c.shelfNumber && o.cell.cellNumber === c.cellNumber);
  if (inCell.length === 0) return true;
  return inCell.every(o => o.isSmall) && inCell.length < 3;
}

export function recommendCellForSmall(): CellAddress | null {
  const orders = getOrders().filter(o => o.status === 'stored');
  const all = getAllCells();
  let best: CellAddress | null = null;
  let bestCount = -1;
  for (const c of all) {
    const inCell = orders.filter(o => o.cell.shelfNumber === c.shelfNumber && o.cell.cellNumber === c.cellNumber);
    if (inCell.length > 0 && inCell.every(o => o.isSmall) && inCell.length < 3) {
      if (inCell.length > bestCount) { best = c; bestCount = inCell.length; }
    }
  }
  if (best) return best;
  const free = getFreeCells();
  return free.length > 0 ? free[0] : null;
}

// Orders
export const getOrders = (): Order[] => g('orders') || [];

export function orderNumberExists(orderNumber: string): boolean {
  const normalized = orderNumber.trim().toLowerCase();
  if (!normalized) return false;
  return getOrders().some(o => o.orderNumber.trim().toLowerCase() === normalized);
}

export function generateOrderNumber(): string {
  const prefix = 'YB';
  let attempt = 0;

  while (attempt < 100) {
    const now = new Date();
    const y = now.getFullYear().toString().slice(-2);
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const rand = Math.floor(Math.random() * 900000 + 100000);
    const candidate = `${prefix}${y}${m}${d}-${hh}${mm}${ss}-${rand}`;

    if (!orderNumberExists(candidate)) return candidate;
    attempt++;
  }

  return `${prefix}${Date.now()}`;
}

export function addOrder(o: Omit<Order, 'id'>): Order {
  if (orderNumberExists(o.orderNumber)) {
    throw new Error('Заказ с таким номером уже существует. Используйте уникальный номер.');
  }

  const orders = getOrders();
  const no: Order = { ...o, id: crypto.randomUUID() };
  s('orders', [...orders, no]);
  addHistoryEntry({ orderId: no.id, orderNumber: no.orderNumber, action: 'received', timestamp: no.receivedAt, userId: no.receivedBy, userName: getUser(no.receivedBy)?.name || '', details: `Принят на склад. Ячейка: С${no.cell.shelfNumber}-Я${no.cell.cellNumber}. Тел: ${no.phoneNumber}` });
  addNotificationEntry({ phoneNumber: no.phoneNumber, type: 'arrival', message: `Ваш заказ ${no.orderNumber} прибыл на ПВЗ YourBox! Срок хранения до ${new Date(no.storageDeadline).toLocaleDateString('ru-RU')}.`, orderNumber: no.orderNumber });

  // Send notification: try server first, fallback to direct API
  isServerAvailable().then(available => {
    if (available) {
      serverNotifyArrival(no.phoneNumber, no.orderNumber, no.storageDeadline);
    } else {
      import('./services/telegram').then(tg => {
        tg.notifyOrderArrived(no.phoneNumber, no.orderNumber, no.storageDeadline);
      }).catch(() => {});
    }
  });

  scheduleSync();
  return no;
}

export function issueOrder(orderId: string, userId: string, customerPhone: string): Order | null {
  const orders = getOrders();
  const idx = orders.findIndex(o => o.id === orderId);
  if (idx === -1) return null;
  const now = new Date().toISOString();
  orders[idx] = { ...orders[idx], status: 'issued', issuedAt: now, issuedBy: userId };
  s('orders', orders);
  const o = orders[idx];
  addHistoryEntry({ orderId: o.id, orderNumber: o.orderNumber, action: 'issued', timestamp: now, userId, userName: getUser(userId)?.name || '', details: `Выдан клиенту. Тел: ${customerPhone}. Ячейка: С${o.cell.shelfNumber}-Я${o.cell.cellNumber}` });
  addNotificationEntry({ phoneNumber: o.phoneNumber, type: 'issued', message: `Заказ ${o.orderNumber} выдан. Спасибо за покупку!`, orderNumber: o.orderNumber });
  addNotificationEntry({ phoneNumber: o.phoneNumber, type: 'rate', message: `Оцените работу сотрудника ПВЗ по заказу ${o.orderNumber} (от 1 до 5).`, orderNumber: o.orderNumber });

  // Send notification: try server first, fallback to direct API
  isServerAvailable().then(available => {
    if (available) {
      serverNotifyIssued(o.phoneNumber, o.orderNumber, userId);
    } else {
      import('./services/telegram').then(tg => {
        tg.notifyOrderIssued(o.phoneNumber, o.orderNumber, userId);
      }).catch(() => {});
    }
  });

  scheduleSync();
  return orders[idx];
}

export function removeExpiredOrders(userId: string): number {
  const orders = getOrders();
  const now = new Date();
  let count = 0;
  const updated = orders.map(o => {
    if (o.status === 'stored' && new Date(o.storageDeadline) < now) {
      count++;
      addHistoryEntry({ orderId: o.id, orderNumber: o.orderNumber, action: 'removed', timestamp: now.toISOString(), userId, userName: getUser(userId)?.name || '', details: 'Изъят по истечении срока хранения' });
      return { ...o, status: 'removed' as const, removedAt: now.toISOString(), removedBy: userId };
    }
    return o;
  });
  s('orders', updated);
  scheduleSync();
  return count;
}

export function getOrdersByPhone(phone: string): Order[] {
  return getOrders().filter(o => o.phoneNumber.includes(phone));
}

export function getStoredOrdersByPhone(phone: string): Order[] {
  return getOrders().filter(o => o.status === 'stored' && o.phoneNumber.includes(phone));
}

// History
export const getHistory = (): OrderHistoryEntry[] => g('history') || [];
export function addHistoryEntry(e: Omit<OrderHistoryEntry, 'id'>) {
  const h = getHistory();
  h.push({ ...e, id: crypto.randomUUID() });
  s('history', h);
}

// Ratings
export const getRatings = (): Rating[] => g('ratings') || [];
export function addRating(r: Omit<Rating, 'id' | 'createdAt' | 'isNegative' | 'seen'>): Rating {
  const nr: Rating = { ...r, id: crypto.randomUUID(), createdAt: new Date().toISOString(), isNegative: r.rating <= 2, seen: false };
  s('ratings', [...getRatings(), nr]);
  scheduleSync();
  return nr;
}
export function markRatingSeen(id: string) { s('ratings', getRatings().map(r => r.id === id ? { ...r, seen: true } : r)); scheduleSync(); }
export function addAdminResponse(id: string, response: string) { s('ratings', getRatings().map(r => r.id === id ? { ...r, adminResponse: response } : r)); scheduleSync(); }

// Notifications
export const getNotifications = (): BotNotification[] => g('notifications') || [];
export function addNotificationEntry(n: Omit<BotNotification, 'id' | 'createdAt'>) {
  const ns = getNotifications();
  ns.push({ ...n, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  s('notifications', ns);
}

// Settings
export const getSettings = (): AppSettings => g('settings') || { defaultStorageDays: 7 };
export function updateSettings(st: AppSettings) { s('settings', st); scheduleSync(); }

// Reports
export function getOccupancyReport() {
  const all = getAllCells();
  const free = getFreeCells();
  return { total: all.length, free: free.length, occupied: all.length - free.length, percentage: all.length > 0 ? Math.round(((all.length - free.length) / all.length) * 100) : 0 };
}

export function getCellsReport(): { cell: CellAddress; orders: Order[]; deadline: string | null }[] {
  const orders = getOrders().filter(o => o.status === 'stored');
  const all = getAllCells();
  const report = all.map(c => {
    const cellOrders = orders.filter(o => o.cell.shelfNumber === c.shelfNumber && o.cell.cellNumber === c.cellNumber);
    const earliest = cellOrders.length > 0 ? cellOrders.reduce((a, b) => new Date(a.storageDeadline) < new Date(b.storageDeadline) ? a : b).storageDeadline : null;
    return { cell: c, orders: cellOrders, deadline: earliest };
  }).filter(r => r.orders.length > 0);
  report.sort((a, b) => { if (!a.deadline) return 1; if (!b.deadline) return -1; return new Date(a.deadline).getTime() - new Date(b.deadline).getTime(); });
  return report;
}

export function getExpiredOrders(): Order[] {
  const now = new Date();
  return getOrders().filter(o => o.status === 'stored' && new Date(o.storageDeadline) < now);
}

export function getExpiringOrders(): Order[] {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return getOrders().filter(o => o.status === 'stored' && new Date(o.storageDeadline) <= tomorrow && new Date(o.storageDeadline) >= now);
}

export function getDayReport(date: string) {
  const d = new Date(date);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  const orders = getOrders();
  const received = orders.filter(o => { const t = new Date(o.receivedAt); return t >= start && t < end; });
  const issued = orders.filter(o => o.issuedAt && (() => { const t = new Date(o.issuedAt!); return t >= start && t < end; })());
  return { received, issued };
}

export function getPeriodReport(from: string, to: string) {
  const start = new Date(from);
  const end = new Date(to);
  end.setDate(end.getDate() + 1);
  const orders = getOrders();
  const received = orders.filter(o => { const t = new Date(o.receivedAt); return t >= start && t < end; });
  const issued = orders.filter(o => o.issuedAt && (() => { const t = new Date(o.issuedAt!); return t >= start && t < end; })());
  return { received, issued };
}

export function getEmployeeRatingsReport(from: string, to: string) {
  const start = new Date(from);
  const end = new Date(to);
  end.setDate(end.getDate() + 1);
  const ratings = getRatings().filter(r => { const t = new Date(r.createdAt); return t >= start && t < end; });
  const grouped: Record<string, { name: string; ratings: number[]; }> = {};
  ratings.forEach(r => {
    if (!grouped[r.employeeId]) grouped[r.employeeId] = { name: r.employeeName, ratings: [] };
    grouped[r.employeeId].ratings.push(r.rating);
  });
  return Object.entries(grouped).map(([id, data]) => ({
    employeeId: id, name: data.name, avg: (data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length).toFixed(1), count: data.ratings.length
  }));
}

export function getRedistributionSuggestions(): RedistributionSuggestion[] {
  const orders = getOrders().filter(o => o.status === 'stored');
  const all = getAllCells();
  const suggestions: RedistributionSuggestion[] = [];
  const cellMap = new Map<string, Order[]>();
  all.forEach(c => {
    const key = `${c.shelfNumber}-${c.cellNumber}`;
    cellMap.set(key, orders.filter(o => o.cell.shelfNumber === c.shelfNumber && o.cell.cellNumber === c.cellNumber));
  });
  const singleSmallCells: { cell: CellAddress; order: Order }[] = [];
  const targetCells: { cell: CellAddress; count: number }[] = [];
  cellMap.forEach((ords, key) => {
    const [sn, cn] = key.split('-').map(Number);
    if (ords.length === 1 && ords[0].isSmall) singleSmallCells.push({ cell: { shelfNumber: sn, cellNumber: cn }, order: ords[0] });
    if (ords.length >= 1 && ords.length < 3 && ords.every(o => o.isSmall)) targetCells.push({ cell: { shelfNumber: sn, cellNumber: cn }, count: ords.length });
  });
  targetCells.sort((a, b) => b.count - a.count);
  for (const src of singleSmallCells) {
    const target = targetCells.find(t => !(t.cell.shelfNumber === src.cell.shelfNumber && t.cell.cellNumber === src.cell.cellNumber) && t.count < 3);
    if (target) {
      suggestions.push({ fromCell: src.cell, toCell: target.cell, orderNumber: src.order.orderNumber, orderId: src.order.id });
      target.count++;
    }
  }
  return suggestions;
}

export function applyRedistribution(sugg: RedistributionSuggestion[]) {
  const orders = getOrders();
  sugg.forEach(sg => {
    const idx = orders.findIndex(o => o.id === sg.orderId);
    if (idx !== -1) orders[idx] = { ...orders[idx], cell: sg.toCell };
  });
  s('orders', orders);
  scheduleSync();
}

export function shouldSuggestRedistribution(): boolean {
  const occ = getOccupancyReport();
  if (occ.total === 0) return false;
  if (occ.percentage >= 80) {
    const sugg = getRedistributionSuggestions();
    return sugg.length > 0;
  }
  return false;
}

export function checkExpiringNotifications() {
  const expiring = getExpiringOrders();
  const notifs = getNotifications();
  expiring.forEach(o => {
    const exists = notifs.some(n => n.orderNumber === o.orderNumber && n.type === 'expiring');
    if (!exists) {
      addNotificationEntry({ phoneNumber: o.phoneNumber, type: 'expiring', message: `Внимание! Срок хранения заказа ${o.orderNumber} истекает завтра!`, orderNumber: o.orderNumber });
      // Server handles expiring notifications automatically, but try direct as fallback
      isServerAvailable().then(available => {
        if (!available) {
          import('./services/telegram').then(tg => {
            tg.notifyOrderExpiring(o.phoneNumber, o.orderNumber, o.storageDeadline);
          }).catch(() => {});
        }
      });
    }
  });
}
