import React from 'react';
import {
  MemberId,
  Expense,
  InventoryItem,
  Settlement,
  ActivityLog,
  JalaliDate,
} from '../types';
import {
  getMemberById,
  formatToman,
  toPersianDigits,
  formatJalaliDate,
  formatJalaliMonthYear,
  calculateMemberBalances,
  simplifyDebts,
} from '../utils/dormLogic';
import { MemberAvatar } from './SharedUI';
import {
  ArrowLeft,
  Plus,
  Receipt,
  Package,
  BarChart3,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';

export function HomeTab({
  currentUser,
  expenses,
  inventory,
  settlements,
  activities,
  currentMonth,
  onOpenAddExpense,
  onNavigateTab,
  onQuickSettle,
}: {
  currentUser: MemberId;
  expenses: Expense[];
  inventory: InventoryItem[];
  settlements: Settlement[];
  activities: ActivityLog[];
  currentMonth: JalaliDate;
  onOpenAddExpense: () => void;
  onNavigateTab: (tab: 'home' | 'expenses' | 'inventory' | 'settlement' | 'reports' | 'calendar') => void;
  onQuickSettle: (from: MemberId, to: MemberId, amount: number) => void;
}) {
  const balances = calculateMemberBalances(expenses, settlements);
  const transfers = simplifyDebts(balances);
  const mySummary = balances.find((b) => b.memberId === currentUser)!;
  const me = getMemberById(currentUser);

  // Transfers involving current user
  const myDebts = transfers.filter((t) => t.from === currentUser);
  const myCredits = transfers.filter((t) => t.to === currentUser);

  // Total expenses this Jalali month
  const thisMonthExpenses = expenses.filter(
    (e) =>
      e.jalaliDate.year === currentMonth.year &&
      e.jalaliDate.month === currentMonth.month
  );
  const thisMonthTotal = thisMonthExpenses.reduce((acc, e) => acc + e.amount, 0);

  // Low stock count (shared items or current user's personal items)
  const lowStockItems = inventory.filter(
    (item) =>
      item.quantity <= item.minThreshold &&
      (item.ownership === 'مشترک' || item.ownerId === currentUser)
  );

  const recentActivities = activities.slice(0, 5);

  const isDebtor = mySummary.netBalance < -10;
  const isCreditor = mySummary.netBalance > 10;

  return (
    <div className="space-y-6 pb-24 md:pb-10">
      {/* Primary Balance Card («وضعیت شما») */}
      <section
        aria-label="وضعیت مالی شما"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <MemberAvatar memberId={currentUser} size="lg" />
            <div className="min-w-0">
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                وضعیت شما در اتاق
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                {me.fullName}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAddExpense}
            className="min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>ثبت هزینه جدید</span>
          </button>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
            {isDebtor
              ? 'مجموع بدهی فعلی شما:'
              : isCreditor
              ? 'مجموع طلب فعلی شما:'
              : 'وضعیت حساب:'}
          </span>

          {isDebtor && (
            <div className="text-2xl sm:text-3xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {formatToman(Math.abs(mySummary.netBalance))} بدهکار
            </div>
          )}
          {isCreditor && (
            <div className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatToman(mySummary.netBalance)} طلبکار
            </div>
          )}
          {!isDebtor && !isCreditor && (
            <div className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <span>حساب شما صاف است</span>
            </div>
          )}
        </div>

        {/* Who the user should pay / who should pay the user */}
        {(myDebts.length > 0 || myCredits.length > 0) && (
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {myDebts.length > 0
                ? 'به چه کسانی باید پرداخت کنید:'
                : 'چه کسانی باید به شما پرداخت کنند:'}
            </h3>

            {myDebts.map((t) => {
              const target = getMemberById(t.to);
              return (
                <div
                  key={`${t.from}-${t.to}`}
                  className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 px-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MemberAvatar memberId={t.to} size="sm" />
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug">
                      پرداخت به <span className="font-bold">{target.fullName}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 mr-auto shrink-0">
                    <span className="text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                      {formatToman(t.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onQuickSettle(t.from, t.to, t.amount)}
                      className="min-h-[38px] px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-600 text-xs font-bold text-teal-700 dark:text-teal-300 rounded-lg transition-colors whitespace-nowrap"
                    >
                      ثبت پرداخت
                    </button>
                  </div>
                </div>
              );
            })}

            {myCredits.map((t) => {
              const debtor = getMemberById(t.from);
              return (
                <div
                  key={`${t.from}-${t.to}`}
                  className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 px-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MemberAvatar memberId={t.from} size="sm" />
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug">
                      دریافت از <span className="font-bold">{debtor.fullName}</span>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mr-auto shrink-0 whitespace-nowrap">
                    {formatToman(t.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Summary Metric Cards Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('expenses')}
          className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500/50 rounded-2xl p-5 transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium">
              مجموع هزینه‌های {formatJalaliMonthYear(currentMonth.year, currentMonth.month)}
            </span>
            <Receipt className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatToman(thisMonthTotal)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <span>{toPersianDigits(thisMonthExpenses.length)} مورد ثبت‌شده</span>
            <ArrowLeft className="w-3.5 h-3.5 mr-auto" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('inventory')}
          className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500/50 rounded-2xl p-5 transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium">اقلام کم‌موجود در انبار</span>
            <Package className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {toPersianDigits(lowStockItems.length)} قلم
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <span>
              {lowStockItems.length > 0
                ? `نیاز به خرید: ${lowStockItems.map((i) => i.name).slice(0, 2).join('، ')}`
                : 'موجودی انبار کامل است'}
            </span>
            <ArrowLeft className="w-3.5 h-3.5 mr-auto shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('reports')}
          className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500/50 rounded-2xl p-5 transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium">گزارشات و نمودار هزینه‌ها</span>
            <BarChart3 className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100">
            تحلیل دسته‌بندی و سهم اعضا
          </div>
          <div className="mt-2 text-xs text-teal-600 dark:text-teal-400 font-medium flex items-center gap-1">
            <span>مشاهده نمودار دایره‌ای</span>
            <ArrowLeft className="w-3.5 h-3.5 mr-auto" />
          </div>
        </button>
      </section>

      {/* Low Stock Gentle Reminder Banner (if any low-stock items exist) */}
      {lowStockItems.length > 0 && (
        <section className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              <span className="font-bold">یادآوری انبار: </span>
              <span>
                موجودی «{lowStockItems.map((i) => i.name).join('، ')}» رو به اتمام است.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('inventory')}
            className="min-h-[40px] px-3.5 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-xl whitespace-nowrap shrink-0 self-start sm:self-center hover:bg-amber-100/50 transition-colors"
          >
            مشاهده لیست خرید
          </button>
        </section>
      )}

      {/* Recent Activities Feed («آخرین فعالیت‌ها») */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Clock className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <span>آخرین فعالیت‌ها</span>
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {toPersianDigits(recentActivities.length)} فعالیت اخیر اتاق
          </span>
        </div>

        {recentActivities.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              هنوز فعالیتی در اتاق ثبت نشده است.
            </p>
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>اولین هزینه را ثبت کنید</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentActivities.map((act) => (
              <div
                key={act.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3"
              >
                <MemberAvatar memberId={act.actorId} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {act.description}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
                    <span>{formatJalaliDate(act.jalaliDate)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Floating (+) Quick-Add Button */}
      <button
        type="button"
        onClick={onOpenAddExpense}
        aria-label="افزودن سریع هزینه"
        className="fixed bottom-20 md:bottom-6 left-5 z-30 w-14 h-14 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white shadow-lg shadow-teal-600/25 flex items-center justify-center active:scale-95 transition-all"
      >
        <Plus className="w-6 h-6" />
      </button>
    </div>
  );
}
