import React, { useCallback, useEffect, useState } from 'react';
import {
  Home,
  Receipt,
  Package,
  PieChart,
  Calendar as CalendarIcon,
  Wallet,
  Settings,
  Sun,
  Moon,
  Bell,
  UserCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActivityLog,
  DebtTransfer,
  Expense,
  InventoryItem,
  LocalNotificationRecord,
  LocalNotificationSettings,
  MemberId,
  Settlement,
  ShoppingItem,
} from './types';
import {
  buildLowStockNotificationPayload,
  buildWeeklyBalanceNotificationPayload,
  calculateMemberBalances,
  calculateParticipantShares,
  DEFAULT_NOTIFICATION_SETTINGS,
  formatJalaliDate,
  formatToman,
  getMemberById,
  getTodayJalali,
  MEMBERS,
  simplifyDebts,
  toPersianDigits,
} from './utils/dormLogic';
import {
  INITIAL_ACTIVITIES,
  INITIAL_EXPENSES,
  INITIAL_INVENTORY,
  INITIAL_SETTLEMENTS,
  INITIAL_SHOPPING_ITEMS,
} from './utils/seedData';
import { SyncedRoomState, useRoomSync } from './utils/useRoomSync';
import { ConfirmDialog, MemberAvatar } from './components/SharedUI';
import { GlobalRipple } from './components/GlobalRipple';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  CustomScrollArea,
  GlobalWindowScrollIndicator,
} from './components/ScrollIndicator';
import { HomeTab } from './components/HomeTab';
import { ExpensesTab } from './components/ExpensesTab';
import { InventoryTab } from './components/InventoryTab';
import { ReportsTab } from './components/ReportsTab';
import { CalendarTab } from './components/CalendarTab';
import { SettlementTab } from './components/SettlementTab';

type TabId = 'home' | 'expenses' | 'inventory' | 'reports' | 'calendar' | 'settlement';

const NAV_TABS: {
  id: TabId;
  label: string;
  icon: typeof Home;
}[] = [
  { id: 'home', label: 'خانه', icon: Home },
  { id: 'expenses', label: 'هزینه‌ها', icon: Receipt },
  { id: 'inventory', label: 'انبار', icon: Package },
  { id: 'reports', label: 'گزارشات', icon: PieChart },
  { id: 'calendar', label: 'تقویم', icon: CalendarIcon },
  { id: 'settlement', label: 'تسویه‌حساب', icon: Wallet },
];

