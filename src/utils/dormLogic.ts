import {
  ActivityLog,
  JalaliDate,
  ExpenseCategory,
  Expense,
  Settlement,
  MemberId,
  Member,
  MemberFinancialSummary,
  DebtTransfer,
  ParticipantShare,
  SplitMethod,
  InventoryItem,
  LocalNotificationSettings,
  PersianWeekday,
} from '../types';

export const MEMBERS: Member[] = [
  {
    id: 'hakim',
    fullName: 'امیرحسین حکیم‌الهی',
    shortName: 'امیرحسین ح.',
    initial: 'ا',
    colorHex: '#0d9488',
    bgClass: 'bg-teal-600',
    textClass: 'text-teal-700 dark:text-teal-300',
  },
  {
    id: 'marzani',
    fullName: 'سیدیاسین مرزانی',
    shortName: 'سیدیاسین م.',
    initial: 'س',
    colorHex: '#2563eb',
    bgClass: 'bg-blue-600',
    textClass: 'text-blue-700 dark:text-blue-300',
  },
  {
    id: 'mohiti',
    fullName: 'امیرحسین محیطی',
    shortName: 'امیرحسین م.',
    initial: 'ا',
    colorHex: '#7c3aed',
    bgClass: 'bg-violet-600',
    textClass: 'text-violet-700 dark:text-violet-300',
  },
  {
    id: 'sedaghat',
    fullName: 'مجتبی صداقت',
    shortName: 'مجتبی ص.',
    initial: 'م',
    colorHex: '#d97706',
    bgClass: 'bg-amber-600',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'vahedi',
    fullName: 'جلال‌الدین واحدی',
    shortName: 'جلال‌الدین و.',
    initial: 'ج',
    colorHex: '#e11d48',
    bgClass: 'bg-rose-600',
    textClass: 'text-rose-700 dark:text-rose-300',
  },
];

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'خوراکی',
  'نظافت',
  'قبض',
  'وسایل',
  'سایر',
];

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  'خوراکی': '#0d9488', // Teal
  'نظافت': '#2563eb', // Blue
  'قبض': '#d97706',   // Amber
  'وسایل': '#7c3aed', // Violet
  'سایر': '#64748b',  // Slate
};

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function getMemberById(id: MemberId): Member {
  return MEMBERS.find((m) => m.id === id) || MEMBERS[0];
}

/**
 * Converts any Persian or Arabic digits in a string to standard English digits (0-9)
 */
