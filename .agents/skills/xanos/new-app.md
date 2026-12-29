# Creating a New App (`packages/apps/<id>/`)

## 1. Directory Structure
```text
packages/apps/<id>/
  package.json
  config.ts
  db.ts
  permission.ts
  drawers.tsx
  widgets.tsx
  README.md
  schemas/
    <Entity>Schema.ts
  lib/
    <service>.ts
  partials/
    <View>.tsx
  pages/
    middleware.ts
    layout.tsx
    page.tsx
```

## 2. Workspace Registration
1. Create `packages/apps/<id>/package.json`:
   ```json
   {
     "name": "@xanos/<id>",
     "version": "1.0.0",
     "private": true,
     "type": "module",
     "exports": {
       ".": "./config.ts",
       "./config": "./config.ts",
       "./db": "./db.ts",
       "./permission": "./permission.ts",
       "./drawers": "./drawers.tsx",
       "./lib": "./lib/<id>.ts",
       "./utils": "./lib/<id>Utils.ts",
       "./ui": "./partials/<Panel>.tsx"
     },
     "dependencies": {},
     "peerDependencies": { "xanos": "*" }
   }
   ```
2. Add `"@xanos/<id>": "*"` to root `/package.json` under `dependencies`.
3. Create symlink if not installed yet:
   `ln -sfn ../../packages/apps/<id> node_modules/@xanos/<id>`
4. **Shell Sidebar Check (Critical):** If `pages/layout.tsx` uses `SectionSidebarLayout`, add `"<id>"` to `hasSidebarAppActive` in `packages/xanos/app/user/layout.tsx` — otherwise the page renders centered with narrow width instead of full-width!

## 3. Route Boilerplate
- `pages/middleware.ts`:
  ```ts
  import { myPermission } from "../permission";
  export default async function middleware() {
    return myPermission.guard("view");
  }
  ```
- `pages/layout.tsx`: Wrap `{children}` in `<SectionSidebarLayout navGroups={...} drawerTitle="..." defaultTitle="..." />`.
- Create `README.md` documenting exports, permissions, schemas, global drawers, routes, and widgets.
