import React, { useEffect, useState } from 'react';
import { Expense, Settlement, ExpenseCategory } from '../types';
import {
  getMemberById,
  formatToman,
  toPersianDigits,
  formatJalaliMonthYear,
  calculateCategoryBreakdown,
  calculateMemberBalances,
  computeClampedBarPercent,
} from '../utils/dormLogic';
import { MemberAvatar } from './SharedUI';
import { PieChart, BarChart3, TrendingUp, TrendingDown } from 'lucide-react';

export function ReportsTab({
  expenses,
  settlements,
}: {
  expenses: Expense[];
  settlements: Settlement[];
}) {
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('ALL');
  const [activeCategory, setActiveCategory] = useState<ExpenseCategory | null>(
    null
  );
  const [barsReady, setBarsReady] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setBarsReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Extract unique Jalali months from expenses
  const availableMonths: {
    key: string;
    year: number;
    month: number;
    label: string;
  }[] = [];
  expenses.forEach((e) => {
    const key = `${e.jalaliDate.year}-${e.jalaliDate.month}`;
    if (!availableMonths.some((m) => m.key === key)) {
      availableMonths.push({
        key,
        year: e.jalaliDate.year,
        month: e.jalaliDate.month,
        label: formatJalaliMonthYear(e.jalaliDate.year, e.jalaliDate.month),
      });
    }
  });

  const activeFilter =
    selectedMonthKey === 'ALL'
      ? null
      : availableMonths.find((m) => m.key === selectedMonthKey) || null;

  const categoryBreakdown = calculateCategoryBreakdown(expenses, activeFilter);
  const memberBalances = calculateMemberBalances(
    expenses,
    settlements,
    activeFilter
  );

  const totalSpent = categoryBreakdown.reduce((acc, c) => acc + c.amount, 0);

  // Build SVG Donut / Pie Chart slices
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const pieSlices = categoryBreakdown
    .filter((c) => c.amount > 0)
    .map((item) => {
      const strokeDasharray = `${
        (item.percentage / 100) * circumference
      } ${circumference}`;
      const strokeDashoffset = -((cumulativePercent / 100) * circumference);
      cumulativePercent += item.percentage;
      return {
        ...item,
        strokeDasharray,
        strokeDashoffset,
      };
    });

  // Maximum absolute balance for comparative horizontal bar scaling
  const maxAbsNetBalance = Math.max(
    1,
    ...memberBalances.map((b) => Math.abs(b.netBalance))
  );

  // Maximum paid/share for comparative paid vs share bars
  const maxPaidOrShare = Math.max(
    1,
    ...memberBalances.map((b) => Math.max(b.totalPaid, b.totalShare))
  );

  const highlightedCategory = activeCategory
    ? categoryBreakdown.find((c) => c.category === activeCategory)
    : null;

  return (
    <div className="space-y-6 pb-24 md:pb-10 select-none">
      {/* Header & Period Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            گزارشات و نمودارهای مالی اتاق
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            تحلیل سهم دسته‌بندی هزینه‌ها و مقایسه میزان بدهی یا طلب هر فرد
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="report-period-select"
            className="text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            بازه گزارش:
          </label>
          <select
            id="report-period-select"
            value={selectedMonthKey}
            onChange={(e) => setSelectedMonthKey(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-teal-600"
          >
            <option value="ALL">کل دوره‌ها (همه ماه‌ها)</option>
            {availableMonths.map((m) => (
              <option key={m.key} value={m.key}>
                ماه {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Section 1: Category Breakdown Pie Chart («نمودار دایره‌ای هزینه‌ها بر اساس دسته‌بندی») */}
      <section
        aria-label="نمودار دایره‌ای هزینه‌ها بر اساس دسته‌بندی"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-6"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <PieChart className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              نمودار دایره‌ای هزینه‌ها بر اساس دسته‌بندی
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            مجموع کل: {formatToman(totalSpent)}
          </span>
        </div>

        {totalSpent === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            در این بازه زمانی هزینه‌ای برای نمایش نمودار ثبت نشده است.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Interactive SVG Donut/Pie Chart (zero native blue highlight) */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center select-none">
              <div className="relative w-56 h-56 flex items-center justify-center select-none">
                <svg
                  viewBox="0 0 200 200"
                  className="w-full h-full -rotate-90 transform overflow-visible select-none outline-none"
                  style={{ outline: 'none', WebkitTapHighlightColor: 'transparent' }}
                  role="img"
                  aria-label="نمودار دایره‌ای تفکیک هزینه‌ها"
                >
                  <circle
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="28"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  {pieSlices.map((slice) => {
                    const isSelected = activeCategory === slice.category;
                    return (
                      <circle
                        key={slice.category}
                        cx="100"
                        cy="100"
                        r={radius}
                        fill="transparent"
                        stroke={slice.color}
                        strokeWidth={isSelected ? '34' : '28'}
                        strokeDasharray={slice.strokeDasharray}
                        strokeDashoffset={slice.strokeDashoffset}
                        tabIndex={-1}
                        style={{ outline: 'none', WebkitTapHighlightColor: 'transparent' }}
                        className="cursor-pointer transition-all duration-200 hover:opacity-90 outline-none select-none"
                        onClick={() =>
                          setActiveCategory(
                            isSelected ? null : slice.category
                          )
                        }
                      />
                    );
                  })}
                </svg>

                {/* Center Button inside Donut (clean reset without any blue selection) */}
                <button
                  type="button"
                  onClick={() => setActiveCategory(null)}
                  aria-label={
                    highlightedCategory
                      ? 'نمایش مجموع کل هزینه‌ها'
                      : 'مجموع کل هزینه‌ها'
                  }
                  className="absolute w-32 h-32 rounded-full flex flex-col items-center justify-center text-center px-3 select-none outline-none bg-transparent hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {highlightedCategory
                      ? `دسته ${highlightedCategory.category}`
                      : 'مجموع هزینه‌ها'}
                  </span>
                  <span className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {formatToman(
                      highlightedCategory
                        ? highlightedCategory.amount
                        : totalSpent
                    )}
                  </span>
                  {highlightedCategory && (
                    <span className="text-xs font-bold text-teal-600 dark:text-teal-400 tabular-nums mt-0.5">
                      {toPersianDigits(highlightedCategory.percentage)}٪ از کل
                    </span>
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
                برای مشاهده جزئیات هر بخش روی نمودار یا ردیف دسته بزنید
              </p>
            </div>

            {/* Category Legend & Detailed Rows */}
            <div className="lg:col-span-7 divide-y divide-slate-100 dark:divide-slate-800">
              {categoryBreakdown.map((item) => {
                const isSelected = activeCategory === item.category;
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() =>
                      setActiveCategory(isSelected ? null : item.category)
                    }
                    className={`w-full py-3.5 px-3 first:pt-2 last:pb-2 rounded-xl text-right flex items-center justify-between gap-4 transition-colors ${
                      isSelected
                        ? 'bg-slate-100 dark:bg-slate-800/80'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {item.category}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {toPersianDigits(item.count)} مورد ثبت‌شده
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-left">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatToman(item.amount)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {toPersianDigits(item.percentage)}٪ از کل
                        </div>
                      </div>

                      <div className="w-20 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden hidden sm:block">
                        <div
                          className="h-full rounded-full transition-all duration-500 ease-out"
                          style={{
                            width: barsReady
                              ? `${computeClampedBarPercent(item.percentage, 100)}%`
                              : '0%',
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Comparative Debt / Credit Chart for Each Member («مقایسه میزان بدهی یا طلب هر فرد») */}
      <section
        aria-label="نمودار مقایسه‌ای میزان بدهی یا طلب هر فرد"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                مقایسه میزان بدهی یا طلب هر فرد
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                نمایش مقایسه‌ای وضعیت تراز خالص ۵ عضو اتاق (سبز = طلبکار، قرمز = بدهکار)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="w-4 h-4" />
              <span>طلبکار (بستانکار)</span>
            </span>
            <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <TrendingDown className="w-4 h-4" />
              <span>بدهکار</span>
            </span>
          </div>
        </div>

        <div className="space-y-4 pt-2">
          {memberBalances.map((b) => {
            const member = getMemberById(b.memberId);
            const isCreditor = b.netBalance > 10;
            const isDebtor = b.netBalance < -10;
            // Clamped pill progress bar: semicircular ends + straight rectangular middle, never 100% full (max 93%)
            const pillFillPercent = computeClampedBarPercent(
              Math.abs(b.netBalance),
              maxAbsNetBalance,
              6,
              93
            );

            return (
              <div
                key={b.memberId}
                className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar memberId={b.memberId} size="sm" />
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {member.fullName}
                    </span>
                  </div>

                  <div className="text-left shrink-0">
                    {isCreditor && (
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        +{formatToman(b.netBalance)} طلبکار
                      </span>
                    )}
                    {isDebtor && (
                      <span className="text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        {formatToman(Math.abs(b.netBalance))} بدهکار
                      </span>
                    )}
                    {!isCreditor && !isDebtor && (
                      <span className="text-xs font-medium text-slate-500">
                        حساب صاف (۰ تومان)
                      </span>
                    )}
                  </div>
                </div>

                {/* Pill-shaped Credit / Debt Progress Bar (semicircular ends + rectangular middle, clamped <= 93%) */}
                <div
                  data-balance-pill={b.memberId}
                  data-fill-percent={pillFillPercent}
                  className="relative w-full h-4 bg-slate-200/80 dark:bg-slate-700/60 rounded-full overflow-hidden p-0.5"
                >
                  {(isCreditor || isDebtor) && (
                    <div
                      className={`h-full rounded-full transition-all duration-500 ease-out ${
                        isCreditor
                          ? 'bg-emerald-500 dark:bg-emerald-400'
                          : 'bg-rose-500 dark:bg-rose-400'
                      }`}
                      style={{
                        width: barsReady ? `${pillFillPercent}%` : '0%',
                      }}
                    />
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>مجموع پرداخت‌شده: {formatToman(b.totalPaid)}</span>
                  <span>سهم از هزینه‌ها: {formatToman(b.totalShare)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: Paid vs Share Comparison Table & Bars («مقایسه کل پرداختی با سهم واقعی هر عضو») */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            مقایسه پرداختی کل در برابر سهم مصرفی هر نفر
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            چه کسی بیشتر از سهم خود خرج کرده و چه کسی کمتر پرداخت کرده است
          </p>
        </div>

        <div className="space-y-5 pt-2">
          {memberBalances.map((b) => {
            const member = getMemberById(b.memberId);
            const paidPct = computeClampedBarPercent(b.totalPaid, maxPaidOrShare, 6, 93);
            const sharePct = computeClampedBarPercent(b.totalShare, maxPaidOrShare, 6, 93);

            return (
              <div key={b.memberId} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {member.fullName}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    پرداختی: {formatToman(b.totalPaid)} / سهم: {formatToman(b.totalShare)}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-16 text-[11px] text-slate-500">پرداختی</span>
                    <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-600 dark:bg-teal-400 rounded-full transition-all duration-500 ease-out"
                        style={{ width: barsReady ? `${paidPct}%` : '0%' }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-16 text-[11px] text-slate-500">سهم مصرف</span>
                    <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-400 dark:bg-slate-500 rounded-full transition-all duration-500 ease-out"
                        style={{ width: barsReady ? `${sharePct}%` : '0%' }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
