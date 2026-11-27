# HamOtaghi (هم‌اتاقی) — 5-Person Dorm Room Expense, Inventory & Reports Manager

A clean, RTL Persian (Farsi) mobile-first web application built for managing shared expenses, pantry/storage inventory, financial reports, and simplified debt settlement among 5 dorm roommates:

- **امیرحسین حکیم‌الهی** (`hakim`)
- **سیدیاسین مرزانی** (`marzani`)
- **امیرحسین محیطی** (`mohiti`)
- **مجتبی صداقت** (`sedaghat`)
- **جلال‌الدین واحدی** (`vahedi`)

## Key Features
1. **Persian (Farsi) & RTL Support**: Locally bundled `Vazirmatn` font, full Persian digit conversion (`۰۱۲۳۴۵۶۷۸۹`), Toman currency formatting (`۱٬۲۵۰٬۰۰۰ تومان`), and a Jalali (Shamsi) calendar date picker starting on Saturday.
2. **خانه (Home)**: Personal net balance card (creditor in green, debtor in red, or settled), direct settlement actions, monthly summary cards, low-stock count, and recent activity feed.
3. **هزینه‌ها (Expenses)**: Multi-payer or single-payer expenses, equal/custom/percentage split validation, Jalali monthly grouping, search & member/category filters, receipt image attachment, and recurring monthly expenses.
4. **انبار (Inventory & Shopping List)**: Shared vs. personal ownership, quick `+` / `−` quantity adjustment buttons, automatic low-stock badge («کم‌موجود»), «ثبت به‌عنوان هزینه» toggle linking shared restocks directly to expenses, and a smart shopping list with plain-text export for Telegram/WhatsApp.
5. **گزارشات (Reports)**: Interactive SVG pie/donut chart breaking down expenses by category (خوراکی، قبض، نظافت، وسایل، سایر) and a comparative member debt/credit bar chart showing each person's net balance and total paid vs. share.
6. **تسویه‌حساب (Settlement)**: Debt simplification algorithm minimizing the number of transfers, pairwise transaction history between any two roommates, settlement payment recording, month archiving, and text summary sharing.

## Running Locally

```bash
npm install
npm run dev
```

The app runs on `http://localhost:3000`. To run the unit tests for Persian digit formatting, expense splitting, and debt simplification:

```bash
npx --yes tsx --test src/utils/finance.test.ts
```

## Configuring Firebase (Optional Real-Time Sync)
By default, the app works offline immediately with persistent `localStorage` and pre-populated seed data for all 5 members. To enable Firebase Firestore real-time sync across devices:
1. Create a Firebase project in the Firebase Console and enable **Anonymous Authentication** and **Cloud Firestore**.
2. Add your Firebase Web configuration to `firebase-applet-config.json` in the project root.
