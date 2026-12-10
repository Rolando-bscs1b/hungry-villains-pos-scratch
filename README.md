# Hungry Villains POS Scratch

A fresh React Native / Expo 58 + TypeScript point-of-sale project, configured for the separate **Hungry Villains POS Dev** Supabase project in Singapore. The previous POS was not copied or modified.

## Open and run

**Quick preview:** double-click `Start-Hungry-Villains-Web.cmd`. This serves the included web build at http://127.0.0.1:8082 using Node.js. Keep the console open.

**Development:** open this folder in VS Code and run:

```powershell
npm.cmd ci
npm.cmd run web
```

Dependencies are pinned by `package-lock.json`. When editing source, use Expo's live development server. To refresh the included static browser build, run `npm.cmd run build:web`. `Start-Development.cmd` installs dependencies if necessary and starts Expo.

## First administrator (one-time owner setup)

No password or default admin account is shipped. Open:
https://supabase.com/dashboard/project/lrvuvsublqvfxazeoyjo/auth/users

1. Authentication → Users → Add user → Create new user.
2. Enter your own email and a strong unique password; confirm the email only if you control it.
3. Copy the new user's UUID.
4. In SQL Editor run the statement in `supabase/bootstrap_admin.sql`, replacing the placeholder with your real user UUID. Never insert a password in SQL.
5. Open the app and sign in. The role is enforced by the database, not just the interface.
6. Add your menu items and stock in Inventory. For beverages, enter the same product and category with distinct variants such as 16 oz and 22 oz. Set your actual prices; no mock prices have been seeded.

To add other staff, create their Auth accounts in Supabase first, then assign their existing UUID, display name and role in the Admin → Staff screen. Users without active staff profiles have no POS access. Disable open signups in Supabase Auth before production if accounts are only provisioned by the owner.

## Included features

- Admin and cashier sign-in, role-scoped data and navigation.
- Catalog filter/search, beverage size picker, cart quantities, discount presets (0–20%), no tax, PHP currency.
- Cash tender/change; GCash, Maya and card **recording only** (verify payment independently).
- Receipt confirmation, searchable paginated history and receipt line details.
- Product create/edit/deactivate, inventory counts with concurrency check and low/negative stock warning.
- Admin staff role management, server-generated date-range reports and audit/stock history.
- SQLite on Android/iOS, browser local storage on web: catalog cache and separate local receipt records per signed-in user, retry by identical UUID, manual and automatic synchronization.
- PostgreSQL transactional checkout, authoritative integer-centavo calculations, immutable price versions, receipt snapshots, inventory movements and idempotency.

## Offline design and safe operation

The app must first sign in online and download a catalog. Users can record orders when the connection drops during that signed-in session. Checkout writes a local receipt **before** sending it. If the server cannot acknowledge the sale, it remains in the device queue. Reconnect and select Sync (also attempted every 30 seconds). Never clear browser storage/app storage with pending receipts. After closing/reloading the app, online sign-in is required to recover and synchronize. The packaged web build precaches its own public static assets; it never caches API responses.

The database always uses the server price version referenced by a line. A changed price, inactive product, oversold stock or out-of-window device timestamp is flagged for manager review. Old retired price versions beyond 72 hours are recorded pending review rather than ranked as cleared revenue, to avoid losing an already received payment. Verify against the original payment and receipt before approval. Date-range reports use the server posting date in Asia/Manila and separate pending review from cleared totals. The original reported time is not trusted as an official accounting date.

## Code structure

| Path | Purpose |
|---|---|
| src/app | Expo Router pages: index (login), terminal, inventory, history, reports, staff, audit |
| src/components | Shared layout, controls, styling |
| src/store/PosContext.tsx | Authentication, cached catalog and durable checkout/sync lifecycle |
| src/services | Supabase connection and typed operations |
| src/types | Domain model |
| src/database/storage.ts | Browser storage |
| src/database/storage.native.ts | Native SQLite storage |
| src/utils/money.ts | Currency, date and total helpers |
| supabase/schema.sql | Applied initial database migration |
| supabase/reports.sql | Applied server-side reporting migration |
| supabase/bootstrap_admin.sql | One-time owner role provisioning |
| scripts | Local web serving, build asset caching |
| eas.json | Android preview/build profiles |

## Checks and deployment

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build:web
```

The bundled web build and TypeScript check can run using the starter project's installed dependencies. ESLint may require downloading its recommended Expo packages the first time. The project is not a signed Android APK. Once you have an Expo account and want to build an Android APK, run `npx.cmd eas-cli@latest build --platform android --profile preview`. Review EAS configuration and pricing separately before building. For local emulator testing, Android Studio's SDK and an emulator must be configured.

Database migrations were applied to the new dev project; do not rerun them on the same database. Create a new migration for future changes. The temporary read-only connection test remains in this development database because the original starter project uses it; it can be removed after switching to this project.

## Production readiness

This is a development foundation, not a certified or production-audited payment system. Test with real staff accounts and representative products, validate browser/mobile offline behavior (including forced app restart), test backup/restore, enable MFA/account security and appropriate Auth settings, enforce device security, and perform dependency/security review before using real sales. A native signed build, payment gateway integrations, fiscal receipt printing, refunds/voids and production deployment remain separate enhancements. Local cached receipts and inventory are not encrypted by this app: use trusted, managed POS devices with OS-level protection. The online server records immutable sale and stock events; browser data is only a recovery queue and can be erased by the browser or device owner. The server does not process payment credentials.

The project's .env and .env.example contain only a publishable key and project URL; never place a secret/service-role key or database password in Expo public variables.