export function toEnglishDigits(input: string | number): string {
  const str = String(input);
  return str
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

/**
 * Parses a numeric input (which may contain Persian/Arabic digits or commas) into a clean integer
 */
export function parseNumericInput(input: string): number {
  const clean = toEnglishDigits(input).replace(/[^0-9.]/g, '');
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : Math.round(num);
}

/**
 * Converts English digits to Persian digits
 */
export function toPersianDigits(input: string | number): string {
  const str = String(input);
  return str.replace(/\d/g, (d) => PERSIAN_DIGITS[parseInt(d, 10)]);
}

/**
 * Formats a number with Persian thousands separator (٬)
 */
export function formatPersianNumber(amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  const withCommas = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  const persian = toPersianDigits(withCommas);
  return amount < 0 ? `${persian}-` : persian;
}

/**
 * Formats an amount in Iranian Toman with Persian digits and «تومان» unit
 */
export function formatToman(amount: number, showSign = false): string {
  const rounded = Math.round(amount);
  const absFormatted = formatPersianNumber(Math.abs(rounded));
  if (showSign && rounded > 0) {
    return `+${absFormatted} تومان`;
  }
  if (rounded < 0) {
    return `${absFormatted}- تومان`;
  }
  return `${absFormatted} تومان`;
}

/**
 * Formats a JalaliDate object into readable Persian string e.g. «۶ آذر ۱۴۰۵»
 */
export function formatJalaliDate(date: JalaliDate): string {
  const monthName = JALALI_MONTHS[(date.month - 1) % 12] || JALALI_MONTHS[0];
  return `${toPersianDigits(date.day)} ${monthName} ${toPersianDigits(date.year)}`;
}

/**
 * Formats a Jalali month & year key e.g. «آذر ۱۴۰۵»
 */
export function formatJalaliMonthYear(year: number, month: number): string {
  const monthName = JALALI_MONTHS[(month - 1) % 12] || JALALI_MONTHS[0];
  return `${monthName} ${toPersianDigits(year)}`;
}

/**
 * Returns number of days in a given Jalali month
 */
export function getJalaliMonthDays(year: number, month: number): number {
  if (month >= 1 && month <= 6) return 31;
  if (month >= 7 && month <= 11) return 30;
  // Esfand leap year approximation
  const isLeap = ((year + 2346) * 0.24219858156) % 1 < 0.24219858156;
  return isLeap ? 30 : 29;
}

/**
 * Compares two Jalali dates (returns positive if a > b, negative if a < b, 0 if equal)
 */
export function compareJalaliDates(a: JalaliDate, b: JalaliDate): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

/**
 * Computes participant shares for equal, custom, or percentage split methods
 */
export function calculateParticipantShares(
  totalAmount: number,
  participantIds: MemberId[],
  splitMethod: SplitMethod,
  customAmounts?: Record<MemberId, number>,
  percentages?: Record<MemberId, number>
): { shares: ParticipantShare[]; isValid: boolean; errorMessage?: string } {
  if (participantIds.length === 0) {
    return {
      shares: [],
      isValid: false,
      errorMessage: 'حداقل یک نفر باید در این هزینه سهیم باشد.',
    };
  }

  if (totalAmount <= 0) {
    return {
      shares: [],
      isValid: false,
      errorMessage: 'مبلغ کل هزینه باید بیشتر از صفر باشد.',
    };
  }

  if (splitMethod === 'equal') {
    const count = participantIds.length;
    const baseShare = Math.floor(totalAmount / count);
    const remainder = totalAmount - baseShare * count;
    const shares: ParticipantShare[] = participantIds.map((memberId, idx) => ({
      memberId,
      amount: idx === 0 ? baseShare + remainder : baseShare,
    }));
    return { shares, isValid: true };
  }

  if (splitMethod === 'custom') {
    const shares: ParticipantShare[] = participantIds.map((memberId) => ({
      memberId,
      amount: Math.round(customAmounts?.[memberId] || 0),
    }));
    const sum = shares.reduce((acc, s) => acc + s.amount, 0);
    if (sum !== totalAmount) {
      const diff = totalAmount - sum;
      return {
        shares,
        isValid: false,
        errorMessage:
          diff > 0
            ? `مجموع سهم‌ها ${formatToman(diff)} کمتر از مبلغ کل است.`
            : `مجموع سهم‌ها ${formatToman(Math.abs(diff))} بیشتر از مبلغ کل است.`,
      };
    }
    return { shares, isValid: true };
  }

  // percentage
  const totalPct = participantIds.reduce(
    (acc, id) => acc + (percentages?.[id] || 0),
    0
  );
  if (Math.abs(totalPct - 100) > 0.01) {
    return {
      shares: [],
      isValid: false,
      errorMessage: `مجموع درصدها باید دقیقاً ۱۰۰٪ باشد (مجموع فعلی: ${toPersianDigits(totalPct)}٪).`,
    };
  }

  let allocated = 0;
  const shares: ParticipantShare[] = participantIds.map((memberId, idx) => {
    const pct = percentages?.[memberId] || 0;
    if (idx === participantIds.length - 1) {
      return {
        memberId,
        amount: totalAmount - allocated,
        percentage: pct,
      };
    }
    const amt = Math.round((totalAmount * pct) / 100);
    allocated += amt;
    return {
      memberId,
      amount: amt,
      percentage: pct,
    };
  });

  return { shares, isValid: true };
}

/**
 * Calculates each member's total paid, total share, and net balance across expenses and settlements
 */
export function calculateMemberBalances(
  expenses: Expense[] = [],
  settlements: Settlement[] = [],
  filterMonth?: { year: number; month: number } | null
): MemberFinancialSummary[] {
  const filteredExpenses = filterMonth
    ? expenses.filter(
        (e) =>
          e.jalaliDate.year === filterMonth.year &&
          e.jalaliDate.month === filterMonth.month
      )
    : expenses;

  const filteredSettlements = filterMonth
    ? settlements.filter(
        (s) =>
          s.jalaliDate.year === filterMonth.year &&
          s.jalaliDate.month === filterMonth.month
      )
    : settlements;

  const summaryMap: Record<MemberId, MemberFinancialSummary> = {
    hakim: { memberId: 'hakim', totalPaid: 0, totalShare: 0, netBalance: 0 },
    marzani: { memberId: 'marzani', totalPaid: 0, totalShare: 0, netBalance: 0 },
    mohiti: { memberId: 'mohiti', totalPaid: 0, totalShare: 0, netBalance: 0 },
    sedaghat: { memberId: 'sedaghat', totalPaid: 0, totalShare: 0, netBalance: 0 },
    vahedi: { memberId: 'vahedi', totalPaid: 0, totalShare: 0, netBalance: 0 },
  };

  for (const exp of filteredExpenses) {
    for (const payer of exp.payers) {
      if (summaryMap[payer.memberId]) {
        summaryMap[payer.memberId].totalPaid += payer.amount;
        summaryMap[payer.memberId].netBalance += payer.amount;
      }
    }
    for (const part of exp.participants) {
      if (summaryMap[part.memberId]) {
        summaryMap[part.memberId].totalShare += part.amount;
        summaryMap[part.memberId].netBalance -= part.amount;
      }
    }
  }

  for (const st of filteredSettlements) {
    if (summaryMap[st.fromMemberId]) {
      summaryMap[st.fromMemberId].netBalance += st.amount;
    }
    if (summaryMap[st.toMemberId]) {
      summaryMap[st.toMemberId].netBalance -= st.amount;
    }
  }

  return MEMBERS.map((m) => ({
    ...summaryMap[m.id],
    totalPaid: Math.round(summaryMap[m.id].totalPaid),
    totalShare: Math.round(summaryMap[m.id].totalShare),
    netBalance: Math.round(summaryMap[m.id].netBalance),
  }));
}

/**
 * Simplifies debts into the minimum number of transfers from debtors to creditors
 */
export function simplifyDebts(
  balances: MemberFinancialSummary[]
): DebtTransfer[] {
  const debtors = balances
    .filter((b) => b.netBalance < -10)
    .map((b) => ({ memberId: b.memberId, amount: Math.abs(b.netBalance) }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.netBalance > 10)
    .map((b) => ({ memberId: b.memberId, amount: b.netBalance }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: DebtTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settledAmount = Math.min(debtor.amount, creditor.amount);

    if (settledAmount > 10) {
      transfers.push({
        from: debtor.memberId,
        to: creditor.memberId,
        amount: Math.round(settledAmount),
      });
    }

    debtor.amount -= settledAmount;
    creditor.amount -= settledAmount;

    if (debtor.amount <= 10) i++;
    if (creditor.amount <= 10) j++;
  }

  return transfers;
}

/**
 * Calculates category breakdown for pie/donut chart in Reports tab
 */
export function calculateCategoryBreakdown(
  expenses: Expense[],
  filterMonth?: { year: number; month: number } | null
): {
  category: ExpenseCategory;
  amount: number;
  percentage: number;
  count: number;
  color: string;
}[] {
  const filtered = filterMonth
    ? expenses.filter(
        (e) =>
          e.jalaliDate.year === filterMonth.year &&
          e.jalaliDate.month === filterMonth.month
      )
    : expenses;

  const total = filtered.reduce((acc, e) => acc + e.amount, 0);

  const byCat: Record<ExpenseCategory, { amount: number; count: number }> = {
    'خوراکی': { amount: 0, count: 0 },
    'نظافت': { amount: 0, count: 0 },
    'قبض': { amount: 0, count: 0 },
    'وسایل': { amount: 0, count: 0 },
    'سایر': { amount: 0, count: 0 },
  };

  for (const exp of filtered) {
    byCat[exp.category].amount += exp.amount;
    byCat[exp.category].count += 1;
  }

  return EXPENSE_CATEGORIES.map((category) => {
    const amount = byCat[category].amount;
    const percentage = total > 0 ? Math.round((amount / total) * 1000) / 10 : 0;
    return {
      category,
      amount,
      percentage,
      count: byCat[category].count,
      color: CATEGORY_COLORS[category],
    };
  }).sort((a, b) => b.amount - a.amount);
}

export const PERSIAN_WEEKDAYS: PersianWeekday[] = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
];

export const DEFAULT_NOTIFICATION_SETTINGS: LocalNotificationSettings = {
  weeklyBalanceReminderEnabled: true,
  weeklyReminderDay: 'پنج‌شنبه',
  weeklyReminderTime: '20:00',
  lowStockNotificationEnabled: true,
  lowStockAlertMode: 'instant',
};

/**
 * Builds a localized Persian notification payload for the weekly balance reminder
 */
export function buildWeeklyBalanceNotificationPayload(
  currentUser: MemberId,
  balances: MemberFinancialSummary[],
  transfers: DebtTransfer[]
): { title: string; body: string } {
  const member = getMemberById(currentUser);
  const userSummary = balances.find((b) => b.memberId === currentUser);
  const net = userSummary?.netBalance || 0;

  if (Math.abs(net) <= 10) {
    return {
      title: `یادآور هفتگی تسویه‌حساب (${member.fullName})`,
      body: 'حساب شما در اتاق کاملاً صاف است و بدهی یا طلبی ندارید.',
    };
  }

  if (net > 10) {
    const incoming = transfers.filter((t) => t.to === currentUser);
    const details =
      incoming.length > 0
        ? incoming
            .map((t) => `${getMemberById(t.from).fullName} (${formatToman(t.amount)})`)
            .join('، ')
        : '';
    return {
      title: `یادآور هفتگی: ${formatToman(net)} طلبکار هستید`,
      body: details
        ? `مجموع طلب شما ${formatToman(net)} است. پرداخت‌کنندگان به شما: ${details}.`
        : `مجموع طلب فعلی شما در اتاق ${formatToman(net)} است.`,
    };
  }

  const outgoing = transfers.filter((t) => t.from === currentUser);
  const details =
    outgoing.length > 0
      ? outgoing
          .map((t) => `${formatToman(t.amount)} به ${getMemberById(t.to).fullName}`)
          .join('، ')
      : '';
  return {
    title: `یادآور هفتگی: ${formatToman(Math.abs(net))} بدهکار هستید`,
    body: details
      ? `برای صاف شدن حساب خود لطفاً پرداخت کنید: ${details}.`
      : `مجموع بدهی فعلی شما در اتاق ${formatToman(Math.abs(net))} است.`,
  };
}

/**
 * Builds a localized Persian notification payload for low-stock inventory items
 */
export function buildLowStockNotificationPayload(
  inventory: InventoryItem[]
): { title: string; body: string; lowStockCount: number } {
  const lowItems = inventory.filter((item) => item.quantity <= item.minThreshold);

  if (lowItems.length === 0) {
    return {
      title: 'وضعیت انبار اتاق نرمال است',
      body: 'تمام اقلام انبار خوابگاه بالاتر از حد نصاب موجودی هستند.',
      lowStockCount: 0,
    };
  }

  const itemSummaries = lowItems
    .map(
      (item) =>
        `${item.name} (${toPersianDigits(item.quantity)} ${item.unit})`
    )
    .join('، ');

  return {
    title: `هشدار کمبود موجودی انبار (${toPersianDigits(lowItems.length)} قلم)`,
    body: `موجودی این اقلام رو به اتمام است: ${itemSummaries}.`,
    lowStockCount: lowItems.length,
  };
}

/**
 * Normalizes Persian/Arabic characters (ي->ی, ك->ک, Persian/Arabic digits) for reliable search
 */
export function normalizePersianText(input: string): string {
  return toEnglishDigits(input)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/‌/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Pure calculation for the thin custom overlay scrollbar thumb size & offset
 */
export function computeScrollbarMetrics(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
  trackHeight: number,
  minThumbHeight = 28
): {
  isScrollable: boolean;
  thumbHeight: number;
  thumbTop: number;
} {
  const maxScroll = scrollHeight - clientHeight;
  if (maxScroll <= 2 || scrollHeight <= 0 || clientHeight <= 0 || trackHeight <= 0) {
    return { isScrollable: false, thumbHeight: 0, thumbTop: 0 };
  }

  const ratio = Math.min(1, clientHeight / scrollHeight);
  const thumbHeight = Math.min(
    trackHeight,
    Math.max(minThumbHeight, Math.round(ratio * trackHeight))
  );
  const clampedScrollTop = Math.max(0, Math.min(maxScroll, scrollTop));
  const progress = clampedScrollTop / maxScroll;
  const maxThumbTop = Math.max(0, trackHeight - thumbHeight);
  const thumbTop = Math.round(progress * maxThumbTop);

  return {
    isScrollable: true,
    thumbHeight,
    thumbTop,
  };
}

const GREGORIAN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const JALALI_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

function divInt(a: number, b: number): number {
  return ~~(a / b);
}

function modInt(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

/**
 * Exact astronomical Jalali year calibration (Kazimierz Borkowski / jalaali-js)
 * Matches the official Iranian solar calendar (e.g. 1403 leap, Nowruz 1405 = Mar 21, 2026)
 */
function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = JALALI_BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = JALALI_BREAKS[0];
  let jm = 0;
  let jump = 0;

  for (let i = 1; i < bl; i += 1) {
    jm = JALALI_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + divInt(jump, 33) * 8 + divInt(modInt(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + divInt(n, 33) * 8 + divInt(modInt(n, 33) + 3, 4);
  if (modInt(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = divInt(gy, 4) - divInt((divInt(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + divInt(jump + 4, 33) * 33;
  }
  let leap = modInt(modInt(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

function gregorianToJdn(gy: number, gm: number, gd: number): number {
  let d =
    divInt((gy + divInt(gm - 8, 6) + 100100) * 1461, 4) +
    divInt(153 * modInt(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - divInt(divInt(gy + 100100 + divInt(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function jdnToGregorian(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + divInt(divInt(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = divInt(modInt(j, 1461), 4) * 5 + 308;
  const gd = divInt(modInt(i, 153), 5) + 1;
  const gm = modInt(divInt(i, 153), 12) + 1;
  const gy = divInt(j, 1461) - 100100 + divInt(8 - gm, 6);
  return { gy, gm, gd };
}

function jalaliToJdn(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return (
    gregorianToJdn(r.gy, 3, r.march) +
    (jm - 1) * 31 -
    divInt(jm, 7) * (jm - 7) +
    jd -
    1
  );
}

function jdnToJalali(jdn: number): JalaliDate {
  const gy = jdnToGregorian(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = gregorianToJdn(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + divInt(k, 31);
      const jd = modInt(k, 31) + 1;
      return { year: jy, month: jm, day: jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }

  const jm = 7 + divInt(k, 30);
  const jd = modInt(k, 30) + 1;
  return { year: jy, month: jm, day: jd };
}

/**
 * Exact Jalali (Shamsi) to Gregorian conversion
 */
export function jalaliToGregorian(
  jy: number,
  jm: number,
  jd: number
): { gy: number; gm: number; gd: number } {
  return jdnToGregorian(jalaliToJdn(jy, jm, jd));
}

/**
 * Exact Gregorian to Jalali (Shamsi) conversion
 */
export function gregorianToJalali(
  gy: number,
  gm: number,
  gd: number
): JalaliDate {
  return jdnToJalali(gregorianToJdn(gy, gm, gd));
}

/**
 * Returns today's exact Jalali date
 */
export function getTodayJalali(now: Date = new Date()): JalaliDate {
  return gregorianToJalali(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate()
  );
}

/**
 * Returns weekday index for the 1st day of a Jalali month: 0 = Saturday (شنبه) ... 6 = Friday (جمعه)
 */
export function getJalaliMonthStartWeekday(jy: number, jm: number): number {
  const { gy, gm, gd } = jalaliToGregorian(jy, jm, 1);
  const jsDay = new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7; // 0=Sat, 1=Sun, ..., 6=Fri
}

/**
 * Formats a short Gregorian date label for a Jalali day cell (e.g. "Dec 9")
 */
export function getGregorianShortLabel(
  jy: number,
  jm: number,
  jd: number
): string {
  const { gm, gd } = jalaliToGregorian(jy, jm, jd);
  return `${GREGORIAN_SHORT_MONTHS[gm - 1]} ${gd}`;
}

/**
 * Formats the Gregorian month/year range spanned by a Jalali month (e.g. "Nov – Dec 2026")
 */
export function getJalaliMonthGregorianRange(jy: number, jm: number): string {
  const days = getJalaliMonthDays(jy, jm);
  const start = jalaliToGregorian(jy, jm, 1);
  const end = jalaliToGregorian(jy, jm, days);
  const startMonth = GREGORIAN_SHORT_MONTHS[start.gm - 1];
  const endMonth = GREGORIAN_SHORT_MONTHS[end.gm - 1];
  if (start.gy === end.gy) {
    return `${startMonth} – ${endMonth} ${end.gy}`;
  }
  return `${startMonth} ${start.gy} – ${endMonth} ${end.gy}`;
}

export function isSameJalaliDate(a: JalaliDate, b: JalaliDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function getJalaliDateKey(d: JalaliDate): string {
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

/**
 * Formats a timestamp as 24h HH:MM with Persian digits (e.g. "۱۴:۲۰")
 */
export function formatPersianTime(timestamp: number): string {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '۰۰:۰۰';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return toPersianDigits(`${hh}:${mm}`);
}

/**
 * Computes visual pill bar percentage clamped below 100% (max ~93%) so an empty segment
 * always remains visible at the end, while small non-zero values show at least minVisible%.
 */
export function computeClampedBarPercent(
  value: number,
  maxValue: number,
  minVisible = 6,
  maxFill = 93
): number {
  const absVal = Math.abs(value);
  if (absVal <= 0 || maxValue <= 0) return 0;
  const raw = (absVal / maxValue) * maxFill;
  return Math.max(minVisible, Math.min(maxFill, Math.round(raw * 10) / 10));
}

export interface DailyReportEntry {
  id: string;
  timeStr: string;
  timestamp: number;
  actorId: MemberId;
  type: ActivityLog['type'];
  sentence: string;
}

export interface DailyCalendarReport {
  date: JalaliDate;
  entries: DailyReportEntry[];
  totalSpent: number;
  inventoryChangesCount: number;
  settlementsCount: number;
}

/**
 * Builds a chronological Persian daily report for a specific Jalali date
 */
export function buildDailyCalendarReport(
  date: JalaliDate,
  activities: ActivityLog[],
  expenses: Expense[],
  settlements: Settlement[]
): DailyCalendarReport {
  const dayActivities = activities
    .filter((a) => isSameJalaliDate(a.jalaliDate, date))
    .sort((a, b) => a.timestamp - b.timestamp);

  const dayExpenses = expenses.filter((e) => isSameJalaliDate(e.jalaliDate, date));
  const daySettlements = settlements.filter((s) =>
    isSameJalaliDate(s.jalaliDate, date)
  );

  const totalSpent = dayExpenses.reduce((sum, e) => sum + e.amount, 0);
  const inventoryChangesCount = dayActivities.filter(
    (a) => a.type === 'inventory'
  ).length;
  const settlementsCount = daySettlements.length;

  const entries: DailyReportEntry[] = dayActivities.map((act) => ({
    id: act.id,
    timeStr: formatPersianTime(act.timestamp),
    timestamp: act.timestamp,
    actorId: act.actorId,
    type: act.type,
    sentence: act.description,
  }));

  return {
    date,
    entries,
    totalSpent,
    inventoryChangesCount,
    settlementsCount,
  };
}



