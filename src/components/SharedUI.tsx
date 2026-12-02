import React, { useState } from 'react';
import { MemberId, JalaliDate } from '../types';
import {
  getMemberById,
  toPersianDigits,
  formatPersianNumber,
  parseNumericInput,
  JALALI_MONTHS,
  getJalaliMonthDays,
  getJalaliMonthStartWeekday,
  getTodayJalali,
  formatJalaliDate,
} from '../utils/dormLogic';
import { Calendar, ChevronDown, AlertTriangle, Search, X } from 'lucide-react';

export function MemberAvatar({
  memberId,
  size = 'md',
}: {
  memberId: MemberId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const member = getMemberById(memberId);
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
  }[size];

  return (
    <div
      className={`${sizeClasses} ${member.bgClass} text-white rounded-full flex items-center justify-center font-bold shrink-0 shadow-xs select-none`}
      title={member.fullName}
    >
      {member.initial}
    </div>
  );
}

/**
 * Numeric input that accepts both Persian and English digits, displays formatted Persian digits,
 * and is LTR-aligned internally while right-anchored in the form.
 */
export function PersianNumberInput({
  value,
  onChange,
  placeholder = '۰',
  suffix = 'تومان',
  id,
  label,
  min = 0,
  max = 1000000000,
  formatThousands = true,
}: {
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
  suffix?: string;
  id?: string;
  label?: string;
  min?: number;
  max?: number;
  formatThousands?: boolean;
}) {
  const displayValue =
    value === 0
      ? ''
      : formatThousands
      ? formatPersianNumber(value)
      : toPersianDigits(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!raw.trim()) {
      onChange(0);
      return;
    }
    const parsed = parseNumericInput(raw);
    const clamped = Math.max(min, Math.min(max, parsed));
    onChange(clamped);
  };

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          dir="ltr"
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder}
          className="w-full min-h-[48px] px-4 py-2.5 pl-16 text-right font-bold text-base tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 transition-shadow"
        />
        {suffix && (
          <span className="absolute left-3.5 text-xs font-medium text-slate-500 dark:text-slate-400 pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Interactive Jalali (Shamsi) Date Picker with week starting on Saturday (شنبه تا جمعه)
 */
export function JalaliDatePicker({
  value,
  onChange,
  label = 'تاریخ (شمسی)',
}: {
  value: JalaliDate;
  onChange: (d: JalaliDate) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const daysInMonth = getJalaliMonthDays(value.year, value.month);
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const weekDays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

  // Exact weekday for day 1 of this Jalali month (0 = Saturday ... 6 = Friday)
  const startOffset = getJalaliMonthStartWeekday(value.year, value.month);
  const today = getTodayJalali();

  return (
    <div className="w-full relative">
      {label && (
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span>{formatJalaliDate(value)}</span>
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400" />
      </button>

      {open && (
        <div className="mt-2 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg z-30">
          <div className="flex items-center justify-between gap-2 mb-3">
            <select
              aria-label="ماه شمسی"
              value={value.month}
              onChange={(e) => {
                const newMonth = Number(e.target.value);
                const maxDay = getJalaliMonthDays(value.year, newMonth);
                onChange({
                  ...value,
                  month: newMonth,
                  day: Math.min(value.day, maxDay),
                });
              }}
              className="flex-1 min-h-[40px] px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              {JALALI_MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="سال شمسی"
              value={value.year}
              onChange={(e) =>
                onChange({ ...value, year: Number(e.target.value) })
              }
              className="w-24 min-h-[40px] px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums"
            >
              {[today.year - 1, today.year, today.year + 1].map((yr) => (
                <option key={yr} value={yr}>
                  {toPersianDigits(yr)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                onChange(today);
                setOpen(false);
              }}
              className="min-h-[40px] px-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-bold shrink-0"
            >
              امروز
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-400 dark:text-slate-500 mb-1.5 font-medium">
            {weekDays.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: startOffset }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {daysArray.map((d) => {
              const isSelected = d === value.day;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    onChange({ ...value, day: d });
                    setOpen(false);
                  }}
                  className={`h-9 rounded-lg text-xs font-medium tabular-nums flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-teal-600 text-white font-bold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {toPersianDigits(d)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Confirmation modal for destructive actions (delete) in Persian
 */
export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'حذف کن',
  cancelLabel = 'انصراف',
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
          {message}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 min-h-[48px] px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold rounded-xl transition-colors"
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[48px] px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium rounded-xl transition-colors"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Slim unified 40px search bar used across Expenses and Inventory screens
 */
export function SlimSearchBar({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  ariaLabel?: string;
}) {
  return (
    <div className="relative flex-1">
      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full h-10 pr-9 pl-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 transition-colors"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="پاک کردن جستجو"
          className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center absolute left-1.5 top-1/2 -translate-y-1/2 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

