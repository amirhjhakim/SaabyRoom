import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Package,
  Receipt,
  Wallet,
} from 'lucide-react';
import { ActivityLog, Expense, JalaliDate, Settlement } from '../types';
import {
  buildDailyCalendarReport,
  formatJalaliDate,
  formatJalaliMonthYear,
  formatToman,
  getGregorianShortLabel,
  getJalaliDateKey,
  getJalaliMonthDays,
  getJalaliMonthGregorianRange,
  getJalaliMonthStartWeekday,
  getTodayJalali,
  isSameJalaliDate,
  toPersianDigits,
} from '../utils/dormLogic';
import { MemberAvatar } from './SharedUI';

const WEEKDAY_LABELS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

interface CalendarTabProps {
  activities: ActivityLog[];
  expenses: Expense[];
  settlements: Settlement[];
}

export const CalendarTab: React.FC<CalendarTabProps> = ({
  activities,
  expenses,
  settlements,
}) => {
  const today = useMemo(() => getTodayJalali(), []);
  const [viewYear, setViewYear] = useState<number>(today.year);
  const [viewMonth, setViewMonth] = useState<number>(today.month);
  const [selectedDate, setSelectedDate] = useState<JalaliDate>(today);

  // Build lookup set of Jalali date keys that have any recorded activity/expense/settlement
  const activityDateCounts = useMemo(() => {
    const map = new Map<string, number>();
    const bump = (d: JalaliDate) => {
      const k = getJalaliDateKey(d);
      map.set(k, (map.get(k) || 0) + 1);
    };
    activities.forEach((a) => bump(a.jalaliDate));
    return map;
  }, [activities]);

  const daysInMonth = getJalaliMonthDays(viewYear, viewMonth);
  const startOffset = getJalaliMonthStartWeekday(viewYear, viewMonth);
  const daysArray = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );

  const gregorianRange = useMemo(
    () => getJalaliMonthGregorianRange(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const dailyReport = useMemo(
    () => buildDailyCalendarReport(selectedDate, activities, expenses, settlements),
    [selectedDate, activities, expenses, settlements]
  );

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(today.year);
    setViewMonth(today.month);
    setSelectedDate(today);
  };

  const selectedGregorianLabel = getGregorianShortLabel(
    selectedDate.year,
    selectedDate.month,
    selectedDate.day
  );

  return (
    <div className="space-y-6 pb-24 md:pb-10">
      {/* Main Calendar Card */}
      <section
        aria-label="تقویم شمسی و میلادی فعالیت‌ها"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 space-y-5"
      >
        {/* Month Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                  {formatJalaliMonthYear(viewYear, viewMonth)}
                </h2>
                <span
                  dir="ltr"
                  className="text-xs font-medium text-slate-400 dark:text-slate-500"
                >
                  {gregorianRange}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                روی هر روز بزنید تا گزارش کامل فعالیت‌های آن روز را ببینید
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="ماه قبل"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goToday}
              className="h-9 px-3 rounded-xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100/70 dark:hover:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-bold transition-colors"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="ماه بعد"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday Header (Saturday -> Friday) */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center">
          {WEEKDAY_LABELS.map((label, idx) => (
            <div
              key={label}
              className={`py-1.5 text-xs font-bold ${
                idx === 6
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {label}
            </div>
          ))}
        </div>

        {/* Day Grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {Array.from({ length: startOffset }).map((_, idx) => (
            <div key={`pad-${idx}`} className="h-14 sm:h-16" aria-hidden="true" />
          ))}

          {daysArray.map((day) => {
            const cellDate: JalaliDate = { year: viewYear, month: viewMonth, day };
            const dateKey = getJalaliDateKey(cellDate);
            const hasActivity = (activityDateCounts.get(dateKey) || 0) > 0;
            const isToday = isSameJalaliDate(cellDate, today);
            const isSelected = isSameJalaliDate(cellDate, selectedDate);
            const gregShort = getGregorianShortLabel(viewYear, viewMonth, day);
            const isFriday = (startOffset + day - 1) % 7 === 6;

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => setSelectedDate(cellDate)}
                aria-label={`${formatJalaliDate(cellDate)} (${gregShort})`}
                aria-pressed={isSelected}
                className={`relative h-14 sm:h-16 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isSelected
                    ? 'bg-teal-600 text-white shadow-xs'
                    : isToday
                    ? 'bg-teal-50/90 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 ring-1 ring-inset ring-teal-500/60 hover:bg-teal-100/70 dark:hover:bg-teal-900/50'
                    : 'bg-slate-50/60 dark:bg-slate-800/35 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`text-sm sm:text-base font-bold leading-none tabular-nums ${
                    !isSelected && isFriday && !isToday
                      ? 'text-rose-500 dark:text-rose-400'
                      : ''
                  }`}
                >
                  {toPersianDigits(day)}
                </span>
                <span
                  dir="ltr"
                  className={`text-[9px] sm:text-[10px] leading-none font-normal ${
                    isSelected
                      ? 'text-teal-100/90'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {gregShort}
                </span>

                {hasActivity && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                      isSelected ? 'bg-white' : 'bg-teal-500 dark:bg-teal-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily Written Report Section */}
      <section
        aria-label="گزارش روزانه فعالیت‌ها"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                گزارش روز {formatJalaliDate(selectedDate)}
              </h3>
              <span
                dir="ltr"
                className="text-xs text-slate-400 dark:text-slate-500 inline-block"
              >
                {selectedGregorianLabel}
              </span>
            </div>
          </div>

          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {toPersianDigits(dailyReport.entries.length)} رویداد ثبت‌شده
          </span>
        </div>

        {/* One-line Daily Summary Strip */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Receipt className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>مجموع هزینه روز</span>
            </div>
            <div className="mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatToman(dailyReport.totalSpent)}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Package className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>تغییرات انبار</span>
            </div>
            <div className="mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {toPersianDigits(dailyReport.inventoryChangesCount)} مورد
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Wallet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>تسویه‌حساب‌ها</span>
            </div>
            <div className="mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {toPersianDigits(dailyReport.settlementsCount)} مورد
            </div>
          </div>
        </div>

        {/* Chronological Report Entries */}
        {dailyReport.entries.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <CalendarIcon className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
            <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
              در این روز فعالیتی ثبت نشده است
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              هر هزینه، تغییر موجودی انبار یا تسویه‌حسابی که در این تاریخ ثبت شود به‌صورت خودکار اینجا گزارش می‌شود.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {dailyReport.entries.map((entry) => (
              <div
                key={entry.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3"
              >
                <MemberAvatar memberId={entry.actorId} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    <span className="font-bold text-teal-700 dark:text-teal-400 tabular-nums ml-1.5">
                      {entry.timeStr} —
                    </span>
                    <span>{entry.sentence}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
