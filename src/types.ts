export interface User {
  id: string;
  username: string;
  password: string;
  role: 'admin' | 'employee';
  name: string;
  createdAt: string;
}

export interface Shelf {
  number: number;
  cellCount: number;
}

export interface CellAddress {
  shelfNumber: number;
  cellNumber: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  phoneNumber: string;
  cell: CellAddress;
  storageDeadline: string;
  receivedAt: string;
  receivedBy: string;
  issuedAt?: string;
  issuedBy?: string;
  isSmall: boolean;
  status: 'stored' | 'issued' | 'removed';
  removedAt?: string;
  removedBy?: string;
}

export interface OrderHistoryEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  action: 'received' | 'issued' | 'removed';
  timestamp: string;
  userId: string;
  userName: string;
  details: string;
}

export interface Rating {
  id: string;
  orderId: string;
  orderNumber: string;
  employeeId: string;
  employeeName: string;
  rating: number;
  review?: string;
  adminResponse?: string;
  createdAt: string;
  phoneNumber: string;
  isNegative: boolean;
  seen: boolean;
}

export interface BotNotification {
  id: string;
  phoneNumber: string;
  type: 'arrival' | 'expiring' | 'issued' | 'rate';
  message: string;
  createdAt: string;
  orderNumber: string;
}

export interface AppSettings {
  defaultStorageDays: number;
}

export interface RedistributionSuggestion {
  fromCell: CellAddress;
  toCell: CellAddress;
  orderNumber: string;
  orderId: string;
}