const STORAGE_KEYS = {
  USER: 'hamotaghi_current_user',
  EXPENSES: 'hamotaghi_expenses_v2',
  INVENTORY: 'hamotaghi_inventory_v2',
  SETTLEMENTS: 'hamotaghi_settlements_v2',
  SHOPPING: 'hamotaghi_shopping_v2',
  ACTIVITIES: 'hamotaghi_activities_v2',
  ARCHIVED_MONTHS: 'hamotaghi_archived_months_v2',
  THEME: 'hamotaghi_theme_v1',
  NOTIFICATION_SETTINGS: 'hamotaghi_notification_settings_v2',
  NOTIFICATION_LOG: 'hamotaghi_notification_log_v2',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const isAutoStart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [currentUser, setCurrentUser] = useState<MemberId | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.USER) as MemberId | null;
    if (saved && MEMBERS.some((m) => m.id === saved)) return saved;
    return isAutoStart ? 'hakim' : null;
  });

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isUserPickerOpen, setIsUserPickerOpen] = useState(false);
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [prefillTransfer, setPrefillTransfer] = useState<DebtTransfer | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved !== null) return saved === 'dark';
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  });

  const [notificationSettings, setNotificationSettings] =
    useState<LocalNotificationSettings>(() =>
      loadFromStorage(
        STORAGE_KEYS.NOTIFICATION_SETTINGS,
        DEFAULT_NOTIFICATION_SETTINGS
      )
    );

  const anyRemindersEnabled =
    notificationSettings.weeklyBalanceReminderEnabled ||
    notificationSettings.lowStockNotificationEnabled;

  const [notificationLog, setNotificationLog] = useState<
    LocalNotificationRecord[]
  >(() => loadFromStorage(STORAGE_KEYS.NOTIFICATION_LOG, []));

  const [expenses, setExpenses] = useState<Expense[]>(() =>
    loadFromStorage(STORAGE_KEYS.EXPENSES, INITIAL_EXPENSES)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.INVENTORY, INITIAL_INVENTORY)
  );
  const [settlements, setSettlements] = useState<Settlement[]>(() =>
    loadFromStorage(STORAGE_KEYS.SETTLEMENTS, INITIAL_SETTLEMENTS)
  );
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.SHOPPING, INITIAL_SHOPPING_ITEMS)
  );
  const [activities, setActivities] = useState<ActivityLog[]>(() =>
    loadFromStorage(STORAGE_KEYS.ACTIVITIES, INITIAL_ACTIVITIES)
  );
  const [archivedMonths, setArchivedMonths] = useState<string[]>(() =>
    loadFromStorage(STORAGE_KEYS.ARCHIVED_MONTHS, [])
  );

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem(STORAGE_KEYS.THEME, 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem(STORAGE_KEYS.THEME, 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(STORAGE_KEYS.USER, currentUser);
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.INVENTORY, JSON.stringify(inventory));
  }, [inventory]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SETTLEMENTS, JSON.stringify(settlements));
  }, [settlements]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SHOPPING, JSON.stringify(shoppingList));
  }, [shoppingList]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));
  }, [activities]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ARCHIVED_MONTHS, JSON.stringify(archivedMonths));
  }, [archivedMonths]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.NOTIFICATION_SETTINGS,
      JSON.stringify(notificationSettings)
    );
  }, [notificationSettings]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.NOTIFICATION_LOG,
      JSON.stringify(notificationLog)
    );
  }, [notificationLog]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleApplyRemoteState = useCallback((remote: SyncedRoomState) => {
    setExpenses(remote.expenses);
    setInventory(remote.inventory);
    setSettlements(remote.settlements);
    setShoppingList(remote.shoppingList);
    setActivities(remote.activities);
    setArchivedMonths(remote.archivedMonths);
  }, []);

  const { broadcastMutation } = useRoomSync({
    state: {
      expenses,
      inventory,
      settlements,
      shoppingList,
      activities,
      archivedMonths,
    },
    onApplyRemoteState: handleApplyRemoteState,
  });

  const commitRoomUpdate = (
    partial: Partial<Omit<SyncedRoomState, 'updatedAt' | 'clientId'>>
  ) => {
    const nextState: Omit<SyncedRoomState, 'updatedAt' | 'clientId'> = {
      expenses: partial.expenses ?? expenses,
      inventory: partial.inventory ?? inventory,
      settlements: partial.settlements ?? settlements,
      shoppingList: partial.shoppingList ?? shoppingList,
      activities: partial.activities ?? activities,
      archivedMonths: partial.archivedMonths ?? archivedMonths,
    };

    if (partial.expenses !== undefined) setExpenses(partial.expenses);
    if (partial.inventory !== undefined) setInventory(partial.inventory);
    if (partial.settlements !== undefined) setSettlements(partial.settlements);
    if (partial.shoppingList !== undefined) setShoppingList(partial.shoppingList);
    if (partial.activities !== undefined) setActivities(partial.activities);
    if (partial.archivedMonths !== undefined) setArchivedMonths(partial.archivedMonths);

    broadcastMutation(nextState);
  };

  const makeActivity = (
    actorId: MemberId,
    description: string,
    type: ActivityLog['type'],
    jalaliDate = getTodayJalali()
  ): ActivityLog => ({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorId,
    description,
    jalaliDate,
    timestamp: Date.now(),
    type,
  });

  const activeUser: MemberId = currentUser || 'hakim';
  const balances = calculateMemberBalances(expenses, settlements);
  const simplifiedTransfers = simplifyDebts(balances);

  const dispatchLocalNotification = (
    kind: 'weekly_balance' | 'low_stock',
    customTitle?: string,
    customBody?: string
  ) => {
    let title = customTitle || '';
    let body = customBody || '';

    if (!title || !body) {
      if (kind === 'weekly_balance') {
        const payload = buildWeeklyBalanceNotificationPayload(
          activeUser,
          balances,
          simplifiedTransfers
        );
        title = payload.title;
        body = payload.body;
      } else {
        const payload = buildLowStockNotificationPayload(inventory);
        title = payload.title;
        body = payload.body;
      }
    }

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      try {
        new window.Notification(title, {
          body,
          dir: 'rtl',
          lang: 'fa',
        });
      } catch {
        // Fallback to in-app notification banner
      }
    }

    const record: LocalNotificationRecord = {
      id: `notif-${Date.now()}`,
      kind,
      title,
      body,
      timestampStr: `${formatJalaliDate(getTodayJalali())} · همین الان`,
    };
    setNotificationLog((prev) => [record, ...prev]);
    showToast(`🔔 ${title} — ${body}`);
  };

  const handleSaveExpense = (
    expData: Omit<Expense, 'id' | 'createdAt' | 'createdBy'>,
    existingId?: string
  ) => {
    if (existingId) {
      const nextExpenses = expenses.map((e) =>
        e.id === existingId ? { ...e, ...expData } : e
      );
      const act = makeActivity(
        activeUser,
        `${getMemberById(activeUser).fullName} هزینه «${expData.title}» (${formatToman(
          expData.amount
        )}) را ویرایش کرد.`,
        'expense',
        expData.jalaliDate
      );
      commitRoomUpdate({
        expenses: nextExpenses,
        activities: [act, ...activities],
      });
      showToast('تغییرات هزینه با موفقیت ذخیره شد.');
    } else {
      const newExp: Expense = {
        ...expData,
        id: `exp-${Date.now()}`,
        createdBy: activeUser,
        createdAt: Date.now(),
      };
      const payerText =
        expData.payers.length === 1
          ? getMemberById(expData.payers[0].memberId).fullName
          : expData.payers.map((p) => getMemberById(p.memberId).fullName).join(' و ');
      const splitNote =
        expData.participants.length === MEMBERS.length
          ? `بین همه ${toPersianDigits(MEMBERS.length)} نفر تقسیم شد`
          : `بین ${toPersianDigits(expData.participants.length)} نفر تقسیم شد`;
      const act = makeActivity(
        activeUser,
        `${payerText} ${formatToman(expData.amount)} برای «${expData.title}» پرداخت کرد و ${splitNote}.`,
        'expense',
        expData.jalaliDate
      );
      commitRoomUpdate({
        expenses: [newExp, ...expenses],
        activities: [act, ...activities],
      });
      showToast('هزینه جدید با موفقیت ثبت شد.');
    }
  };

  const handleDeleteExpense = (expenseId: string) => {
    const target = expenses.find((e) => e.id === expenseId);
    const nextExpenses = expenses.filter((e) => e.id !== expenseId);
    if (target) {
      const act = makeActivity(
        activeUser,
        `${getMemberById(activeUser).fullName} هزینه «${target.title}» (${formatToman(
          target.amount
        )}) را حذف کرد.`,
        'expense'
      );
      commitRoomUpdate({
        expenses: nextExpenses,
        activities: [act, ...activities],
      });
      showToast('هزینه حذف شد.');
    } else {
      commitRoomUpdate({ expenses: nextExpenses });
    }
  };

  const handleAdjustQuantity = (
    itemId: string,
    delta: number,
    expenseInfo?: { amount: number; payerId: MemberId; participantIds: MemberId[] }
  ) => {
    const target = inventory.find((i) => i.id === itemId);
    if (!target) return;
    const newQty = Math.max(0, target.quantity + delta);

    const nextInventory = inventory.map((i) =>
      i.id === itemId ? { ...i, quantity: newQty, updatedAt: Date.now() } : i
    );

    const actionSentence =
      delta < 0
        ? `${getMemberById(activeUser).fullName} ${toPersianDigits(
            Math.abs(delta)
          )} ${target.unit} «${target.name}» را مصرف کرد (موجودی: ${toPersianDigits(
            newQty
          )} ${target.unit}).`
        : `${getMemberById(activeUser).fullName} ${toPersianDigits(
            Math.abs(delta)
          )} ${target.unit} به موجودی «${target.name}» اضافه کرد (موجودی: ${toPersianDigits(
            newQty
          )} ${target.unit}).`;
    const nextActivities: ActivityLog[] = [
      makeActivity(activeUser, actionSentence, 'inventory'),
      ...activities,
    ];

    let nextExpenses = expenses;

    if (
      notificationSettings.lowStockNotificationEnabled &&
      delta < 0 &&
      newQty <= target.minThreshold &&
      target.quantity > target.minThreshold
    ) {
      dispatchLocalNotification(
        'low_stock',
        `هشدار کمبود موجودی: ${target.name}`,
        `موجودی «${target.name}» به ${toPersianDigits(newQty)} ${target.unit} رسید و به لیست خرید اضافه شد.`
      );
    }

    if (expenseInfo && expenseInfo.amount > 0 && target.ownership === 'مشترک') {
      const selectedParticipants =
        expenseInfo.participantIds.length > 0
          ? expenseInfo.participantIds
          : MEMBERS.map((m) => m.id);
      const participantResult = calculateParticipantShares(
        expenseInfo.amount,
        selectedParticipants,
        'equal'
      );
      const linkedExpense: Expense = {
        id: `exp-inv-${Date.now()}`,
        title: `شارژ انبار: ${target.name} (${toPersianDigits(Math.abs(delta))} ${target.unit})`,
        amount: expenseInfo.amount,
        payers: [{ memberId: expenseInfo.payerId, amount: expenseInfo.amount }],
        participants: participantResult.shares,
        splitMethod: 'equal',
        category:
          target.category === 'نظافت'
            ? 'نظافت'
            : target.category === 'وسایل'
            ? 'وسایل'
            : 'خوراکی',
        jalaliDate: getTodayJalali(),
        createdBy: activeUser,
        createdAt: Date.now(),
        linkedInventoryId: target.id,
      };
      nextExpenses = [linkedExpense, ...expenses];
      nextActivities.unshift(
        makeActivity(
          expenseInfo.payerId,
          `${getMemberById(expenseInfo.payerId).fullName} ${formatToman(
            expenseInfo.amount
          )} بابت خرید «${target.name}» پرداخت کرد.`,
          'expense'
        )
      );
      showToast(`موجودی «${target.name}» شارژ شد و هزینه آن ثبت گردید.`);
    }

    commitRoomUpdate({
      inventory: nextInventory,
      expenses: nextExpenses,
      activities: nextActivities,
    });
  };

  const handleAddInventoryItem = (
    itemData: Omit<InventoryItem, 'id' | 'updatedAt'>,
    expenseInfo?: { amount: number; payerId: MemberId; participantIds: MemberId[] }
  ) => {
    const newItem: InventoryItem = {
      ...itemData,
      id: `inv-${Date.now()}`,
      updatedAt: Date.now(),
    };
    const nextInventory = [newItem, ...inventory];
    const nextActivities: ActivityLog[] = [
      makeActivity(
        activeUser,
        `${getMemberById(activeUser).fullName} کالای «${newItem.name}» (${toPersianDigits(
          newItem.quantity
        )} ${newItem.unit}) را به انبار اضافه کرد.`,
        'inventory'
      ),
      ...activities,
    ];

    let nextExpenses = expenses;

    if (expenseInfo && expenseInfo.amount > 0 && newItem.ownership === 'مشترک') {
      const selectedParticipants =
        expenseInfo.participantIds.length > 0
          ? expenseInfo.participantIds
          : MEMBERS.map((m) => m.id);
      const participantResult = calculateParticipantShares(
        expenseInfo.amount,
        selectedParticipants,
        'equal'
      );
      const linkedExpense: Expense = {
        id: `exp-inv-${Date.now()}`,
        title: `خرید انبار: ${newItem.name}`,
        amount: expenseInfo.amount,
        payers: [{ memberId: expenseInfo.payerId, amount: expenseInfo.amount }],
        participants: participantResult.shares,
        splitMethod: 'equal',
        category:
          newItem.category === 'نظافت'
            ? 'نظافت'
            : newItem.category === 'وسایل'
            ? 'وسایل'
            : 'خوراکی',
        jalaliDate: getTodayJalali(),
        createdBy: activeUser,
        createdAt: Date.now(),
        linkedInventoryId: newItem.id,
      };
      nextExpenses = [linkedExpense, ...expenses];
      nextActivities.unshift(
        makeActivity(
          expenseInfo.payerId,
          `${getMemberById(expenseInfo.payerId).fullName} ${formatToman(
            expenseInfo.amount
          )} بابت خرید «${newItem.name}» پرداخت کرد.`,
          'expense'
        )
      );
      showToast('کالا به انبار اضافه شد و هزینه مشترک آن نیز ثبت گردید.');
    } else {
      showToast('کالای جدید به انبار اضافه شد.');
    }

    commitRoomUpdate({
      inventory: nextInventory,
      expenses: nextExpenses,
      activities: nextActivities,
    });
  };

  const handleUpdateInventoryItem = (
    itemId: string,
    updates: Omit<InventoryItem, 'id' | 'updatedAt'>
  ) => {
    const nextInventory = inventory.map((item) =>
      item.id === itemId ? { ...item, ...updates, updatedAt: Date.now() } : item
    );
    const act = makeActivity(
      activeUser,
      `${getMemberById(activeUser).fullName} مشخصات کالای «${updates.name}» را در انبار ویرایش کرد.`,
      'inventory'
    );
    commitRoomUpdate({
      inventory: nextInventory,
      activities: [act, ...activities],
    });
    showToast('مشخصات کالا با موفقیت به‌روزرسانی شد.');
  };

  const handleDeleteInventoryItem = (itemId: string) => {
    const target = inventory.find((i) => i.id === itemId);
    const nextInventory = inventory.filter((i) => i.id !== itemId);
    if (target) {
      const act = makeActivity(
        activeUser,
        `${getMemberById(activeUser).fullName} کالای «${target.name}» را از انبار حذف کرد.`,
        'inventory'
      );
      commitRoomUpdate({
        inventory: nextInventory,
        activities: [act, ...activities],
      });
      showToast('کالا از انبار حذف شد.');
    } else {
      commitRoomUpdate({ inventory: nextInventory });
    }
  };

  const handleAddShoppingItem = (name: string, quantityText: string) => {
    const item: ShoppingItem = {
      id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      quantityText,
      checked: false,
      isAutoLowStock: false,
      addedBy: activeUser,
    };
    commitRoomUpdate({ shoppingList: [item, ...shoppingList] });
    showToast('به لیست خرید اضافه شد.');
  };

  const handleUpdateShoppingItem = (id: string, name: string, quantityText: string) => {
    const nextList = shoppingList.map((s) =>
      s.id === id ? { ...s, name, quantityText } : s
    );
    commitRoomUpdate({ shoppingList: nextList });
    showToast('مورد لیست خرید به‌روزرسانی شد.');
  };

  const handleToggleShoppingItem = (id: string) => {
    const nextList = shoppingList.map((s) =>
      s.id === id ? { ...s, checked: !s.checked } : s
    );
    commitRoomUpdate({ shoppingList: nextList });
  };

  const handleDeleteShoppingItem = (id: string) => {
    commitRoomUpdate({
      shoppingList: shoppingList.filter((s) => s.id !== id),
    });
  };

  const handleClearCheckedShoppingItems = () => {
    const nextList = shoppingList.filter((s) => !s.checked);
    commitRoomUpdate({ shoppingList: nextList });
    showToast('موارد خریداری‌شده از لیست پاک شدند.');
  };

  const handleRecordSettlement = (
    payment: Omit<Settlement, 'id' | 'createdAt' | 'recordedBy'>
  ) => {
    const newSt: Settlement = {
      ...payment,
      id: `set-${Date.now()}`,
      recordedBy: activeUser,
      createdAt: Date.now(),
    };
    const act = makeActivity(
      activeUser,
      `${getMemberById(payment.fromMemberId).fullName} ${formatToman(
        payment.amount
      )} به ${getMemberById(payment.toMemberId).fullName} پرداخت کرد (تسویه).`,
      'settlement',
      payment.jalaliDate
    );
    commitRoomUpdate({
      settlements: [newSt, ...settlements],
      activities: [act, ...activities],
    });
    showToast('پرداخت تسویه‌حساب با موفقیت ثبت شد.');
  };

  const handleArchiveMonth = (monthKey: string) => {
    if (!archivedMonths.includes(monthKey)) {
      const act = makeActivity(
        activeUser,
        `${getMemberById(activeUser).fullName} پرونده مالی ماه ${toPersianDigits(
          monthKey
        )} را بست و بایگانی کرد.`,
        'archive'
      );
      commitRoomUpdate({
        archivedMonths: [...archivedMonths, monthKey],
        activities: [act, ...activities],
      });
      showToast('ماه انتخاب‌شده بسته و بایگانی شد.');
    }
  };

  const handleClearAllRoomData = () => {
    commitRoomUpdate({
      expenses: [],
      inventory: [],
      settlements: [],
      shoppingList: [],
      activities: [],
      archivedMonths: [],
    });
    setNotificationLog([]);
    setIsConfirmClearOpen(false);
    setIsSettingsOpen(false);
    showToast('تمام داده‌های اتاق با موفقیت پاک‌سازی شدند.');
  };

  // First-launch Member Picker
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
        <GlobalRipple />
        <GlobalWindowScrollIndicator />
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-teal-600 text-white font-bold text-2xl flex items-center justify-center mx-auto shadow-md shadow-teal-600/20">
              هـ
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              خوش آمدید به «هم‌اتاقی»
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              مدیریت هزینه‌ها، انبار، گزارشات و تسویه‌حساب اتاق ۵ نفره خوابگاه. لطفاً نام خود را انتخاب کنید:
            </p>
          </div>

          <div className="space-y-2.5">
            {MEMBERS.map((member) => (
              <button
                key={member.id}
                type="button"
                onClick={() => setCurrentUser(member.id)}
                className="w-full min-h-[56px] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-600 dark:hover:border-teal-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-teal-50/40 dark:hover:bg-teal-950/30 flex items-center justify-between transition-all"
              >
                <div className="flex items-center gap-3">
                  <MemberAvatar memberId={member.id} size="md" />
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {member.fullName}
                  </span>
                </div>
                <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
                  ورود به اتاق ←
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const activeTabIndex = Math.max(
    0,
    NAV_TABS.findIndex((t) => t.id === activeTab)
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <GlobalRipple />
      <GlobalWindowScrollIndicator />
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-teal-600 text-white font-bold text-sm md:text-base flex items-center justify-center shadow-xs">
            هـ
          </div>
          <span className="text-base font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            هم‌اتاقی خوابگاه
          </span>
        </div>

        {/* Desktop/Web Top Navigation — Enlarged modest icons (24-26px) & generous spacing (20-24px) */}
        <nav
          aria-label="نوار پیمایش اصلی"
          className="hidden md:flex items-center gap-4 lg:gap-5 xl:gap-6 text-slate-600 dark:text-slate-300"
        >
          {NAV_TABS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                className={`min-h-[44px] min-w-[44px] px-2.5 lg:px-3 py-1.5 rounded-xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white font-medium'
                }`}
              >
                <Icon
                  className="w-[24px] h-[24px] lg:w-[26px] lg:h-[26px] shrink-0"
                  strokeWidth={isActive ? 2.2 : 1.85}
                />
                <span className="hidden lg:inline text-sm">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          <PWAInstallButton variant="compact" />

          <button
            type="button"
            onClick={() => setIsUserPickerOpen(true)}
            aria-label="تغییر کاربر فعال"
            className="min-h-[40px] md:min-h-[44px] px-2.5 md:px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center gap-2 transition-colors"
          >
            <MemberAvatar memberId={activeUser} size="sm" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 hidden sm:inline whitespace-nowrap">
              {getMemberById(activeUser).fullName}
            </span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 sm:hidden whitespace-nowrap">
              {getMemberById(activeUser).shortName}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            aria-label="تنظیمات و تغییر کاربر"
            className="w-10 h-10 md:w-11 md:h-11 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 transition-colors"
          >
            <Settings className="w-[20px] h-[20px] md:w-[24px] md:h-[24px]" />
          </button>
        </div>
      </header>

      {toastMessage && (
        <div
          role="status"
          className="fixed top-16 md:top-20 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92%] px-4 py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xl flex items-center justify-between gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="بستن اعلان"
            className="text-slate-400 hover:text-white dark:hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 md:pt-6">
        {activeTab === 'home' && (
          <HomeTab
            currentUser={activeUser}
            expenses={expenses}
            inventory={inventory}
            settlements={settlements}
            activities={activities}
            currentMonth={getTodayJalali()}
            onOpenAddExpense={() => {
              setActiveTab('expenses');
              setIsAddExpenseOpen(true);
            }}
            onNavigateTab={setActiveTab}
            onQuickSettle={(from, to, amount) => {
              setPrefillTransfer({ from, to, amount });
              setActiveTab('settlement');
            }}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpensesTab
            currentUser={activeUser}
            expenses={expenses}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
            isAddModalOpen={isAddExpenseOpen}
            setIsAddModalOpen={setIsAddExpenseOpen}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryTab
            currentUser={activeUser}
            inventory={inventory}
            shoppingList={shoppingList}
            onAdjustQuantity={handleAdjustQuantity}
            onAddInventoryItem={handleAddInventoryItem}
            onUpdateInventoryItem={handleUpdateInventoryItem}
            onDeleteInventoryItem={handleDeleteInventoryItem}
            onAddShoppingItem={handleAddShoppingItem}
            onUpdateShoppingItem={handleUpdateShoppingItem}
            onToggleShoppingItem={handleToggleShoppingItem}
            onDeleteShoppingItem={handleDeleteShoppingItem}
            onClearCheckedShoppingItems={handleClearCheckedShoppingItems}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsTab expenses={expenses} settlements={settlements} />
        )}

        {activeTab === 'calendar' && (
          <CalendarTab
            activities={activities}
            expenses={expenses}
            settlements={settlements}
          />
        )}

        {activeTab === 'settlement' && (
          <SettlementTab
            currentUser={activeUser}
            expenses={expenses}
            settlements={settlements}
            inventory={inventory}
            archivedMonths={archivedMonths}
            notificationSettings={notificationSettings}
            onUpdateNotificationSettings={setNotificationSettings}
            notificationLog={notificationLog}
            onTriggerLocalNotification={(kind) => dispatchLocalNotification(kind)}
            onClearNotificationLog={() => setNotificationLog([])}
            onRecordSettlement={handleRecordSettlement}
            onArchiveMonth={handleArchiveMonth}
            onShowToast={showToast}
            prefillTransfer={prefillTransfer}
            onClearPrefill={() => setPrefillTransfer(null)}
          />
        )}
      </main>

      {/* Mobile-only Bottom Navigation Bar — Completely removed on Desktop/Web (md:hidden) */}
      <nav
        aria-label="نوار پیمایش پایین"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[66px] bg-white/95 dark:bg-slate-900/95 border-t border-slate-200/90 dark:border-slate-800 px-1.5"
      >
        <div className="relative max-w-lg mx-auto h-full">
          {/* Lightweight sliding pill highlight (transform-only) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 bottom-1.5 right-0 flex items-center justify-center transition-transform duration-250 ease-out will-change-transform"
            style={{
              width: `${100 / NAV_TABS.length}%`,
              transform: `translate3d(-${activeTabIndex * 100}%, 0, 0)`,
            }}
          >
            <div className="w-[86%] h-full rounded-2xl bg-teal-50 dark:bg-teal-950/70" />
          </div>

          <div className="relative z-10 h-full grid grid-cols-6 items-center">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={tab.label}
                  className={`h-[54px] rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors duration-200 ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span
                    key={isActive ? `${tab.id}-active` : tab.id}
                    className={isActive ? 'nav-icon-bounce inline-flex' : 'inline-flex'}
                  >
                    <Icon
                      className="w-[21px] h-[21px]"
                      strokeWidth={isActive ? 2.25 : 1.8}
                    />
                  </span>
                  <span
                    className={`text-[10px] leading-tight whitespace-nowrap transition-[opacity,transform] duration-200 ease-out ${
                      isActive
                        ? 'opacity-100 translate-y-0 font-bold'
                        : 'opacity-70 translate-y-0.5 font-medium'
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Quick User Switcher Modal («تغییر کاربر») */}
      {isUserPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تغییر کاربر"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <CustomScrollArea
              className="max-h-[85vh]"
              contentClassName="max-h-[85vh] p-6 space-y-4"
              indicatorId="user-picker-modal"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-teal-600" />
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    تغییر کاربر فعال
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUserPickerOpen(false)}
                  aria-label="بستن"
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {MEMBERS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setCurrentUser(m.id);
                      setIsUserPickerOpen(false);
                      showToast(`کاربر فعال به «${m.fullName}» تغییر یافت.`);
                    }}
                    className={`w-full min-h-[52px] px-4 py-2.5 rounded-2xl border flex items-center justify-between transition-colors ${
                      activeUser === m.id
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <MemberAvatar memberId={m.id} size="sm" />
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {m.fullName}
                      </span>
                    </div>
                    {activeUser === m.id && (
                      <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
                        کاربر فعلی
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </CustomScrollArea>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تنظیمات برنامه"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <CustomScrollArea
              className="max-h-[85vh]"
              contentClassName="max-h-[85vh] p-6 space-y-5"
              indicatorId="settings-modal"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  تنظیمات اتاق
                </h3>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  aria-label="بستن"
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      کاربر فعلی دستگاه
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {getMemberById(activeUser).fullName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      setIsUserPickerOpen(true);
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold"
                  >
                    تغییر کاربر
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setDarkMode(!darkMode)}
                  className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-right"
                >
                  <div className="flex items-center gap-3">
                    {darkMode ? (
                      <Moon className="w-5 h-5 text-teal-400" />
                    ) : (
                      <Sun className="w-5 h-5 text-amber-500" />
                    )}
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        حالت نمایش (روز / شب)
                      </div>
                      <div className="text-xs text-slate-500">
                        {darkMode ? 'حالت تیره (شب) فعال است' : 'حالت روشن (روز) فعال است'}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
                    تغییر
                  </span>
                </button>

                <label className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between cursor-pointer">
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-teal-600" />
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        یادآورهای هوشمند
                      </div>
                      <div className="text-xs text-slate-500">
                        اعلان اتمام موجودی انبار و یادآور هفتگی تسویه
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={anyRemindersEnabled}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setNotificationSettings((prev) => ({
                        ...prev,
                        weeklyBalanceReminderEnabled: next,
                        lowStockNotificationEnabled: next,
                      }));
                    }}
                    className="w-5 h-5 accent-teal-600 rounded"
                  />
                </label>

                <PWAInstallButton variant="full" />

                <button
                  type="button"
                  onClick={() => setIsConfirmClearOpen(true)}
                  className="w-full min-h-[48px] p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>پاک‌سازی کامل داده‌های اتاق</span>
                </button>
              </div>
            </CustomScrollArea>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isConfirmClearOpen}
        title="پاک‌سازی کامل داده‌های اتاق"
        message="آیا مطمئن هستید؟ تمام هزینه‌ها، موجودی انبار، لیست خرید، تسویه‌حساب‌ها و گزارش‌های تقویم حذف خواهند شد و این عمل قابل بازگشت نیست."
        confirmLabel="بله، پاک‌سازی شود"
        onConfirm={handleClearAllRoomData}
        onCancel={() => setIsConfirmClearOpen(false)}
      />
    </div>
  );
}
