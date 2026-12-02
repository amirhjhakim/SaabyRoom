import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Minus,
  ShoppingCart,
  Share2,
  Check,
  Trash2,
  Package,
  X,
  AlertTriangle,
  Edit3,
  Image as ImageIcon,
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
  normalizePersianText,
  parseNumericInput,
  toPersianDigits,
} from '../utils/dormLogic';
import { ConfirmDialog, PersianNumberInput, SlimSearchBar } from './SharedUI';
import { CustomScrollArea } from './ScrollIndicator';

const INVENTORY_CATEGORIES: InventoryCategory[] = ['خوراکی', 'نظافت', 'وسایل', 'سایر'];
const INVENTORY_UNITS: InventoryUnit[] = ['عدد', 'بسته', 'کیلو', 'لیتر'];
const SHOPPING_UNITS = ['عدد', 'بسته', 'کیلو', 'لیتر', 'گرم'] as const;

interface LinkedInventoryExpenseInfo {
  amount: number;
  payerId: MemberId;
  participantIds: MemberId[];
}

interface InventoryTabProps {
  currentUser: MemberId;
  inventory: InventoryItem[];
  shoppingList: ShoppingItem[];
  onAdjustQuantity: (
    itemId: string,
    delta: number,
    expenseInfo?: LinkedInventoryExpenseInfo
  ) => void;
  onAddInventoryItem: (
    item: Omit<InventoryItem, 'id' | 'updatedAt'>,
    expenseInfo?: LinkedInventoryExpenseInfo
  ) => void;
  onUpdateInventoryItem: (
    itemId: string,
    updates: Omit<InventoryItem, 'id' | 'updatedAt'>
  ) => void;
  onDeleteInventoryItem: (itemId: string) => void;
  onAddShoppingItem: (name: string, quantityText: string) => void;
  onUpdateShoppingItem: (id: string, name: string, quantityText: string) => void;
  onToggleShoppingItem: (id: string) => void;
  onDeleteShoppingItem: (id: string) => void;
  onClearCheckedShoppingItems: () => void;
  onShowToast: (msg: string) => void;
}

