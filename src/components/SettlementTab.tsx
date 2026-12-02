import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Share2,
  Users,
  Wallet,
  Calendar,
  Archive,
  X,
  History,
  Bell,
  BellRing,
  Clock,
  PackageCheck,
  AlertTriangle,
  SlidersHorizontal,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  DebtTransfer,
  Expense,
  InventoryItem,
  JalaliDate,
  LocalNotificationRecord,
  LocalNotificationSettings,
  MemberFinancialSummary,
  MemberId,
  PersianWeekday,
  Settlement,
} from '../types';
import {
  buildLowStockNotificationPayload,
  buildWeeklyBalanceNotificationPayload,
  calculateMemberBalances,
  formatJalaliDate,
  formatJalaliMonthYear,
  formatToman,
  getMemberById,
  MEMBERS,
  PERSIAN_WEEKDAYS,
  simplifyDebts,
  toPersianDigits,
} from '../utils/dormLogic';
import { DEFAULT_TODAY_JALALI } from '../utils/seedData';
import { JalaliDatePicker, MemberAvatar, PersianNumberInput } from './SharedUI';
import { CustomScrollArea } from './ScrollIndicator';

interface SettlementTabProps {
  currentUser: MemberId;
  expenses: Expense[];
  settlements: Settlement[];
  inventory: InventoryItem[];
  archivedMonths: string[];
  notificationSettings: LocalNotificationSettings;
  onUpdateNotificationSettings: (next: LocalNotificationSettings) => void;
  notificationLog: LocalNotificationRecord[];
  onTriggerLocalNotification: (kind: 'weekly_balance' | 'low_stock') => void;
  onClearNotificationLog: () => void;
  onRecordSettlement: (payment: Omit<Settlement, 'id' | 'createdAt' | 'recordedBy'>) => void;
  onArchiveMonth: (monthKey: string) => void;
  onShowToast: (msg: string) => void;
  prefillTransfer?: DebtTransfer | null;
  onClearPrefill?: () => void;
}

