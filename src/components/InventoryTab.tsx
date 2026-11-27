import React, { useState } from 'react';
import {
  Search,
  Plus,
  Minus,
  ShoppingCart,
  Share2,
  Check,
  Trash2,
  Package,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  InventoryCategory,
  InventoryItem,
  InventoryUnit,
  MemberId,
  OwnershipType,
  ShoppingItem,
} from '../types';
import {
  getMemberById,
  MEMBERS,
  toPersianDigits,
} from '../utils/dormLogic';
import { ConfirmDialog, PersianNumberInput } from './SharedUI';

const INVENTORY_CATEGORIES: InventoryCategory[] = ['خوراکی', 'نظافت', 'وسایل', 'سایر'];
const INVENTORY_UNITS: InventoryUnit[] = ['عدد', 'بسته', 'کیلو', 'لیتر'];

interface InventoryTabProps {
  currentUser: MemberId;
  inventory: InventoryItem[];
  shoppingList: ShoppingItem[];
  onAdjustQuantity: (
    itemId: string,
    delta: number,
    expenseInfo?: { amount: number; payerId: MemberId }
  ) => void;
  onAddInventoryItem: (
    item: Omit<InventoryItem, 'id' | 'updatedAt'>,
    expenseInfo?: { amount: number; payerId: MemberId }
  ) => void;
  onDeleteInventoryItem: (itemId: string) => void;
  onAddShoppingItem: (name: string, quantityText: string) => void;
  onToggleShoppingItem: (id: string) => void;
  onDeleteShoppingItem: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export const InventoryTab: React.FC<InventoryTabProps> = ({
  currentUser,
  inventory,
  shoppingList,
  onAdjustQuantity,
  onAddInventoryItem,
  onDeleteInventoryItem,
  onAddShoppingItem,
  onToggleShoppingItem,
  onDeleteShoppingItem,
  onShowToast,
}) => {
  const [subView, setSubView] = useState<'inventory' | 'shopping'>('inventory');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<InventoryCategory | 'all'>('all');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Add item modal state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InventoryCategory>('خوراکی');
  const [quantity, setQuantity] = useState<number>(1);
  const [unit, setUnit] = useState<InventoryUnit>('عدد');
  const [minThreshold, setMinThreshold] = useState<number>(1);
  const [ownership, setOwnership] = useState<OwnershipType>('مشترک');
  const [ownerId, setOwnerId] = useState<MemberId>(currentUser);
  const [note, setNote] = useState('');
  const [recordAsExpense, setRecordAsExpense] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState<number>(0);
  const [expensePayerId, setExpensePayerId] = useState<MemberId>(currentUser);

  // Restock modal state
  const [restockItem, setRestockItem] = useState<InventoryItem | null>(null);
  const [restockDelta, setRestockDelta] = useState<number>(1);
  const [restockAsExpense, setRestockAsExpense] = useState(false);
  const [restockCost, setRestockCost] = useState<number>(0);
  const [restockPayer, setRestockPayer] = useState<MemberId>(currentUser);

  // Manual shopping item input
  const [newShopName, setNewShopName] = useState('');
  const [newShopQty, setNewShopQty] = useState('۱ عدد');

  const filteredItems = inventory.filter((item) => {
    const matchesSearch =
      !searchQuery.trim() ||
      item.name.includes(searchQuery.trim()) ||
      (item.note && item.note.includes(searchQuery.trim()));
    const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
    const isLow = item.quantity <= item.minThreshold;
    const matchesLow = !onlyLowStock || isLow;
    return matchesSearch && matchesCat && matchesLow;
  });

  const lowStockInventory = inventory.filter((i) => i.quantity <= i.minThreshold);

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const shouldCreateExpense = ownership === 'مشترک' && recordAsExpense && expenseAmount > 0;
    onAddInventoryItem(
      {
        name: name.trim(),
        category,
        quantity,
        unit,
        minThreshold,
        ownership,
        ownerId: ownership === 'شخصی' ? ownerId : undefined,
        note: note.trim() || undefined,
      },
      shouldCreateExpense ? { amount: expenseAmount, payerId: expensePayerId } : undefined
    );

    setName('');
    setQuantity(1);
    setMinThreshold(1);
    setNote('');
    setRecordAsExpense(false);
    setExpenseAmount(0);
    setIsAddOpen(false);
  };

