# `@xanos/invoices` — Invoices App

Placeholder scaffold for standalone billing and invoice management.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/invoices` / `./config` | `./config.ts` | `AppConfig` (permissions) |
| `@xanos/invoices/db` | `./db.ts` | Database module entry |

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/invoices` | `pages/page.tsx` | Invoices main page |

## Permissions

- `view` — View invoices
- `create` — Create invoices

## Status

Currently a minimal starter app — schemas, drawers, widgets, and reports are not yet implemented.