export const SettlementTab: React.FC<SettlementTabProps> = ({
  currentUser,
  expenses,
  settlements,
  inventory,
  archivedMonths,
  notificationSettings,
  onUpdateNotificationSettings,
  notificationLog,
  onTriggerLocalNotification,
  onClearNotificationLog,
  onRecordSettlement,
  onArchiveMonth,
  onShowToast,
  prefillTransfer,
  onClearPrefill,
}) => {
  const [subView, setSubView] = useState<'overview' | 'notifications'>('overview');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('all');
  const [browserPermission, setBrowserPermission] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return window.Notification.permission;
    }
    return 'unsupported';
  });

  // Pairwise modal state
  const [pairMemberA, setPairMemberA] = useState<MemberId>('hakim');
  const [pairMemberB, setPairMemberB] = useState<MemberId>('marzani');
  const [showPairwiseModal, setShowPairwiseModal] = useState(false);

  // Record payment modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(Boolean(prefillTransfer));
  const [fromMember, setFromMember] = useState<MemberId>(
    prefillTransfer?.from || currentUser
  );
  const [toMember, setToMember] = useState<MemberId>(
    prefillTransfer?.to || (currentUser === 'hakim' ? 'vahedi' : 'hakim')
  );
  const [payAmount, setPayAmount] = useState<number>(prefillTransfer?.amount || 0);
  const [payDate, setPayDate] = useState<JalaliDate>(DEFAULT_TODAY_JALALI);
  const [payNote, setPayNote] = useState<string>('');
  const [payError, setPayError] = useState<string | null>(null);

  React.useEffect(() => {
    if (prefillTransfer) {
      setFromMember(prefillTransfer.from);
      setToMember(prefillTransfer.to);
      setPayAmount(prefillTransfer.amount);
      setIsPaymentModalOpen(true);
    }
  }, [prefillTransfer]);

  const availableMonthsMap = new Map<string, { year: number; month: number }>();
  expenses.forEach((e) => {
    const k = `${e.jalaliDate.year}/${String(e.jalaliDate.month).padStart(2, '0')}`;
    availableMonthsMap.set(k, { year: e.jalaliDate.year, month: e.jalaliDate.month });
  });
  settlements.forEach((s) => {
    const k = `${s.jalaliDate.year}/${String(s.jalaliDate.month).padStart(2, '0')}`;
    availableMonthsMap.set(k, { year: s.jalaliDate.year, month: s.jalaliDate.month });
  });
  const availableMonths = Array.from(availableMonthsMap.entries()).sort((a, b) =>
    b[0].localeCompare(a[0])
  );

  const filterMonth =
    selectedMonthKey === 'all' ? null : availableMonthsMap.get(selectedMonthKey) || null;

  const balances: MemberFinancialSummary[] = calculateMemberBalances(
    expenses,
    settlements,
    filterMonth
  );
  const simplifiedTransfers: DebtTransfer[] = simplifyDebts(balances);

  const weeklyPreview = buildWeeklyBalanceNotificationPayload(
    currentUser,
    balances,
    simplifiedTransfers
  );
  const lowStockPreview = buildLowStockNotificationPayload(inventory);

  const handleRequestBrowserPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      onShowToast('مرورگر فعلی از اعلان سیستمی پشتیبانی نمی‌کند؛ اعلان‌های محلی داخل برنامه فعال هستند.');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPermission(result);
      if (result === 'granted') {
        onShowToast('مجوز اعلان‌های محلی مرورگر با موفقیت فعال شد.');
      } else {
        onShowToast('اعلان‌ها از طریق سیستم اعلان داخلی برنامه نمایش داده می‌شوند.');
      }
    } catch {
      onShowToast('اعلان‌های محلی در داخل برنامه فعال شدند.');
    }
  };

  const toggleWeeklyReminder = () => {
    const nextVal = !notificationSettings.weeklyBalanceReminderEnabled;
    onUpdateNotificationSettings({
      ...notificationSettings,
      weeklyBalanceReminderEnabled: nextVal,
    });
    onShowToast(
      nextVal
        ? `یادآور هفتگی تسویه‌حساب (${notificationSettings.weeklyReminderDay}‌ها ساعت ${toPersianDigits(
            notificationSettings.weeklyReminderTime
          )}) فعال شد.`
        : 'یادآور هفتگی تسویه‌حساب غیرفعال شد.'
    );
  };

  const toggleLowStockNotification = () => {
    const nextVal = !notificationSettings.lowStockNotificationEnabled;
    onUpdateNotificationSettings({
      ...notificationSettings,
      lowStockNotificationEnabled: nextVal,
    });
    onShowToast(
      nextVal
        ? 'اعلان محلی کمبود موجودی انبار فعال شد.'
        : 'اعلان محلی کمبود موجودی انبار غیرفعال شد.'
    );
  };

  const openSettleWithTransfer = (t: DebtTransfer) => {
    setFromMember(t.from);
    setToMember(t.to);
    setPayAmount(t.amount);
    setPayDate(DEFAULT_TODAY_JALALI);
    setPayNote('تسویه حساب پیشنهادی اتاق');
    setIsPaymentModalOpen(true);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    if (fromMember === toMember) {
      setPayError('پرداخت‌کننده و دریافت‌کننده نمی‌توانند یک نفر باشند.');
      return;
    }
    if (payAmount <= 0) {
      setPayError('لطفاً مبلغ پرداختی بیشتر از صفر تومان وارد کنید.');
      return;
    }
    onRecordSettlement({
      fromMemberId: fromMember,
      toMemberId: toMember,
      amount: payAmount,
      jalaliDate: payDate,
      note: payNote.trim() || undefined,
    });
    setIsPaymentModalOpen(false);
    setPayAmount(0);
    setPayNote('');
    setPayError(null);
    if (onClearPrefill) onClearPrefill();
  };

  const handleShareSummary = async () => {
    const monthTitle = filterMonth
      ? formatJalaliMonthYear(filterMonth.year, filterMonth.month)
      : 'کل دوره‌ها';
    const lines: string[] = [`📊 خلاصه وضعیت حساب اتاق (${monthTitle}):`, ''];
    balances.forEach((b) => {
      const name = getMemberById(b.memberId).fullName;
      if (b.netBalance > 10) {
        lines.push(`🟢 ${name}: ${formatToman(b.netBalance)} طلبکار`);
      } else if (b.netBalance < -10) {
        lines.push(`🔴 ${name}: ${formatToman(Math.abs(b.netBalance))} بدهکار`);
      } else {
        lines.push(`⚪ ${name}: تسویه (حساب صاف)`);
      }
    });

    if (simplifiedTransfers.length > 0) {
      lines.push('');
      lines.push('🔄 پرداخت‌های لازم برای صاف شدن کل حساب‌ها:');
      simplifiedTransfers.forEach((t) => {
        lines.push(
          `• ${getMemberById(t.from).fullName} ← ${formatToman(t.amount)} به ${
            getMemberById(t.to).fullName
          }`
        );
      });
    }

    const summaryText = lines.join('\n');
    try {
      await navigator.clipboard.writeText(summaryText);
      onShowToast('خلاصه وضعیت حساب‌ها کپی شد (آماده ارسال در گروه تلگرام یا واتساپ).');
    } catch {
      onShowToast('خلاصه حساب آماده اشتراک‌گذاری است.');
    }
  };

  // Compute pairwise history between pairMemberA and pairMemberB
  const pairwiseEntries: {
    id: string;
    title: string;
    dateStr: string;
    from: MemberId;
    to: MemberId;
    amount: number;
  }[] = [];
  let netAtoB = 0;

  for (const exp of expenses) {
    const totalPaidInExp = exp.payers.reduce((s, p) => s + p.amount, 0);
    if (totalPaidInExp <= 0) continue;
    const paidByA = exp.payers.find((p) => p.memberId === pairMemberA)?.amount || 0;
    const paidByB = exp.payers.find((p) => p.memberId === pairMemberB)?.amount || 0;
    const shareOfA = exp.participants.find((p) => p.memberId === pairMemberA)?.amount || 0;
    const shareOfB = exp.participants.find((p) => p.memberId === pairMemberB)?.amount || 0;

    if (paidByA > 0 && shareOfB > 0) {
      const bOwesA = Math.round(shareOfB * (paidByA / totalPaidInExp));
      if (bOwesA > 0) {
        pairwiseEntries.push({
          id: `${exp.id}-ab`,
          title: exp.title,
          dateStr: formatJalaliDate(exp.jalaliDate),
          from: pairMemberB,
          to: pairMemberA,
          amount: bOwesA,
        });
        netAtoB += bOwesA;
      }
    }
    if (paidByB > 0 && shareOfA > 0) {
      const aOwesB = Math.round(shareOfA * (paidByB / totalPaidInExp));
      if (aOwesB > 0) {
        pairwiseEntries.push({
          id: `${exp.id}-ba`,
          title: exp.title,
          dateStr: formatJalaliDate(exp.jalaliDate),
          from: pairMemberA,
          to: pairMemberB,
          amount: aOwesB,
        });
        netAtoB -= aOwesB;
      }
    }
  }
  for (const st of settlements) {
    if (st.fromMemberId === pairMemberB && st.toMemberId === pairMemberA) {
      pairwiseEntries.push({
        id: st.id,
        title: st.note ? `تسویه: ${st.note}` : 'ثبت پرداخت تسویه',
        dateStr: formatJalaliDate(st.jalaliDate),
        from: pairMemberB,
        to: pairMemberA,
        amount: st.amount,
      });
      netAtoB -= st.amount;
    } else if (st.fromMemberId === pairMemberA && st.toMemberId === pairMemberB) {
      pairwiseEntries.push({
        id: st.id,
        title: st.note ? `تسویه: ${st.note}` : 'ثبت پرداخت تسویه',
        dateStr: formatJalaliDate(st.jalaliDate),
        from: pairMemberA,
        to: pairMemberB,
        amount: st.amount,
      });
      netAtoB += st.amount;
    }
  }

  return (
    <div className="space-y-6 pb-24 md:pb-10">
      {/* Sub-navigation switcher inside تسویه‌حساب tab */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-2 gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSubView('overview')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
              subView === 'overview'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>وضعیت و تسویه‌حساب</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('notifications')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
              subView === 'notifications'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BellRing className="w-4 h-4" />
            <span>تنظیمات اعلان‌ها</span>
            {(notificationSettings.weeklyBalanceReminderEnabled ||
              notificationSettings.lowStockNotificationEnabled) && (
              <span
                className={`w-2 h-2 rounded-full ${
                  subView === 'notifications' ? 'bg-white' : 'bg-teal-500'
                }`}
              />
            )}
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 px-1">
          <button
            type="button"
            onClick={handleShareSummary}
            className="min-h-[40px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:border-teal-500"
          >
            <Share2 className="w-3.5 h-3.5 text-teal-600" />
            <span>اشتراک‌گذاری خلاصه</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPaymentModalOpen(true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>ثبت پرداخت</span>
          </button>
        </div>
      </div>

      {subView === 'notifications' ? (
        /* Dedicated Notification & Reminder Settings Screen inside Settlement Tab */
        <div className="space-y-5" aria-label="صفحه تنظیمات اعلان‌ها و یادآورها">
          {/* Header Banner */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0">
                  <BellRing className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    تنظیمات یادآور هفتگی و اعلان‌های محلی
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    اعلان‌های محلی (Local Notifications) برای یادآوری تراز حساب هفتگی و هشدار اتمام موجودی کالاهای انبار روی دستگاه شما تنظیم می‌شوند.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSubView('overview')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 self-start sm:self-center shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                بازگشت به تسویه‌حساب
              </button>
            </div>

            {/* Device / Browser Local Notification Permission bar */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
                <div className="text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    وضعیت سیستم اعلان محلی:{' '}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {browserPermission === 'granted'
                      ? 'اعلان سیستمی مرورگر و اعلان داخلی برنامه هر دو فعال هستند'
                      : 'اعلان محلی درون‌برنامه‌ای فعال است (امکان فعال‌سازی اعلان مرورگر)'}
                  </span>
                </div>
              </div>

              {browserPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={handleRequestBrowserPermission}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shrink-0"
                >
                  فعال‌سازی مجوز مرورگر
                </button>
              )}
            </div>
          </section>

          {/* Toggle 1: Weekly Balance Reminder Card */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    یادآور هفتگی تسویه‌حساب
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    ارسال خودکار خلاصه وضعیت بدهی یا طلب شما در پایان هر هفته برای جلوگیری از انباشته شدن حساب‌ها
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={notificationSettings.weeklyBalanceReminderEnabled}
                aria-label="تغییر وضعیت یادآور هفتگی تسویه‌حساب"
                onClick={toggleWeeklyReminder}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  notificationSettings.weeklyBalanceReminderEnabled
                    ? 'bg-teal-600'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                    notificationSettings.weeklyBalanceReminderEnabled
                      ? '-translate-x-5'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 transition-opacity ${
                notificationSettings.weeklyBalanceReminderEnabled
                  ? 'opacity-100'
                  : 'opacity-50 pointer-events-none'
              }`}
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                  روز ارسال یادآور هفتگی
                </label>
                <select
                  aria-label="روز ارسال یادآور هفتگی"
                  value={notificationSettings.weeklyReminderDay}
                  onChange={(e) =>
                    onUpdateNotificationSettings({
                      ...notificationSettings,
                      weeklyReminderDay: e.target.value as PersianWeekday,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                >
                  {PERSIAN_WEEKDAYS.map((day) => (
                    <option key={day} value={day}>
                      هر هفته {day}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                  ساعت یادآوری
                </label>
                <select
                  aria-label="ساعت یادآوری"
                  value={notificationSettings.weeklyReminderTime}
                  onChange={(e) =>
                    onUpdateNotificationSettings({
                      ...notificationSettings,
                      weeklyReminderTime: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                >
                  {['18:00', '20:00', '21:00', '22:00'].map((t) => (
                    <option key={t} value={t}>
                      ساعت {toPersianDigits(t)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Preview & Test Dispatch for Weekly Balance Reminder */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-teal-700 dark:text-teal-300">
                  پیش‌نمایش اعلان تراز فعلی شما ({getMemberById(currentUser).fullName}):
                </span>
                <span className="text-[11px] text-slate-500">
                  زمان‌بندی: {notificationSettings.weeklyReminderDay}‌ها ساعت{' '}
                  {toPersianDigits(notificationSettings.weeklyReminderTime)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {weeklyPreview.title}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {weeklyPreview.body}
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onTriggerLocalNotification('weekly_balance')}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ارسال آزمایشی اعلان تراز هفتگی</span>
                </button>
              </div>
            </div>
          </section>

          {/* Toggle 2: Low-Stock Inventory Notification Card */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    اعلان کمبود موجودی انبار
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    ارسال اعلان محلی به محض اینکه موجودی هر یک از اقلام مشترک اتاق به حد نصاب یا کمتر برسد
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={notificationSettings.lowStockNotificationEnabled}
                aria-label="تغییر وضعیت اعلان کمبود موجودی انبار"
                onClick={toggleLowStockNotification}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  notificationSettings.lowStockNotificationEnabled
                    ? 'bg-teal-600'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                    notificationSettings.lowStockNotificationEnabled
                      ? '-translate-x-5'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 transition-opacity ${
                notificationSettings.lowStockNotificationEnabled
                  ? 'opacity-100'
                  : 'opacity-50 pointer-events-none'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  onUpdateNotificationSettings({
                    ...notificationSettings,
                    lowStockAlertMode: 'instant',
                  })
                }
                className={`p-3.5 rounded-2xl border text-right transition-colors ${
                  notificationSettings.lowStockAlertMode === 'instant'
                    ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  هشدار فوری هنگام مصرف
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  به محض رسیدن موجودی کالا به حد نصاب اعلان ارسال شود
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateNotificationSettings({
                    ...notificationSettings,
                    lowStockAlertMode: 'daily_digest',
                  })
                }
                className={`p-3.5 rounded-2xl border text-right transition-colors ${
                  notificationSettings.lowStockAlertMode === 'daily_digest'
                    ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  خلاصه روزانه اقلام کم‌موجود
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  تجمیع تمام اقلام کم‌موجود در یک اعلان روزانه
                </div>
              </button>
            </div>

            {/* Live Preview & Test Dispatch for Low Stock Notification */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  پیش‌نمایش اعلان وضعیت فعلی انبار ({toPersianDigits(lowStockPreview.lowStockCount)} قلم کم‌موجود):
                </span>
                <PackageCheck className="w-4 h-4 text-amber-600" />
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {lowStockPreview.title}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lowStockPreview.body}
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onTriggerLocalNotification('low_stock')}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ارسال آزمایشی اعلان کمبود انبار</span>
                </button>
              </div>
            </div>
          </section>

          {/* Local Notifications History Feed */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-teal-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  اعلان‌های محلی دریافت‌شده در این دستگاه ({toPersianDigits(notificationLog.length)})
                </h3>
              </div>
              {notificationLog.length > 0 && (
                <button
                  type="button"
                  onClick={onClearNotificationLog}
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  پاک کردن تاریخچه
                </button>
              )}
            </div>

            {notificationLog.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                هنوز اعلان محلی ثبت نشده است. با دکمه‌های «ارسال آزمایشی» بالا می‌توانید عملکرد اعلان‌ها را بررسی کنید.
              </p>
            ) : (
              <div className="space-y-2.5">
                {notificationLog.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            item.kind === 'weekly_balance'
                              ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {item.kind === 'weekly_balance' ? 'یادآور هفتگی تراز' : 'هشدار کمبود انبار'}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                      {item.timestampStr}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          {/* Month filter pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedMonthKey('all')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${
                selectedMonthKey === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              کل دوره‌ها
            </button>
            {availableMonths.map(([mKey, mObj]) => (
              <button
                key={mKey}
                type="button"
                onClick={() => setSelectedMonthKey(mKey)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1 ${
                  selectedMonthKey === mKey
                    ? 'bg-teal-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{formatJalaliMonthYear(mObj.year, mObj.month)}</span>
                {archivedMonths.includes(mKey) && <span>(بایگانی)</span>}
              </button>
            ))}
          </div>

          {selectedMonthKey !== 'all' && filterMonth && (
            <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                {archivedMonths.includes(selectedMonthKey)
                  ? `حساب‌های ${formatJalaliMonthYear(filterMonth.year, filterMonth.month)} بسته و بایگانی شده است.`
                  : `می‌توانید پس از تسویه کامل، حساب‌های ${formatJalaliMonthYear(filterMonth.year, filterMonth.month)} را ببندید.`}
              </div>
              {!archivedMonths.includes(selectedMonthKey) && (
                <button
                  type="button"
                  onClick={() => onArchiveMonth(selectedMonthKey)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>بستن حساب این ماه</span>
                </button>
              )}
            </div>
          )}

          {/* Quick Local Notification Toggles Banner inside Overview */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    یادآورهای محلی تسویه‌حساب و انبار
                  </h2>
                  <p className="text-xs text-slate-500">
                    یادآور هفتگی: {notificationSettings.weeklyReminderDay}‌ها ساعت{' '}
                    {toPersianDigits(notificationSettings.weeklyReminderTime)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubView('notifications')}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>صفحه تنظیمات اعلان‌ها</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    یادآور هفتگی تسویه‌حساب
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {notificationSettings.weeklyBalanceReminderEnabled ? 'فعال' : 'غیرفعال'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notificationSettings.weeklyBalanceReminderEnabled}
                  aria-label="تغییر سریع یادآور هفتگی تسویه‌حساب"
                  onClick={toggleWeeklyReminder}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                    notificationSettings.weeklyBalanceReminderEnabled
                      ? 'bg-teal-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                      notificationSettings.weeklyBalanceReminderEnabled
                        ? '-translate-x-5'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    اعلان کمبود موجودی انبار
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {notificationSettings.lowStockNotificationEnabled
                      ? `فعال (${toPersianDigits(lowStockPreview.lowStockCount)} قلم کم‌موجود)`
                      : 'غیرفعال'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notificationSettings.lowStockNotificationEnabled}
                  aria-label="تغییر سریع اعلان کمبود موجودی انبار"
                  onClick={toggleLowStockNotification}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                    notificationSettings.lowStockNotificationEnabled
                      ? 'bg-teal-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                      notificationSettings.lowStockNotificationEnabled
                        ? '-translate-x-5'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Simplified Debt Transfers */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                چه کسی به چه کسی چقدر بدهکار است؟
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                ساده‌سازی‌شده با کمترین تعداد کارت‌به‌کارت بین اعضای اتاق
              </p>
            </div>

            {simplifiedTransfers.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                  حساب تمام اعضای اتاق صاف است!
                </div>
                <p className="text-xs text-slate-500">هیچ بدهی باز بین هم‌اتاقی‌ها وجود ندارد.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {simplifiedTransfers.map((t) => (
                  <div
                    key={`${t.from}-${t.to}`}
                    className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="flex items-center gap-2">
                        <MemberAvatar memberId={t.from} size="sm" />
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {getMemberById(t.from).fullName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{formatToman(t.amount)} به</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MemberAvatar memberId={t.to} size="sm" />
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {getMemberById(t.to).fullName}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setPairMemberA(t.from);
                          setPairMemberB(t.to);
                          setShowPairwiseModal(true);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                      >
                        ریز حساب دو نفر
                      </button>
                      <button
                        type="button"
                        onClick={() => openSettleWithTransfer(t)}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
                      >
                        ثبت پرداخت
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Net Balance Overview */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                تراز خالص هر یک از اعضا
              </h2>
              <button
                type="button"
                onClick={() => setShowPairwiseModal(true)}
                className="text-xs font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1"
              >
                <Users className="w-4 h-4" />
                <span>بررسی حساب دو‌به‌دو</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {balances.map((b) => {
                const member = getMemberById(b.memberId);
                const isPos = b.netBalance > 10;
                const isNeg = b.netBalance < -10;
                return (
                  <div
                    key={b.memberId}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar memberId={b.memberId} size="md" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {member.fullName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          پرداختی: {formatToman(b.totalPaid)} · سهم: {formatToman(b.totalShare)}
                        </div>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <div
                        className={`text-base font-bold tabular-nums ${
                          isPos
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isNeg
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {isPos
                          ? `+${formatToman(b.netBalance)}`
                          : isNeg
                          ? formatToman(b.netBalance)
                          : '۰ تومان'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {isPos ? 'طلبکار' : isNeg ? 'بدهکار' : 'حساب صاف'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Settlement History */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-slate-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                تاریخچه پرداخت‌های تسویه ({toPersianDigits(settlements.length)})
              </h2>
            </div>

            {settlements.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                هنوز پرداختی بابت تسویه حساب ثبت نشده است.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {settlements.map((st) => (
                  <div
                    key={st.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {getMemberById(st.fromMemberId).fullName} ←{' '}
                        {getMemberById(st.toMemberId).fullName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatJalaliDate(st.jalaliDate)}
                        {st.note ? ` · ${st.note}` : ''}
                      </div>
                    </div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                      {formatToman(st.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Pairwise Detail Modal */}
      {showPairwiseModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ریز حساب دو نفر"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <CustomScrollArea
            indicatorId="pairwise-modal"
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-[90vh]"
            contentClassName="p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                ریز تراکنش‌های بین دو نفر
              </h3>
              <button
                type="button"
                onClick={() => setShowPairwiseModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">نفر اول</label>
                <select
                  value={pairMemberA}
                  onChange={(e) => setPairMemberA(e.target.value as MemberId)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  {MEMBERS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">نفر دوم</label>
                <select
                  value={pairMemberB}
                  onChange={(e) => setPairMemberB(e.target.value as MemberId)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  {MEMBERS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {pairMemberA === pairMemberB ? (
              <p className="text-xs text-amber-600 text-center py-4">
                لطفاً دو عضو متفاوت را انتخاب کنید.
              </p>
            ) : (
              <>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-center">
                  <div className="text-xs text-slate-500 mb-1">تراز مستقیم این دو نفر:</div>
                  {Math.abs(netAtoB) <= 10 ? (
                    <div className="text-base font-bold text-slate-800 dark:text-slate-200">
                      حساب مستقیم این دو نفر صاف است
                    </div>
                  ) : netAtoB > 0 ? (
                    <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {getMemberById(pairMemberB).fullName} مبلغ {formatToman(netAtoB)} به{' '}
                      {getMemberById(pairMemberA).fullName} بدهکار است
                    </div>
                  ) : (
                    <div className="text-base font-bold text-rose-600 dark:text-rose-400">
                      {getMemberById(pairMemberA).fullName} مبلغ{' '}
                      {formatToman(Math.abs(netAtoB))} به{' '}
                      {getMemberById(pairMemberB).fullName} بدهکار است
                    </div>
                  )}
                </div>

                <CustomScrollArea
                  indicatorId="pairwise-list"
                  className="max-h-64"
                  contentClassName="divide-y divide-slate-100 dark:divide-slate-800"
                >
                  {pairwiseEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {entry.title}
                        </div>
                        <div className="text-slate-500">
                          {entry.dateStr} · سهم {getMemberById(entry.from).fullName} به{' '}
                          {getMemberById(entry.to).fullName}
                        </div>
                      </div>
                      <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        {formatToman(entry.amount)}
                      </span>
                    </div>
                  ))}
                </CustomScrollArea>
              </>
            )}
          </CustomScrollArea>
        </div>
      )}

      {/* Record Payment Modal */}
      {isPaymentModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ثبت پرداخت تسویه"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <CustomScrollArea
            indicatorId="payment-modal"
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-[92vh]"
            contentClassName="p-6"
          >
          <form
            onSubmit={handlePaymentSubmit}
            noValidate
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                ثبت پرداخت تسویه‌حساب
              </h3>
              <button
                type="button"
                aria-label="بستن فرم تسویه"
                onClick={() => {
                  setIsPaymentModalOpen(false);
                  setPayError(null);
                  if (onClearPrefill) onClearPrefill();
                }}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {payError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-600 dark:text-rose-300">
                {payError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                پرداخت‌کننده (بدهکار)
              </label>
              <select
                value={fromMember}
                onChange={(e) => setFromMember(e.target.value as MemberId)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold"
              >
                {MEMBERS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                دریافت‌کننده (طلبکار)
              </label>
              <select
                value={toMember}
                onChange={(e) => setToMember(e.target.value as MemberId)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold"
              >
                {MEMBERS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>

            <PersianNumberInput
              label="مبلغ پرداخت‌شده"
              value={payAmount}
              onChange={setPayAmount}
              suffix="تومان"
            />

            <JalaliDatePicker value={payDate} onChange={setPayDate} />

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                توضیح (مثلاً شماره پیگیری یا کارت‌به‌کارت)
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="اختیاری..."
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm"
              >
                ثبت تسویه
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPaymentModalOpen(false);
                  if (onClearPrefill) onClearPrefill();
                }}
                className="min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm"
              >
                انصراف
              </button>
            </div>
          </form>
          </CustomScrollArea>
        </div>
      )}
    </div>
  );
};
