// API client for communicating with the server backend
// Falls back gracefully if server is not available (static deployment)

const API_BASE = '/api';

let _serverAvailable: boolean | null = null;

export async function isServerAvailable(): Promise<boolean> {
  if (_serverAvailable !== null) return _serverAvailable;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${API_BASE}/bot/status`, { signal: controller.signal });
    clearTimeout(timeout);
    _serverAvailable = res.ok;
    return _serverAvailable;
  } catch {
    _serverAvailable = false;
    return false;
  }
}

// Reset cache (for checking again)
export function resetServerCheck() {
  _serverAvailable = null;
}

// Get server bot status
export async function getServerBotStatus(): Promise<{
  active: boolean;
  configured: boolean;
  botUsername: string;
  botLink: string | null;
  tgUsersCount: number;
  ordersCount: number;
  serverTime: string;
} | null> {
  try {
    const res = await fetch(`${API_BASE}/bot/status`);
    if (res.ok) return await res.json();
    return null;
  } catch {
    return null;
  }
}

// Get telegram users from server
export async function getServerBotUsers(): Promise<any[]> {
  try {
    const res = await fetch(`${API_BASE}/bot/users`);
    if (res.ok) return await res.json();
    return [];
  } catch {
    return [];
  }
}

// Sync all localStorage data to server
export async function syncAllDataToServer(): Promise<boolean> {
  try {
    const available = await isServerAvailable();
    if (!available) return false;

    const data = {
      users: safeGet('users'),
      shelves: safeGet('shelves'),
      orders: safeGet('orders'),
      history: safeGet('history'),
      ratings: safeGet('ratings'),
      notifications: safeGet('notifications'),
      settings: safeGet('settings'),
    };

    const res = await fetch(`${API_BASE}/data/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// Load all data from server into localStorage
export async function loadDataFromServer(): Promise<boolean> {
  try {
    const available = await isServerAvailable();
    if (!available) return false;

    const res = await fetch(`${API_BASE}/data`);
    if (!res.ok) return false;
    const data = await res.json();

    if (data.users?.length > 0) localStorage.setItem('users', JSON.stringify(data.users));
    if (data.shelves) localStorage.setItem('shelves', JSON.stringify(data.shelves));
    if (data.orders) localStorage.setItem('orders', JSON.stringify(data.orders));
    if (data.history) localStorage.setItem('history', JSON.stringify(data.history));
    if (data.ratings) localStorage.setItem('ratings', JSON.stringify(data.ratings));
    if (data.notifications) localStorage.setItem('notifications', JSON.stringify(data.notifications));
    if (data.settings) localStorage.setItem('settings', JSON.stringify(data.settings));

    return true;
  } catch {
    return false;
  }
}

// Notify server about order arrival (server will send Telegram message)
export async function serverNotifyArrival(phoneNumber: string, orderNumber: string, storageDeadline: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/bot/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'arrival', phoneNumber, orderNumber, storageDeadline }),
    });
    const data = await res.json();
    return data.ok && data.sent;
  } catch {
    return false;
  }
}

// Notify server about order issued
export async function serverNotifyIssued(phoneNumber: string, orderNumber: string, employeeId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/bot/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'issued', phoneNumber, orderNumber, employeeId }),
    });
    const data = await res.json();
    return data.ok && data.sent;
  } catch {
    return false;
  }
}

// Send custom message via server bot
export async function serverSendMessage(phoneNumber: string, text: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/bot/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber, text }),
    });
    const data = await res.json();
    return data.ok;
  } catch {
    return false;
  }
}

// Send admin voice response via server
export async function serverSendAdminResponse(phoneNumber: string, caption: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/bot/send-voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber, caption }),
    });
    const data = await res.json();
    return data.ok;
  } catch {
    return false;
  }
}

function safeGet(key: string): any {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