  const handleConfirmRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockItem || restockDelta <= 0) return;
    const shouldCreateExpense =
      restockItem.ownership === 'مشترک' && restockAsExpense && restockCost > 0;
    onAdjustQuantity(
      restockItem.id,
      restockDelta,
      shouldCreateExpense ? { amount: restockCost, payerId: restockPayer } : undefined
    );
    setRestockItem(null);
    setRestockDelta(1);
    setRestockCost(0);
  };

  const handleShareShoppingList = async () => {
    const lines: string[] = ['🛒 لیست خرید اتاق خوابگاه:'];
    lowStockInventory.forEach((item) => {
      lines.push(
        `• ${item.name} (موجودی فعلی: ${toPersianDigits(item.quantity)} ${item.unit})`
      );
    });
    shoppingList
      .filter((s) => !s.checked)
      .forEach((s) => {
        lines.push(`• ${s.name} (${toPersianDigits(s.quantityText)})`);
      });

    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onShowToast('لیست خرید در حافظه کپی شد (آماده ارسال در تلگرام یا واتساپ).');
    } catch {
      onShowToast('لیست خرید آماده اشتراک‌گذاری است.');
    }
  };

  return (
    <div className="space-y-5 pb-24">
      {/* Segmented Switcher: انبار اتاق | لیست خرید */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSubView('inventory')}
          className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
            subView === 'inventory'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>موجودی انبار ({toPersianDigits(inventory.length)})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubView('shopping')}
          className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
            subView === 'shopping'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          <span>
            لیست خرید ({toPersianDigits(lowStockInventory.length + shoppingList.filter((s) => !s.checked).length)})
          </span>
        </button>
      </div>

      {subView === 'inventory' ? (
        <>
          <div className="flex gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی کالا در انبار یا یخچال..."
                className="w-full min-h-[48px] pr-10 pl-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="min-h-[48px] px-4 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>کالای جدید</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              همه دسته‌ها
            </button>
            {INVENTORY_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCategory(c)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
                  selectedCategory === c
                    ? 'bg-teal-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {c}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOnlyLowStock(!onlyLowStock)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                onlyLowStock
                  ? 'bg-amber-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>فقط کم‌موجود</span>
            </button>
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
              <div className="text-base font-bold text-slate-800 dark:text-slate-200">
                کالایی در انبار یافت نشد
              </div>
              <p className="text-xs text-slate-500 mt-1">
                می‌توانید اقلام یخچال و کمد اتاق را با دکمه «کالای جدید» اضافه کنید.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {filteredItems.map((item) => {
                const isLow = item.quantity <= item.minThreshold;
                return (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {item.name}
                        </span>
                        {isLow && (
                          <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                            · کم‌موجود
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.ownership === 'مشترک'
                            ? 'مشترک اتاق'
                            : `شخصی (${getMemberById(item.ownerId || 'hakim').fullName})`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          حداقل: {toPersianDigits(item.minThreshold)} {item.unit}
                        </span>
                      </div>
                      {item.note && (
                        <div className="text-xs text-slate-400 mt-1">{item.note}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAdjustQuantity(item.id, -1)}
                        disabled={item.quantity <= 0}
                        aria-label={`کاهش موجودی ${item.name}`}
                        className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <div className="min-w-[68px] text-center">
                        <div
                          className={`text-base font-bold tabular-nums ${
                            isLow
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {toPersianDigits(item.quantity)}
                        </div>
                        <div className="text-[11px] text-slate-400">{item.unit}</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (item.ownership === 'مشترک') {
                            setRestockItem(item);
                            setRestockDelta(1);
                            setRestockAsExpense(false);
                            setRestockCost(0);
                          } else {
                            onAdjustQuantity(item.id, 1);
                          }
                        }}
                        aria-label={`افزایش موجودی ${item.name}`}
                        className="w-11 h-11 rounded-xl bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(item.id)}
                        aria-label={`حذف ${item.name}`}
                        className="w-9 h-11 rounded-xl text-slate-400 hover:text-rose-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                لیست خرید هوشمند اتاق
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                اقلام کم‌موجود انبار به‌طور خودکار اینجا جمع‌آوری می‌شوند.
              </p>
            </div>
            <button
              type="button"
              onClick={handleShareShoppingList}
              className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-2"
            >
              <Share2 className="w-4 h-4" />
              <span>اشتراک‌گذاری متنی</span>
            </button>
          </div>

          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-bold text-amber-600 dark:text-amber-400">
              اقلام کم‌موجود انبار ({toPersianDigits(lowStockInventory.length)} مورد)
            </h3>
            {lowStockInventory.length === 0 ? (
              <p className="text-xs text-slate-500">هیچ کالای کم‌موجودی در انبار نیست.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {lowStockInventory.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        موجودی فعلی: {toPersianDigits(item.quantity)} {item.unit} (حداقل:{' '}
                        {toPersianDigits(item.minThreshold)} {item.unit})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRestockItem(item);
                        setRestockDelta(Math.max(1, item.minThreshold - item.quantity + 1));
                        setRestockAsExpense(true);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-bold"
                    >
                      خریداری شد (+شارژ)
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              اقلام دستی لیست خرید
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newShopName.trim()) return;
                onAddShoppingItem(newShopName.trim(), newShopQty.trim() || '۱ عدد');
                setNewShopName('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newShopName}
                onChange={(e) => setNewShopName(e.target.value)}
                placeholder="نام کالا (مثلاً: نان سنگک)..."
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="text"
                value={newShopQty}
                onChange={(e) => setNewShopQty(e.target.value)}
                placeholder="مقدار"
                className="w-24 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
              >
                افزودن
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {shoppingList.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleShoppingItem(s.id)}
                    className="flex items-center gap-3 text-right flex-1"
                  >
                    <div
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center ${
                        s.checked
                          ? 'bg-teal-600 border-teal-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {s.checked && <Check className="w-4 h-4" />}
                    </div>
                    <div>
                      <div
                        className={`text-sm font-medium ${
                          s.checked
                            ? 'line-through text-slate-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {s.name}
                      </div>
                      <div className="text-xs text-slate-400">{toPersianDigits(s.quantityText)}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteShoppingItem(s.id)}
                    aria-label={`حذف ${s.name} از لیست خرید`}
                    className="w-9 h-9 rounded-lg text-slate-400 hover:text-rose-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        title="حذف کالا از انبار؟"
        message="آیا از حذف این کالا از لیست انبار اتاق مطمئن هستید؟"
        onConfirm={() => {
          if (deleteTargetId) onDeleteInventoryItem(deleteTargetId);
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />

      {/* Restock Modal with "ثبت به‌عنوان هزینه" toggle */}
      {restockItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="افزایش موجودی انبار"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmRestock}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                شارژ موجودی «{restockItem.name}»
              </h3>
              <button
                type="button"
                onClick={() => setRestockItem(null)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <PersianNumberInput
              label={`مقدار اضافه‌شده (${restockItem.unit})`}
              value={restockDelta}
              onChange={setRestockDelta}
              suffix={restockItem.unit}
              formatThousands={false}
            />

            {restockItem.ownership === 'مشترک' && (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    ثبت به‌عنوان هزینه
                  </span>
                  <input
                    type="checkbox"
                    checked={restockAsExpense}
                    onChange={(e) => setRestockAsExpense(e.target.checked)}
                    className="w-5 h-5 accent-teal-600 rounded"
                  />
                </label>

                {restockAsExpense && (
                  <div className="space-y-3 pt-2 border-t border-slate-200/60 dark:border-slate-700">
                    <PersianNumberInput
                      label="مبلغ خرید"
                      value={restockCost}
                      onChange={setRestockCost}
                      suffix="تومان"
                    />
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        پرداخت‌کننده
                      </label>
                      <select
                        value={restockPayer}
                        onChange={(e) => setRestockPayer(e.target.value as MemberId)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                      >
                        {MEMBERS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm"
              >
                ثبت افزایش موجودی
              </button>
              <button
                type="button"
                onClick={() => setRestockItem(null)}
                className="min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm"
              >
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add New Inventory Item Modal */}
      {isAddOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="افزودن کالای جدید به انبار"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleCreateItem}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 max-h-[90vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                افزودن کالا به انبار
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                نام کالا
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: تخم‌مرغ، مایع دستشویی..."
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  دسته‌بندی
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as InventoryCategory)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {INVENTORY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  واحد شمارش
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as InventoryUnit)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {INVENTORY_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <PersianNumberInput
                label="موجودی فعلی"
                value={quantity}
                onChange={setQuantity}
                suffix={unit}
                formatThousands={false}
              />
              <PersianNumberInput
                label="حداقل آستانه هشدار"
                value={minThreshold}
                onChange={setMinThreshold}
                suffix={unit}
                formatThousands={false}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                مالکیت کالا
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['مشترک', 'شخصی'] as const).map((ow) => (
                  <button
                    key={ow}
                    type="button"
                    onClick={() => setOwnership(ow)}
                    className={`min-h-[44px] rounded-xl text-xs font-bold ${
                      ownership === ow
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {ow === 'مشترک' ? 'مشترک اتاق' : 'شخصی'}
                  </button>
                ))}
              </div>
            </div>

            {ownership === 'شخصی' ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  مالک شخصی
                </label>
                <select
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value as MemberId)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {MEMBERS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    ثبت به‌عنوان هزینه
                  </span>
                  <input
                    type="checkbox"
                    checked={recordAsExpense}
                    onChange={(e) => setRecordAsExpense(e.target.checked)}
                    className="w-5 h-5 accent-teal-600 rounded"
                  />
                </label>
                {recordAsExpense && (
                  <div className="space-y-3 pt-2 border-t border-slate-200/60 dark:border-slate-700">
                    <PersianNumberInput
                      label="مبلغ خرید کالا"
                      value={expenseAmount}
                      onChange={setExpenseAmount}
                      suffix="تومان"
                    />
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        پرداخت‌کننده
                      </label>
                      <select
                        value={expensePayerId}
                        onChange={(e) => setExpensePayerId(e.target.value as MemberId)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                      >
                        {MEMBERS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                توضیح یا محل نگهداری (اختیاری)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثلاً: طبقه بالای یخچال"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm"
              >
                ذخیره در انبار
              </button>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm"
              >
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
