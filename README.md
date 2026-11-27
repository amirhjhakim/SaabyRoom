# Saaby Room (هم‌اتاقی)

A Persian (Farsi), RTL-first web application for managing shared expenses, inventory, reports, and settlements for a five-person dorm room.

## Features

- Persian interface, RTL layout, Persian digits, Toman formatting, and Jalali dates
- Shared and individual expenses with equal, custom, and percentage-based splits
- Inventory, low-stock tracking, and a shared shopping list
- Financial reports and member balance summaries
- Simplified debt settlement and payment history
- Local persistence with optional server-based real-time synchronization

## Requirements

- Node.js 22 or newer
- npm

## Getting started

```bash
npm install
npm run dev
```

The development server starts at `http://localhost:3000`.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run the TypeScript check |
| `npm test` | Run the unit tests |
| `npm run clean` | Remove generated build/runtime artifacts |

## Tests

```bash
npm test
```

## Server and data

The Express server provides room-state REST and Server-Sent Events endpoints. Runtime state is stored under `data/`, which is intentionally excluded from version control.

The app can run locally without external credentials. Keep real secrets in a local `.env` file and never commit them. Use `.env.example` as a template when environment variables are needed.

## Project structure

```text
saaby-room/
├── src/
│   ├── components/   # UI tabs and shared components
│   ├── utils/        # Domain logic, seed data, sync hook, and tests
│   ├── App.tsx       # Main application
│   ├── index.css     # Global styles
│   ├── main.tsx      # React entry point
│   └── types.ts      # Shared TypeScript types
├── index.html
├── server.ts         # Express server and API
├── vite.config.ts
├── tsconfig.json
├── package.json
└── README.md
```
