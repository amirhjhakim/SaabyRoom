import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toEnglishDigits,
  toPersianDigits,
  parseNumericInput,
  formatToman,
  calculateParticipantShares,
  calculateMemberBalances,
  simplifyDebts,
  calculateCategoryBreakdown,
  buildWeeklyBalanceNotificationPayload,
  buildLowStockNotificationPayload,
  normalizePersianText,
  computeScrollbarMetrics,
  jalaliToGregorian,
  gregorianToJalali,
  getJalaliMonthStartWeekday,
  getJalaliMonthGregorianRange,
  computeClampedBarPercent,
  buildDailyCalendarReport,
} from './dormLogic';
import { ActivityLog, Expense, InventoryItem, Settlement } from '../types';

test('Persian and English digit conversions and Toman formatting', () => {
  assert.equal(toEnglishDigits('۱۲۵۰٬۰۰۰'), '1250٬000');
  assert.equal(parseNumericInput('۱٬۲۵۰٬۰۰۰'), 1250000);
  assert.equal(parseNumericInput('340000'), 340000);
  assert.equal(toPersianDigits(1405), '۱۴۰۵');
  assert.equal(formatToman(1250000), '۱٬۲۵۰٬۰۰۰ تومان');
});

test('Equal, custom, and percentage split calculation and validation', () => {
  const equalRes = calculateParticipantShares(
    150000,
    ['hakim', 'marzani', 'mohiti', 'sedaghat', 'vahedi'],
    'equal'
  );
  assert.equal(equalRes.isValid, true);
  assert.equal(equalRes.shares.length, 5);
  assert.equal(equalRes.shares[0].amount, 30000);

  const customInvalid = calculateParticipantShares(
    100000,
    ['hakim', 'marzani'],
    'custom',
    { hakim: 40000, marzani: 40000, mohiti: 0, sedaghat: 0, vahedi: 0 }
  );
  assert.equal(customInvalid.isValid, false);

  const pctValid = calculateParticipantShares(
    200000,
    ['hakim', 'marzani'],
    'percentage',
    undefined,
    { hakim: 60, marzani: 40, mohiti: 0, sedaghat: 0, vahedi: 0 }
  );
  assert.equal(pctValid.isValid, true);
  assert.equal(pctValid.shares[0].amount, 120000);
  assert.equal(pctValid.shares[1].amount, 80000);
});

test('Balance calculation, debt simplification, and category pie breakdown', () => {
  const sampleExpenses: Expense[] = [
    {
      id: 'e1',
      title: 'خرید مرغ و برنج',
      amount: 500000,
      payers: [{ memberId: 'hakim', amount: 500000 }],
      participants: [
        { memberId: 'hakim', amount: 100000 },
        { memberId: 'marzani', amount: 100000 },
        { memberId: 'mohiti', amount: 100000 },
        { memberId: 'sedaghat', amount: 100000 },
        { memberId: 'vahedi', amount: 100000 },
      ],
      splitMethod: 'equal',
      category: 'خوراکی',
      jalaliDate: { year: 1405, month: 9, day: 5 },
      createdAt: 1000,
      createdBy: 'hakim',
    },
    {
      id: 'e2',
      title: 'قبض اینترنت',
      amount: 250000,
      payers: [{ memberId: 'vahedi', amount: 250000 }],
      participants: [
        { memberId: 'hakim', amount: 50000 },
        { memberId: 'marzani', amount: 50000 },
        { memberId: 'mohiti', amount: 50000 },
        { memberId: 'sedaghat', amount: 50000 },
        { memberId: 'vahedi', amount: 50000 },
      ],
      splitMethod: 'equal',
      category: 'قبض',
      jalaliDate: { year: 1405, month: 9, day: 6 },
      createdAt: 2000,
      createdBy: 'vahedi',
    },
  ];

  const settlements: Settlement[] = [
    {
      id: 's1',
      fromMemberId: 'marzani',
      toMemberId: 'hakim',
      amount: 50000,
      jalaliDate: { year: 1405, month: 9, day: 6 },
      createdAt: 3000,
      recordedBy: 'marzani',
    },
  ];

  const balances = calculateMemberBalances(sampleExpenses, settlements);
  const hakimBal = balances.find((b) => b.memberId === 'hakim')!;
  const marzaniBal = balances.find((b) => b.memberId === 'marzani')!;
  const vahediBal = balances.find((b) => b.memberId === 'vahedi')!;

  // hakim paid 500k, share 150k, received 50k settlement -> net +300k
  assert.equal(hakimBal.netBalance, 300000);
  // marzani paid 0, share 150k, paid 50k settlement -> net -100k
  assert.equal(marzaniBal.netBalance, -100000);
  // vahedi paid 250k, share 150k -> net +100k
  assert.equal(vahediBal.netBalance, 100000);

  const transfers = simplifyDebts(balances);
  const totalTransferred = transfers.reduce((acc, t) => acc + t.amount, 0);
  assert.equal(totalTransferred, 400000);

  const breakdown = calculateCategoryBreakdown(sampleExpenses);
  assert.equal(breakdown[0].category, 'خوراکی');
  assert.equal(breakdown[0].amount, 500000);
  assert.equal(breakdown[1].category, 'قبض');
  assert.equal(breakdown[1].amount, 250000);

  // Weekly balance notification payload test
  const creditorNotif = buildWeeklyBalanceNotificationPayload('hakim', balances, transfers);
  assert.ok(creditorNotif.title.includes('۳۰۰٬۰۰۰ تومان طلبکار'));
  const debtorNotif = buildWeeklyBalanceNotificationPayload('marzani', balances, transfers);
  assert.ok(debtorNotif.title.includes('۱۰۰٬۰۰۰ تومان بدهکار'));

  // Low-stock notification payload test
  const sampleInventory: InventoryItem[] = [
    {
      id: 'i1',
      name: 'تخم‌مرغ محلی',
      category: 'خوراکی',
      quantity: 3,
      unit: 'عدد',
      minThreshold: 6,
      ownership: 'مشترک',
      updatedAt: 1000,
    },
    {
      id: 'i2',
      name: 'برنج طارم',
      category: 'خوراکی',
      quantity: 5,
      unit: 'کیلو',
      minThreshold: 2,
      ownership: 'مشترک',
      updatedAt: 1000,
    },
  ];
  const lowStockNotif = buildLowStockNotificationPayload(sampleInventory);
  assert.equal(lowStockNotif.lowStockCount, 1);
  assert.ok(lowStockNotif.title.includes('۱ قلم'));
  assert.ok(lowStockNotif.body.includes('تخم‌مرغ محلی'));
});