export const InventoryTab: React.FC<InventoryTabProps> = ({
  currentUser,
  inventory,
  shoppingList,
  onAdjustQuantity,
  onAddInventoryItem,
  onUpdateInventoryItem,
  onDeleteInventoryItem,
  onAddShoppingItem,
  onUpdateShoppingItem,
  onToggleShoppingItem,
  onDeleteShoppingItem,
  onClearCheckedShoppingItems,
  onShowToast,
}) => {
  const [subView, setSubView] = useState<'inventory' | 'shopping'>('inventory');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<InventoryCategory | 'all'>('all');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ name: string; url: string } | null>(null);

  // Add / Edit item modal state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InventoryCategory>('خوراکی');
  const [quantity, setQuantity] = useState<number>(1);
  const [unit, setUnit] = useState<InventoryUnit>('عدد');
  const [minThreshold, setMinThreshold] = useState<number>(1);
  const [ownership, setOwnership] = useState<OwnershipType>('مشترک');
  const [ownerId, setOwnerId] = useState<MemberId>(currentUser);
  const [note, setNote] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [recordAsExpense, setRecordAsExpense] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState<number>(0);
  const [expensePayerId, setExpensePayerId] = useState<MemberId>(currentUser);
  const [expenseParticipants, setExpenseParticipants] = useState<MemberId[]>(
    MEMBERS.map((m) => m.id)
  );
  const [itemFormError, setItemFormError] = useState<string | null>(null);

  // Restock modal state
  const [restockItem, setRestockItem] = useState<InventoryItem | null>(null);
  const [restockDelta, setRestockDelta] = useState<number>(1);
  const [restockAsExpense, setRestockAsExpense] = useState(false);
  const [restockCost, setRestockCost] = useState<number>(0);
  const [restockPayer, setRestockPayer] = useState<MemberId>(currentUser);
  const [restockParticipants, setRestockParticipants] = useState<MemberId[]>(
    MEMBERS.map((m) => m.id)
  );
  const [restockError, setRestockError] = useState<string | null>(null);

  // Manual shopping item composer state (redesigned)
  const shopNameInputRef = useRef<HTMLInputElement | null>(null);
  const [newShopName, setNewShopName] = useState('');
  const [newShopCount, setNewShopCount] = useState('۱');
  const [newShopUnit, setNewShopUnit] = useState<(typeof SHOPPING_UNITS)[number]>('عدد');
  const [duplicateTarget, setDuplicateTarget] = useState<ShoppingItem | null>(null);
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [editShopName, setEditShopName] = useState('');
  const [editShopQty, setEditShopQty] = useState('');
  const [swipeState, setSwipeState] = useState<{ id: string; startX: number; dx: number } | null>(null);

  const normalizedQuery = normalizePersianText(searchQuery);
  const filteredItems = inventory.filter((item) => {
    const matchesSearch =
      !normalizedQuery ||
      normalizePersianText(item.name).includes(normalizedQuery) ||
      (item.note && normalizePersianText(item.note).includes(normalizedQuery));
    const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
    const isLow = item.quantity <= item.minThreshold;
    const matchesLow = !onlyLowStock || isLow;
    return matchesSearch && matchesCat && matchesLow;
  });

  const lowStockInventory = inventory.filter((i) => i.quantity <= i.minThreshold);
  const checkedShoppingCount = shoppingList.filter((s) => s.checked).length;

  useEffect(() => {
    if (duplicateTarget && !shoppingList.some((s) => s.id === duplicateTarget.id)) {
      setDuplicateTarget(null);
      setNewShopName('');
    }
    if (editingShopId && !shoppingList.some((s) => s.id === editingShopId)) {
      setEditingShopId(null);
    }
  }, [shoppingList, duplicateTarget, editingShopId]);

  const resetAddForm = () => {
    setEditingItemId(null);
    setName('');
    setCategory('خوراکی');
    setQuantity(1);
    setUnit('عدد');
    setMinThreshold(1);
    setOwnership('مشترک');
    setOwnerId(currentUser);
    setNote('');
    setPhotoDataUrl(undefined);
    setRecordAsExpense(false);
    setExpenseAmount(0);
    setExpensePayerId(currentUser);
    setExpenseParticipants(MEMBERS.map((m) => m.id));
    setItemFormError(null);
  };

  const openEditItem = (item: InventoryItem) => {
    setEditingItemId(item.id);
    setName(item.name);
    setCategory(item.category);
    setQuantity(item.quantity);
    setUnit(item.unit);
    setMinThreshold(item.minThreshold);
    setOwnership(item.ownership);
    setOwnerId(item.ownerId || currentUser);
    setNote(item.note || '');
    setPhotoDataUrl(item.photoDataUrl);
    setRecordAsExpense(false);
    setExpenseAmount(0);
    setItemFormError(null);
    setIsAddOpen(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleParticipant = (
    id: MemberId,
    setter: React.Dispatch<React.SetStateAction<MemberId[]>>
  ) => {
    setter((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((p) => p !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    setItemFormError(null);
    if (!name.trim()) {
      setItemFormError('لطفاً نام کالا را وارد کنید.');
      return;
    }

    if (!editingItemId && ownership === 'مشترک' && recordAsExpense) {
      if (expenseAmount <= 0) {
        setItemFormError('برای ثبت به‌عنوان هزینه، مبلغ خرید باید بیشتر از صفر تومان باشد.');
        return;
      }
      if (expenseParticipants.length === 0) {
        setItemFormError('حداقل یک نفر را به‌عنوان شریک در هزینه انتخاب کنید.');
        return;
      }
    }

    const payload: Omit<InventoryItem, 'id' | 'updatedAt'> = {
      name: name.trim(),
      category,
      quantity,
      unit,
      minThreshold,
      ownership,
      ownerId: ownership === 'شخصی' ? ownerId : undefined,
      note: note.trim() || undefined,
      photoDataUrl,
    };

    if (editingItemId) {
      onUpdateInventoryItem(editingItemId, payload);
    } else {
      const shouldCreateExpense = ownership === 'مشترک' && recordAsExpense && expenseAmount > 0;
      onAddInventoryItem(
        payload,
        shouldCreateExpense
          ? {
              amount: expenseAmount,
              payerId: expensePayerId,
              participantIds: expenseParticipants,
            }
          : undefined
      );
    }

    resetAddForm();
    setIsAddOpen(false);
  };

  const handleConfirmRestock = (e: React.FormEvent) => {
    e.preventDefault();
    setRestockError(null);
    if (!restockItem || restockDelta <= 0) {
      setRestockError('مقدار افزایش موجودی باید بیشتر از صفر باشد.');
      return;
    }
    if (restockItem.ownership === 'مشترک' && restockAsExpense) {
      if (restockCost <= 0) {
        setRestockError('برای ثبت به‌عنوان هزینه، مبلغ خرید را وارد کنید.');
        return;
      }
      if (restockParticipants.length === 0) {
        setRestockError('حداقل یک نفر باید در این هزینه سهیم باشد.');
        return;
      }
    }

    const shouldCreateExpense =
      restockItem.ownership === 'مشترک' && restockAsExpense && restockCost > 0;
    onAdjustQuantity(
      restockItem.id,
      restockDelta,
      shouldCreateExpense
        ? {
            amount: restockCost,
            payerId: restockPayer,
            participantIds: restockParticipants,
          }
        : undefined
    );
    setRestockItem(null);
    setRestockDelta(1);
    setRestockCost(0);
    setRestockError(null);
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

  const handleAddManualShopping = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedName = newShopName.trim();
    if (!trimmedName) return;

    const normalizedNew = normalizePersianText(trimmedName);
    const existingDuplicate = shoppingList.find(
      (s) => !s.checked && normalizePersianText(s.name) === normalizedNew
    );

    if (existingDuplicate && (!duplicateTarget || duplicateTarget.id !== existingDuplicate.id)) {
      setDuplicateTarget(existingDuplicate);
      return;
    }

    const parsedCount = Math.max(1, parseNumericInput(newShopCount) || 1);
    const qtyText = `${toPersianDigits(parsedCount)} ${newShopUnit}`;

    onAddShoppingItem(trimmedName, qtyText);
    setNewShopName('');
    setNewShopCount('۱');
    setDuplicateTarget(null);
    window.setTimeout(() => shopNameInputRef.current?.focus(), 10);
  };

  const handleMergeDuplicateShopping = () => {
    if (!duplicateTarget) return;
    const addCount = Math.max(1, parseNumericInput(newShopCount) || 1);
    const currentNum = parseNumericInput(duplicateTarget.quantityText) || 1;
    const unitMatch = duplicateTarget.quantityText.replace(/[0-9۰-۹\s]/g, '').trim() || newShopUnit;
    const mergedQty = `${toPersianDigits(currentNum + addCount)} ${unitMatch}`;
    onUpdateShoppingItem(duplicateTarget.id, duplicateTarget.name, mergedQty);
    setNewShopName('');
    setNewShopCount('۱');
    setDuplicateTarget(null);
    onShowToast(`مقدار «${duplicateTarget.name}» به ${mergedQty} افزایش یافت.`);
    window.setTimeout(() => shopNameInputRef.current?.focus(), 10);
  };

  const startEditingShopItem = (item: ShoppingItem) => {
    setEditingShopId(item.id);
    setEditShopName(item.name);
    setEditShopQty(item.quantityText);
  };

  const saveEditingShopItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingShopId) return;
    const trimmed = editShopName.trim();
    if (!trimmed) return;
    onUpdateShoppingItem(editingShopId, trimmed, editShopQty.trim() || '۱ عدد');
    setEditingShopId(null);
    onShowToast('قلم لیست خرید ویرایش شد.');
  };

  return (
    <div className="space-y-5 pb-24 md:pb-10">
      {/* Segmented Switcher: انبار اتاق | لیست خرید */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSubView('inventory')}
          className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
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
          className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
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
          <div className="flex items-center gap-2">
            <SlimSearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="جستجوی کالا در انبار یا یخچال..."
            />
            <button
              type="button"
              onClick={() => {
                resetAddForm();
                setIsAddOpen(true);
              }}
              className="h-10 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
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
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
              <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <div className="text-base font-bold text-slate-800 dark:text-slate-200">
                {inventory.length === 0
                  ? 'انبار اتاق هنوز خالی است'
                  : 'کالایی با این جستجو یافت نشد'}
              </div>
              <p className="text-xs text-slate-500">
                {inventory.length === 0
                  ? 'اقلام یخچال و کمد اتاق را ثبت کنید تا موجودی و کمبودها خودکار پیگیری شوند.'
                  : 'فیلتر یا عبارت جستجو را تغییر دهید.'}
              </p>
              {inventory.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    resetAddForm();
                    setIsAddOpen(true);
                  }}
                  className="mt-1 min-h-[42px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>اولین کالای انبار را اضافه کنید</span>
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {filteredItems.map((item) => {
                const isLow = item.quantity <= item.minThreshold;
                return (
                  <div
                    key={item.id}
                    className={`px-3.5 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-2.5 ${
                      isLow ? 'bg-amber-50/35 dark:bg-amber-950/10' : ''
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {item.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewPhoto({ name: item.name, url: item.photoDataUrl! })
                          }
                          aria-label={`مشاهده تصویر ${item.name}`}
                          className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0"
                        >
                          <img
                            src={item.photoDataUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                            {item.name}
                          </span>
                          {isLow && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                              کم‌موجود
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {item.ownership === 'مشترک'
                              ? 'مشترک'
                              : `شخصی (${getMemberById(item.ownerId || 'hakim').shortName})`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            حداقل {toPersianDigits(item.minThreshold)} {item.unit}
                          </span>
                        </div>
                        {item.note && (
                          <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {item.note}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Compact grouped [ − | qty | + ] stepper + subtle edit/trash icons */}
                    <div className="flex items-center gap-1 shrink-0">
                      <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5">
                        <button
                          type="button"
                          onClick={() => onAdjustQuantity(item.id, -1)}
                          disabled={item.quantity <= 0}
                          aria-label={`کاهش موجودی ${item.name}`}
                          className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors"
                        >
                          <Minus className="w-4 h-4" />
                        </button>

                        <div className="min-w-[44px] sm:min-w-[52px] px-1 text-center leading-tight">
                          <div
                            className={`text-sm font-bold tabular-nums ${
                              isLow
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {toPersianDigits(item.quantity)}
                          </div>
                          <div className="text-[10px] text-slate-400">{item.unit}</div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (item.ownership === 'مشترک') {
                              setRestockItem(item);
                              setRestockDelta(1);
                              setRestockAsExpense(false);
                              setRestockCost(0);
                              setRestockPayer(currentUser);
                              setRestockParticipants(MEMBERS.map((m) => m.id));
                              setRestockError(null);
                            } else {
                              onAdjustQuantity(item.id, 1);
                            }
                          }}
                          aria-label={`افزایش موجودی ${item.name}`}
                          className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        aria-label={`ویرایش ${item.name}`}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(item.id)}
                        aria-label={`حذف ${item.name}`}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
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
                        setRestockAsExpense(item.ownership === 'مشترک');
                        setRestockCost(0);
                        setRestockPayer(currentUser);
                        setRestockParticipants(MEMBERS.map((m) => m.id));
                        setRestockError(null);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-bold shrink-0"
                    >
                      خریداری شد (+شارژ)
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                اقلام دستی لیست خرید
              </h3>
              {checkedShoppingCount > 0 && (
                <button
                  type="button"
                  onClick={onClearCheckedShoppingItems}
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  پاک‌سازی تیک‌خورده‌ها ({toPersianDigits(checkedShoppingCount)})
                </button>
              )}
            </div>
            {/* Redesigned Inline Manual Shopping List Composer */}
            <form
              onSubmit={handleAddManualShopping}
              noValidate
              className="space-y-2.5 p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80"
            >
              <div className="relative">
                <input
                  ref={shopNameInputRef}
                  type="text"
                  value={newShopName}
                  onChange={(e) => {
                    setNewShopName(e.target.value);
                    if (duplicateTarget) setDuplicateTarget(null);
                  }}
                  placeholder="افزودن قلم جدید..."
                  aria-label="نام قلم جدید لیست خرید"
                  className="w-full h-10 px-3.5 pl-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
                />
                {newShopName.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewShopName('');
                      setDuplicateTarget(null);
                      shopNameInputRef.current?.focus();
                    }}
                    aria-label="پاک کردن نام قلم"
                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center absolute left-1.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={newShopCount}
                  onChange={(e) => setNewShopCount(toPersianDigits(e.target.value.replace(/[^0-9۰-۹]/g, '')))}
                  placeholder="۱"
                  aria-label="تعداد"
                  className="w-16 h-9 px-2 text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                />

                <select
                  aria-label="واحد قلم خرید"
                  value={newShopUnit}
                  onChange={(e) =>
                    setNewShopUnit(e.target.value as (typeof SHOPPING_UNITS)[number])
                  }
                  className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-teal-600"
                >
                  {SHOPPING_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={!newShopName.trim()}
                  className="mr-auto h-9 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن</span>
                </button>
              </div>

              {duplicateTarget && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-amber-800 dark:text-amber-200">
                    «{duplicateTarget.name}» از قبل در لیست وجود دارد ({toPersianDigits(duplicateTarget.quantityText)}).
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleMergeDuplicateShopping}
                      className="h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
                    >
                      افزایش مقدار
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddManualShopping()}
                      className="h-7 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] font-bold"
                    >
                      ثبت جداگانه
                    </button>
                  </div>
                </div>
              )}
            </form>

            {shoppingList.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                هنوز قلم دستی در لیست خرید ثبت نشده است. نام کالا را در کادر بالا بنویسید و روی «افزودن» بزنید.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {shoppingList.map((s) => {
                  const isEditing = editingShopId === s.id;
                  const isSwiping = swipeState?.id === s.id;
                  const swipeDx = isSwiping ? swipeState.dx : 0;

                  if (isEditing) {
                    return (
                      <form
                        key={s.id}
                        onSubmit={saveEditingShopItem}
                        className="py-2.5 flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          value={editShopName}
                          onChange={(e) => setEditShopName(e.target.value)}
                          autoFocus
                          className="flex-1 min-w-[140px] h-9 px-3 rounded-xl border border-teal-500 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="text"
                          value={editShopQty}
                          onChange={(e) => setEditShopQty(e.target.value)}
                          className="w-24 h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="submit"
                          className="h-9 px-3 rounded-xl bg-teal-600 text-white text-xs font-bold"
                        >
                          ذخیره
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingShopId(null)}
                          className="h-9 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs"
                        >
                          لغو
                        </button>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={s.id}
                      onTouchStart={(e) => {
                        const touch = e.touches[0];
                        if (touch) setSwipeState({ id: s.id, startX: touch.clientX, dx: 0 });
                      }}
                      onTouchMove={(e) => {
                        const touch = e.touches[0];
                        if (!touch || !swipeState || swipeState.id !== s.id) return;
                        // RTL-mirrored swipe: swipe right (positive dx) to reveal delete
                        const delta = Math.max(0, Math.min(96, touch.clientX - swipeState.startX));
                        setSwipeState({ ...swipeState, dx: delta });
                      }}
                      onTouchEnd={() => {
                        if (swipeState && swipeState.id === s.id && swipeState.dx >= 72) {
                          onDeleteShoppingItem(s.id);
                          onShowToast(`«${s.name}» از لیست خرید حذف شد.`);
                        }
                        setSwipeState(null);
                      }}
                      style={{
                        transform: swipeDx > 0 ? `translateX(${swipeDx}px)` : undefined,
                        opacity: swipeDx > 0 ? Math.max(0.4, 1 - swipeDx / 120) : 1,
                      }}
                      className="shop-item-enter py-2.5 flex items-center justify-between gap-2 transition-transform"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleShoppingItem(s.id)}
                        aria-label={`تیک زدن ${s.name}`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      >
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                            s.checked
                              ? 'bg-teal-600 border-teal-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {s.checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditingShopItem(s)}
                        className="flex-1 min-w-0 text-right py-0.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 px-1.5 transition-colors"
                        title="برای ویرایش بزنید"
                      >
                        <div
                          className={`text-sm font-medium truncate ${
                            s.checked
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {s.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {toPersianDigits(s.quantityText)}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteShoppingItem(s.id)}
                        aria-label={`حذف ${s.name} از لیست خرید`}
                        className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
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

      {/* Photo Preview Lightbox */}
      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تصویر ${previewPhoto.name}`}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {previewPhoto.name}
              </h3>
              <button
                type="button"
                aria-label="بستن پیش‌نمایش تصویر"
                onClick={() => setPreviewPhoto(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.name}
              referrerPolicy="no-referrer"
              className="w-full max-h-[65vh] object-contain rounded-2xl bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      )}

      {/* Restock Modal with "ثبت به‌عنوان هزینه" toggle & participants */}
      {restockItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="افزایش موجودی انبار"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <CustomScrollArea
            indicatorId="inventory-restock"
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-[90vh]"
            contentClassName="p-6"
          >
          <form onSubmit={handleConfirmRestock} noValidate className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                شارژ موجودی «{restockItem.name}»
              </h3>
              <button
                type="button"
                aria-label="بستن فرم شارژ"
                onClick={() => setRestockItem(null)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {restockError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-600 dark:text-rose-300">
                {restockError}
              </div>
            )}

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
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        افراد شریک در این هزینه ({toPersianDigits(restockParticipants.length)} نفر)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {MEMBERS.map((m) => {
                          const active = restockParticipants.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => toggleParticipant(m.id, setRestockParticipants)}
                              className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors ${
                                active
                                  ? 'bg-teal-600 text-white border-teal-600'
                                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {m.fullName}
                            </button>
                          );
                        })}
                      </div>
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
          </CustomScrollArea>
        </div>
      )}

      {/* Add / Edit Inventory Item Modal */}
      {isAddOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingItemId ? 'ویرایش کالای انبار' : 'افزودن کالای جدید به انبار'}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <CustomScrollArea
            indicatorId="inventory-form"
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-[90vh]"
            contentClassName="p-6"
          >
          <form onSubmit={handleSaveItem} noValidate className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {editingItemId ? 'ویرایش کالای انبار' : 'افزودن کالا به انبار'}
              </h3>
              <button
                type="button"
                aria-label="بستن فرم کالا"
                onClick={() => setIsAddOpen(false)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {itemFormError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-600 dark:text-rose-300">
                {itemFormError}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                نام کالا
              </label>
              <input
                type="text"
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
            ) : !editingItemId ? (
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
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        افراد شریک در این هزینه ({toPersianDigits(expenseParticipants.length)} نفر)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {MEMBERS.map((m) => {
                          const active = expenseParticipants.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => toggleParticipant(m.id, setExpenseParticipants)}
                              className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors ${
                                active
                                  ? 'bg-teal-600 text-white border-teal-600'
                                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {m.fullName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  تصویر کالا (اختیاری)
                </label>
                <label className="w-full min-h-[44px] px-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:border-teal-500">
                  <ImageIcon className="w-4 h-4" />
                  <span>{photoDataUrl ? 'تصویر انتخاب شد (تغییر)' : 'انتخاب عکس کالا'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {photoDataUrl && (
              <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <img
                  src={photoDataUrl}
                  alt="پیش‌نمایش کالا"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(undefined)}
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 px-2 py-1"
                >
                  حذف تصویر
                </button>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm"
              >
                {editingItemId ? 'ذخیره تغییرات' : 'ذخیره در انبار'}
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
          </CustomScrollArea>
        </div>
      )}
    </div>
  );
};
