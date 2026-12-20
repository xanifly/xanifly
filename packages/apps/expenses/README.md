# `@xanos/expenses` — Expenses App

Placeholder scaffold for tracking operating expenses (rent, utilities, salaries, marketing) to compute true net profit.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/expenses` / `./config` | `./config.ts` | `AppConfig` (permissions) |
| `@xanos/expenses/db` | `./db.ts` | Database module entry |

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/expenses` | `pages/page.tsx` | Expenses main page |

## Permissions

- `view` — View expenses
- `create` — Create expenses

## Status

Currently a minimal starter app — schemas, drawers, widgets, and reports are not yet implemented.