test('Persian text normalization and custom scrollbar thumb metrics', () => {
  assert.equal(normalizePersianText('پنير كاله'), 'پنیر کاله');
  assert.equal(normalizePersianText('۱۴۰۵'), '1405');

  const notScrollable = computeScrollbarMetrics(0, 600, 600, 500);
  assert.equal(notScrollable.isScrollable, false);

  const midScroll = computeScrollbarMetrics(500, 1500, 500, 400);
  assert.equal(midScroll.isScrollable, true);
  assert.equal(midScroll.thumbHeight, Math.round((500 / 1500) * 400));
  assert.equal(midScroll.thumbTop, Math.round(0.5 * (400 - midScroll.thumbHeight)));

  const bottomScroll = computeScrollbarMetrics(1200, 1500, 500, 400);
  assert.equal(bottomScroll.thumbTop, 400 - bottomScroll.thumbHeight);
});

test('Jalali to Gregorian conversion, weekdays, clamped pill bars, and daily report', () => {
  // Nowruz 1405 = March 21, 2026 (Saturday -> weekday index 0)
  const nowruz1405 = jalaliToGregorian(1405, 1, 1);
  assert.deepEqual(nowruz1405, { gy: 2026, gm: 3, gd: 21 });
  assert.equal(getJalaliMonthStartWeekday(1405, 1), 0);

  // Round-trip Nov 27, 2026 <-> 6 Azar 1405
  const azar6 = gregorianToJalali(2026, 11, 27);
  assert.deepEqual(azar6, { year: 1405, month: 9, day: 6 });
  const backGreg = jalaliToGregorian(1405, 9, 6);
  assert.deepEqual(backGreg, { gy: 2026, gm: 11, gd: 27 });
  assert.equal(getJalaliMonthGregorianRange(1405, 9), 'Nov – Dec 2026');

  // Clamped progress bar never hits 100% and preserves minimum visibility for tiny non-zero values
  assert.equal(computeClampedBarPercent(0, 100000), 0);
  assert.equal(computeClampedBarPercent(100000, 100000), 93);
  assert.equal(computeClampedBarPercent(1, 1000000), 6);
  assert.ok(computeClampedBarPercent(50000, 100000) > 40 && computeClampedBarPercent(50000, 100000) < 50);

  // Daily report chronological ordering and summary counts
  const acts: ActivityLog[] = [
    {
      id: 'a2',
      actorId: 'vahedi',
      description: 'جلال‌الدین واحدی یک بسته از «برنج» را مصرف کرد.',
      jalaliDate: { year: 1405, month: 9, day: 6 },
      timestamp: new Date(2026, 10, 27, 20, 10).getTime(),
      type: 'inventory',
    },
    {
      id: 'a1',
      actorId: 'sedaghat',
      description: 'مجتبی صداقت مبلغ ۱۲۰٬۰۰۰ تومان برای «پنیر و نان» پرداخت کرد.',
      jalaliDate: { year: 1405, month: 9, day: 6 },
      timestamp: new Date(2026, 10, 27, 14, 20).getTime(),
      type: 'expense',
    },
  ];
  const report = buildDailyCalendarReport(
    { year: 1405, month: 9, day: 6 },
    acts,
    [],
    []
  );
  assert.equal(report.entries.length, 2);
  assert.equal(report.entries[0].id, 'a1'); // chronological ascending
  assert.equal(report.entries[1].id, 'a2');
  assert.equal(report.inventoryChangesCount, 1);
});



