export type MemberId = 'hakim' | 'marzani' | 'mohiti' | 'sedaghat' | 'vahedi';

export interface Member {
  id: MemberId;
  fullName: string;
  shortName: string;
  initial: string;
  colorHex: string;
  bgClass: string;
  textClass: string;
}

export interface JalaliDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export type ExpenseCategory = 'خوراکی' | 'نظافت' | 'قبض' | 'وسایل' | 'سایر';
export type SplitMethod = 'equal' | 'custom' | 'percentage';

export interface PayerShare {
  memberId: MemberId;
  amount: number;
}

export interface ParticipantShare {
  memberId: MemberId;
  amount: number;
  percentage?: number;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  payers: PayerShare[];
  participants: ParticipantShare[];
  splitMethod: SplitMethod;
  category: ExpenseCategory;
  jalaliDate: JalaliDate;
  note?: string;
  receiptDataUrl?: string;
  isRecurring?: boolean;
  linkedInventoryId?: string;
  createdAt: number;
  createdBy: MemberId;
}

export type InventoryUnit = 'عدد' | 'بسته' | 'کیلو' | 'لیتر';
export type InventoryCategory = 'خوراکی' | 'نظافت' | 'وسایل' | 'سایر';
export type OwnershipType = 'مشترک' | 'شخصی';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  quantity: number;
  unit: InventoryUnit;
  minThreshold: number;
  ownership: OwnershipType;
  ownerId?: MemberId;
  note?: string;
  photoDataUrl?: string;
  updatedAt: number;
}

export interface ShoppingItem {
  id: string;
  name: string;
  quantityText: string;
  checked: boolean;
  isAutoLowStock: boolean;
  linkedInventoryId?: string;
  addedBy?: MemberId;
}

export interface Settlement {
  id: string;
  fromMemberId: MemberId;
  toMemberId: MemberId;
  amount: number;
  jalaliDate: JalaliDate;
  note?: string;
  createdAt: number;
  recordedBy: MemberId;
}

export interface ActivityLog {
  id: string;
  actorId: MemberId;
  description: string;
  jalaliDate: JalaliDate;
  timestamp: number;
  type: 'expense' | 'inventory' | 'settlement' | 'archive';
}

export interface MemberFinancialSummary {
  memberId: MemberId;
  totalPaid: number;
  totalShare: number;
  netBalance: number; // positive = creditor (طلبکار), negative = debtor (بدهکار)
}

export interface DebtTransfer {
  from: MemberId;
  to: MemberId;
  amount: number;
}

export type PersianWeekday =
  | 'شنبه'
  | 'یکشنبه'
  | 'دوشنبه'
  | 'سه‌شنبه'
  | 'چهارشنبه'
  | 'پنج‌شنبه'
  | 'جمعه';

export interface LocalNotificationSettings {
  weeklyBalanceReminderEnabled: boolean;
  weeklyReminderDay: PersianWeekday;
  weeklyReminderTime: string;
  lowStockNotificationEnabled: boolean;
  lowStockAlertMode: 'instant' | 'daily_digest';
}

export interface LocalNotificationRecord {
  id: string;
  kind: 'weekly_balance' | 'low_stock';
  title: string;
  body: string;
  timestampStr: string;
}

