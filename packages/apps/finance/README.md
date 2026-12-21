# `@xanos/finance` — Finance App

Complete business finance management: cash/bank/MFS accounts, operating expenses, other income, internal account transfers, dashboard widgets, and Profit & Loss (P&L) reports integrated with Orders/POS sales revenue & COGS.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/finance` / `./config` | `./config.ts` | `AppConfig` (permissions, widgets, drawers) |
| `@xanos/finance/db` | `./db.ts` | `FinanceAccountModel`, `FinanceCategoryModel`, `FinanceTransactionModel`, and types |
| `@xanos/finance/permission` | `./permission.ts` | `financePermission` checker |

## Dependencies

- `@xanos/inventory` (reuses `DateRangeFilter`)
- `@xanos/orders` (reads active order revenue & COGS for Profit & Loss)

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/finance` | `pages/page.tsx` | Finance overview (KPIs, Income vs Expense chart, accounts & recent activity) |
| `/:org/:branch/finance/transactions` | `pages/transactions/page.tsx` | Expenses, income & transfers table with tabs, filters, CSV export & delete |
| `/:org/:branch/finance/accounts` | `pages/accounts/page.tsx` | Cash, Bank & MFS account cards & balances |
| `/:org/:branch/finance/categories` | `pages/categories/page.tsx` | Income & expense categories |
| `/:org/:branch/finance/reports` | `pages/reports/page.tsx` | Profit & Loss (P&L), By Category & By Account reports |

## Database Models & Schemas

- `FinanceAccountModel` (`schemas/FinanceAccountSchema.ts`)
- `FinanceCategoryModel` (`schemas/FinanceCategorySchema.ts`)
- `FinanceTransactionModel` (`schemas/FinanceTransactionSchema.ts`)

## Permissions

- `view` — View finance overview, accounts, and transactions
- `create` — Record expenses, income entries, and transfers
- `edit` — Manage income and expense categories
- `accounts` — Create and edit cash, bank, and MFS accounts
- `reports` — View Profit & Loss and cashflow reports
- `delete` — Delete entries, categories, or accounts

## Global Drawers (`Drawer.open(...)`)

All drawers are registered as **pure content** inside `xanos` core's `<DrawerHost />` (`drawers.tsx`):

| Action ID | Permission | Description |
| --- | --- | --- |
| `finance:transaction` | `create` | Record an expense, income entry, or account transfer |
| `finance:account` | `accounts` | Create or edit a Cash/Bank/MFS account |
| `finance:category` | `edit` | Create or edit an income/expense category |

## Dashboard Widgets (`widgets.tsx`)

- `expense_kpi` — Today's operating expenses (`1/4`)
- `cash_balance_kpi` — Combined active Cash & Bank balance (`1/4`)
