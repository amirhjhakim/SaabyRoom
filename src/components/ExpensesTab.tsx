import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  X,
  Receipt,
  Image as ImageIcon,
  Repeat,
  ChevronLeft,
} from 'lucide-react';
import {
  Expense,
  ExpenseCategory,
  JalaliDate,
  MemberId,
  PayerShare,
  SplitMethod,
} from '../types';
import {
  calculateParticipantShares,
  EXPENSE_CATEGORIES,
  formatJalaliDate,
  formatJalaliMonthYear,
  formatToman,
  getMemberById,
  MEMBERS,
  normalizePersianText,
  toPersianDigits,
} from '../utils/dormLogic';
import { DEFAULT_TODAY_JALALI } from '../utils/seedData';
import {
  ConfirmDialog,
  JalaliDatePicker,
  MemberAvatar,
  PersianNumberInput,
  SlimSearchBar,
} from './SharedUI';
import { CustomScrollArea } from './ScrollIndicator';

interface ExpensesTabProps {
  currentUser: MemberId;
  expenses: Expense[];
  onSaveExpense: (
    expense: Omit<Expense, 'id' | 'createdAt' | 'createdBy'>,
    existingId?: string
  ) => void;
  onDeleteExpense: (expenseId: string) => void;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
}

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  currentUser,
  expenses,
  onSaveExpense,
  onDeleteExpense,
  isAddModalOpen,
  setIsAddModalOpen,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory | 'all'>('all');
  const [selectedPerson, setSelectedPerson] = useState<MemberId | 'all'>('all');
  const [detailExpense, setDetailExpense] = useState<Expense | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form states
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [category, setCategory] = useState<ExpenseCategory>('خوراکی');
  const [jalaliDate, setJalaliDate] = useState<JalaliDate>(DEFAULT_TODAY_JALALI);
  const [note, setNote] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | undefined>(undefined);

  const [isMultiPayer, setIsMultiPayer] = useState(false);
  const [singlePayerId, setSinglePayerId] = useState<MemberId>(currentUser);
  const [multiPayerAmounts, setMultiPayerAmounts] = useState<Record<MemberId, number>>({
    hakim: 0,
    marzani: 0,
    mohiti: 0,
    sedaghat: 0,
    vahedi: 0,
  });

  const [participantIds, setParticipantIds] = useState<MemberId[]>(MEMBERS.map((m) => m.id));
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal');
  const [customSplitValues, setCustomSplitValues] = useState<Record<MemberId, number>>({
    hakim: 20,
    marzani: 20,
    mohiti: 20,
    sedaghat: 20,
    vahedi: 20,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingExpenseId(null);
    setTitle('');
    setAmount(0);
    setCategory('خوراکی');
    setJalaliDate(DEFAULT_TODAY_JALALI);
    setNote('');
    setIsRecurring(false);
    setReceiptDataUrl(undefined);
    setIsMultiPayer(false);
    setSinglePayerId(currentUser);
    setMultiPayerAmounts({
      hakim: 0,
      marzani: 0,
      mohiti: 0,
      sedaghat: 0,
      vahedi: 0,
    });
    setParticipantIds(MEMBERS.map((m) => m.id));
    setSplitMethod('equal');
    setCustomSplitValues({
      hakim: 20,
      marzani: 20,
      mohiti: 20,
      sedaghat: 20,
      vahedi: 20,
    });
    setFormError(null);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpenseId(exp.id);
    setTitle(exp.title);
    setAmount(exp.amount);
    setCategory(exp.category);
    setJalaliDate(exp.jalaliDate);
    setNote(exp.note || '');
    setIsRecurring(Boolean(exp.isRecurring));
    setReceiptDataUrl(exp.receiptDataUrl);

    if (exp.payers.length === 1) {
      setIsMultiPayer(false);
      setSinglePayerId(exp.payers[0].memberId);
    } else {
      setIsMultiPayer(true);
      const map: Record<MemberId, number> = {
        hakim: 0,
        marzani: 0,
        mohiti: 0,
        sedaghat: 0,
        vahedi: 0,
      };
      exp.payers.forEach((p) => {
        map[p.memberId] = p.amount;
      });
      setMultiPayerAmounts(map);
    }

    setParticipantIds(exp.participants.map((p) => p.memberId));
    setSplitMethod(exp.splitMethod);
    const splitMap: Record<MemberId, number> = {
      hakim: 0,
      marzani: 0,
      mohiti: 0,
      sedaghat: 0,
      vahedi: 0,
    };
    exp.participants.forEach((p) => {
      splitMap[p.memberId] =
        exp.splitMethod === 'percentage' ? p.percentage || 0 : p.amount;
    });
    setCustomSplitValues(splitMap);
    setFormError(null);
    setDetailExpense(null);
    setIsAddModalOpen(true);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const distributeSplitValues = (
    method: SplitMethod,
    ids: MemberId[],
    totalAmt: number
  ) => {
    const next: Record<MemberId, number> = {
      hakim: 0,
      marzani: 0,
      mohiti: 0,
      sedaghat: 0,
      vahedi: 0,
    };
    if (ids.length === 0) {
      setCustomSplitValues(next);
      return;
    }
    if (method === 'percentage') {
      const base = Math.floor(100 / ids.length);
      const rem = 100 - base * ids.length;
      ids.forEach((pid, idx) => {
        next[pid] = idx === 0 ? base + rem : base;
      });
    } else if (method === 'custom') {
      const base = Math.floor(totalAmt / ids.length);
      const rem = totalAmt - base * ids.length;
      ids.forEach((pid, idx) => {
        next[pid] = idx === 0 ? base + rem : base;
      });
    }
    setCustomSplitValues(next);
  };

  const handleToggleParticipant = (id: MemberId) => {
    setParticipantIds((prev) => {
      const nextIds = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      if (splitMethod !== 'equal') {
        distributeSplitValues(splitMethod, nextIds, amount);
      }
      return nextIds;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('لطفاً عنوان هزینه را وارد کنید.');
      return;
    }
    if (amount <= 0) {
      setFormError('مبلغ هزینه باید بیشتر از صفر تومان باشد.');
      return;
    }

    let payers: PayerShare[] = [];
    if (!isMultiPayer) {
      payers = [{ memberId: singlePayerId, amount }];
    } else {
      let payerSum = 0;
      MEMBERS.forEach((m) => {
        const val = multiPayerAmounts[m.id] || 0;
        if (val > 0) {
          payers.push({ memberId: m.id, amount: val });
          payerSum += val;
        }
      });
      if (payerSum !== amount) {
        setFormError(
          `مجموع مبالغ پرداخت‌کنندگان (${formatToman(payerSum)}) باید دقیقاً برابر با مبلغ کل (${formatToman(amount)}) باشد.`
        );
        return;
      }
    }

    const shareResult = calculateParticipantShares(
      amount,
      participantIds,
      splitMethod,
      splitMethod === 'custom' ? customSplitValues : undefined,
      splitMethod === 'percentage' ? customSplitValues : undefined
    );
    if (!shareResult.isValid) {
      setFormError(shareResult.errorMessage || 'خطا در تقسیم سهم‌ها');
      return;
    }

    onSaveExpense(
      {
        title: title.trim(),
        amount,
        payers,
        participants: shareResult.shares,
        splitMethod,
        category,
        jalaliDate,
        note: note.trim() || undefined,
        isRecurring,
        receiptDataUrl,
      },
      editingExpenseId || undefined
    );

    resetForm();
    setIsAddModalOpen(false);
  };

  const normalizedQuery = normalizePersianText(searchQuery);
  const filteredExpenses = expenses.filter((exp) => {
    const matchesSearch =
      !normalizedQuery ||
      normalizePersianText(exp.title).includes(normalizedQuery) ||
      (exp.note && normalizePersianText(exp.note).includes(normalizedQuery));
    const matchesCat = selectedCategory === 'all' || exp.category === selectedCategory;
    const matchesPerson =
      selectedPerson === 'all' ||
      exp.payers.some((p) => p.memberId === selectedPerson) ||
      exp.participants.some((p) => p.memberId === selectedPerson);
    return matchesSearch && matchesCat && matchesPerson;
  });

  // Group by Jalali month key "YYYY/MM"
  const groupedByMonth: Record<string, { year: number; month: number; items: Expense[] }> = {};
  for (const exp of filteredExpenses) {
    const key = `${exp.jalaliDate.year}/${String(exp.jalaliDate.month).padStart(2, '0')}`;
    if (!groupedByMonth[key]) {
      groupedByMonth[key] = {
        year: exp.jalaliDate.year,
        month: exp.jalaliDate.month,
        items: [],
      };
    }
    groupedByMonth[key].items.push(exp);
  }
  const sortedMonthKeys = Object.keys(groupedByMonth).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-5 pb-24 md:pb-10">
      {/* Slim Search Bar */}
      <SlimSearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="جستجوی عنوان یا توضیح هزینه..."
      />

      {/* Filters: Category & Person */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
            }`}
          >
            همه دسته‌ها
          </button>
          {EXPENSE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setSelectedCategory(c)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === c
                  ? 'bg-teal-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedPerson('all')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              selectedPerson === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
            }`}
          >
            همه اعضا
          </button>
          {MEMBERS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedPerson(m.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedPerson === m.id
                  ? 'bg-teal-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {m.fullName}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Expense List */}
      {sortedMonthKeys.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <Receipt className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="text-base font-bold text-slate-800 dark:text-slate-200">
            {expenses.length === 0
              ? 'هنوز هزینه‌ای ثبت نشده'
              : 'هزینه‌ای با این فیلتر یافت نشد'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {expenses.length === 0
              ? 'اولین خرید یا قبض اتاق را ثبت کنید تا سهم هر نفر به‌صورت خودکار محاسبه شود.'
              : 'عبارت جستجو یا فیلترهای انتخاب‌شده را تغییر دهید.'}
          </p>
          {expenses.length === 0 && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsAddModalOpen(true);
              }}
              className="mt-1 min-h-[42px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>اولین هزینه را ثبت کنید</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {sortedMonthKeys.map((monthKey) => {
            const group = groupedByMonth[monthKey];
            const monthTotal = group.items.reduce((s, e) => s + e.amount, 0);

            return (
              <section key={monthKey} className="space-y-3">
                <div className="flex items-center justify-between px-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {formatJalaliMonthYear(group.year, group.month)}
                  </h2>
                  <span className="text-sm font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                    مجموع: {formatToman(monthTotal)}
                  </span>
                </div>

                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {group.items.map((exp) => {
                    const payerNames = exp.payers
                      .map((p) => getMemberById(p.memberId).fullName)
                      .join(' و ');

                    return (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => setDetailExpense(exp)}
                        className="w-full p-4 sm:p-5 text-right hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <MemberAvatar memberId={exp.payers[0].memberId} size="md" />
                          <div className="min-w-0">
                            <div className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                              {exp.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                              <span>{exp.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>پرداخت: {payerNames}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatJalaliDate(exp.jalaliDate)}</span>
                              {exp.isRecurring && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-teal-600 dark:text-teal-400 font-medium">
                                    دوره‌ای ماهانه
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-left">
                            <div className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                              {formatToman(exp.amount)}
                            </div>
                            <div className="text-xs text-slate-400">
                              {toPersianDigits(exp.participants.length)} نفر شریک
                            </div>
                          </div>
                          <ChevronLeft className="w-4 h-4 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Floating (+) Button */}
      <button
        type="button"
        onClick={() => {
          resetForm();
          setIsAddModalOpen(true);
        }}
        aria-label="ثبت هزینه جدید"
        className="fixed bottom-20 md:bottom-6 left-5 z-30 h-14 px-5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-lg shadow-teal-600/25 flex items-center gap-2 active:scale-95 transition-all"
      >
        <Plus className="w-5 h-5" />
        <span>هزینه جدید</span>
      </button>

      {/* Expense Detail Modal */}
      {detailExpense && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="جزئیات هزینه"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <CustomScrollArea
            indicatorId="expense-detail"
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-[90vh]"
            contentClassName="p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-medium text-teal-600 dark:text-teal-400">
                  {detailExpense.category} · {formatJalaliDate(detailExpense.jalaliDate)}
                </span>
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {detailExpense.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailExpense(null)}
                aria-label="بستن جزئیات"
                className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                مبلغ کل هزینه
              </span>
              <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatToman(detailExpense.amount)}
              </span>
            </div>

            {detailExpense.note && (
              <div className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl">
                <span className="font-medium text-slate-900 dark:text-slate-100">توضیحات: </span>
                {detailExpense.note}
              </div>
            )}

            {detailExpense.receiptDataUrl && (
              <div>
                <div className="text-xs font-medium text-slate-500 mb-1.5">تصویر رسید:</div>
                <img
                  src={detailExpense.receiptDataUrl}
                  alt="رسید خرید"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-48 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                />
              </div>
            )}

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                پرداخت‌کنندگان:
              </h4>
              {detailExpense.payers.map((p) => (
                <div key={p.memberId} className="flex items-center justify-between py-1.5">
                  <div className="flex items-center gap-2.5">
                    <MemberAvatar memberId={p.memberId} size="sm" />
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {getMemberById(p.memberId).fullName}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatToman(p.amount)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                سهم هر نفر از این هزینه:
              </h4>
              {detailExpense.participants.map((part) => (
                <div key={part.memberId} className="flex items-center justify-between py-1.5">
                  <div className="flex items-center gap-2.5">
                    <MemberAvatar memberId={part.memberId} size="sm" />
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {getMemberById(part.memberId).fullName}
                    </span>
                  </div>
                  <div className="text-left">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatToman(part.amount)}
                    </span>
                    {part.percentage !== undefined && (
                      <span className="text-xs text-slate-400 mr-1.5">
                        ({toPersianDigits(part.percentage)}٪)
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => openEditModal(detailExpense)}
                className="flex-1 min-h-[48px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-sm flex items-center justify-center gap-2"
              >
                <Edit3 className="w-4 h-4" />
                <span>ویرایش هزینه</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(detailExpense.id);
                  setDetailExpense(null);
                }}
                className="min-h-[48px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف</span>
              </button>
            </div>
          </CustomScrollArea>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteId)}
        title="حذف این هزینه؟"
        message="آیا مطمئن هستید که می‌خواهید این هزینه را حذف کنید؟ تراز مالی تمام اعضا به‌روزرسانی خواهد شد."
        confirmLabel="بله، حذف شود"
        cancelLabel="انصراف"
        onConfirm={() => {
          if (confirmDeleteId) onDeleteExpense(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />

      {/* Add / Edit Expense Modal */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingExpenseId ? 'ویرایش هزینه' : 'ثبت هزینه جدید'}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <CustomScrollArea
            indicatorId="expense-form"
            className="w-full max-w-xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-[92vh]"
            contentClassName="p-6"
          >
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {editingExpenseId ? 'ویرایش هزینه' : 'ثبت هزینه جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="بستن فرم"
                className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-600 dark:text-rose-300">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                عنوان هزینه
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: پنیر و نان سنگک، قبض اینترنت..."
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PersianNumberInput
                label="مبلغ کل"
                value={amount}
                onChange={setAmount}
                suffix="تومان"
              />
              <JalaliDatePicker value={jalaliDate} onChange={setJalaliDate} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                دسته‌بندی
              </label>
              <div className="grid grid-cols-5 gap-2">
                {EXPENSE_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                      category === c
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Payer Selection */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  پرداخت‌کننده
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const nextMulti = !isMultiPayer;
                    setIsMultiPayer(nextMulti);
                    if (nextMulti && amount > 0) {
                      const currentSum = Object.values(multiPayerAmounts).reduce((a, b) => a + b, 0);
                      if (currentSum === 0) {
                        setMultiPayerAmounts({
                          hakim: 0,
                          marzani: 0,
                          mohiti: 0,
                          sedaghat: 0,
                          vahedi: 0,
                          [singlePayerId]: amount,
                        });
                      }
                    }
                  }}
                  className="text-xs font-bold text-teal-600 dark:text-teal-400"
                >
                  {isMultiPayer ? 'تغییر به تک‌پرداخت‌کننده' : 'پرداخت چندنفری (دونگی)'}
                </button>
              </div>

              {!isMultiPayer ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MEMBERS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSinglePayerId(m.id)}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-right flex items-center gap-2.5 transition-colors ${
                        singlePayerId === m.id
                          ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/40'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <MemberAvatar memberId={m.id} size="sm" />
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {m.fullName}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5 bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-2xl">
                  {MEMBERS.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 w-36 truncate">
                        {m.fullName}
                      </span>
                      <div className="flex-1">
                        <PersianNumberInput
                          value={multiPayerAmounts[m.id] || 0}
                          onChange={(val) =>
                            setMultiPayerAmounts((prev) => ({ ...prev, [m.id]: val }))
                          }
                          suffix="تومان"
                        />
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-500">مجموع واردشده:</span>
                    <span
                      className={`font-bold ${
                        Object.values(multiPayerAmounts).reduce((a, b) => a + b, 0) === amount
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {formatToman(Object.values(multiPayerAmounts).reduce((a, b) => a + b, 0))} از{' '}
                      {formatToman(amount)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Participants & Split Method */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                افراد شریک در این هزینه ({toPersianDigits(participantIds.length)} نفر)
              </label>

              <div className="flex flex-wrap gap-2">
                {MEMBERS.map((m) => {
                  const isChecked = participantIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleToggleParticipant(m.id)}
                      className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                        isChecked
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {m.fullName}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2">
                {(
                  [
                    { id: 'equal', label: 'مساوی' },
                    { id: 'custom', label: 'مبلغ دلخواه' },
                    { id: 'percentage', label: 'درصدی (٪)' },
                  ] as const
                ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setSplitMethod(tab.id);
                        if (tab.id !== 'equal') {
                          distributeSplitValues(tab.id, participantIds, amount);
                        }
                      }}
                      className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors ${
                        splitMethod === tab.id
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

              {splitMethod !== 'equal' && (
                <div className="space-y-2.5 bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-2xl">
                  {participantIds.map((pid) => (
                    <div key={pid} className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 w-36 truncate">
                        {getMemberById(pid).fullName}
                      </span>
                      <div className="flex-1">
                        <PersianNumberInput
                          value={customSplitValues[pid] || 0}
                          onChange={(val) =>
                            setCustomSplitValues((prev) => ({ ...prev, [pid]: val }))
                          }
                          suffix={splitMethod === 'percentage' ? '٪' : 'تومان'}
                          formatThousands={splitMethod === 'custom'}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-500">
                      {splitMethod === 'percentage' ? 'مجموع درصدها:' : 'مجموع سهم‌ها:'}
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {splitMethod === 'percentage'
                        ? `${toPersianDigits(
                            participantIds.reduce((acc, pid) => acc + (customSplitValues[pid] || 0), 0)
                          )}٪ از ۱۰۰٪`
                        : `${formatToman(
                            participantIds.reduce((acc, pid) => acc + (customSplitValues[pid] || 0), 0)
                          )} از ${formatToman(amount)}`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  یادداشت (اختیاری)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="توضیح کوتاه..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  تصویر فاکتور / رسید (اختیاری)
                </label>
                <label className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:border-teal-500">
                  <ImageIcon className="w-4 h-4" />
                  <span>{receiptDataUrl ? 'تصویر انتخاب شد (تغییر)' : 'انتخاب عکس رسید'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-4 h-4 accent-teal-600 rounded"
              />
              <Repeat className="w-4 h-4 text-teal-600" />
              <span>این هزینه ماهانه تکرار می‌شود (مانند قبض اینترنت یا آب)</span>
            </label>

            <div className="flex items-center gap-3 pt-3">
              <button
                type="submit"
                className="flex-1 min-h-[50px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm transition-colors"
              >
                {editingExpenseId ? 'ذخیره تغییرات' : 'ثبت هزینه'}
              </button>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="min-h-[50px] px-5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm"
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
