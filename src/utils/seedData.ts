import {
  Expense,
  InventoryItem,
  ShoppingItem,
  Settlement,
  ActivityLog,
  JalaliDate,
} from '../types';
import { getTodayJalali } from './dormLogic';

export const DEFAULT_TODAY_JALALI: JalaliDate = getTodayJalali();

// Production-ready empty initial collections (no demo or sample data)
export const INITIAL_EXPENSES: Expense[] = [];
export const INITIAL_INVENTORY: InventoryItem[] = [];
export const INITIAL_SETTLEMENTS: Settlement[] = [];
export const INITIAL_SHOPPING_ITEMS: ShoppingItem[] = [];
export const INITIAL_ACTIVITIES: ActivityLog[] = [];
