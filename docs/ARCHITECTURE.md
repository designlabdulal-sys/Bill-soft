# Design Lab — Architecture (v1.0.0)

## Technology decision (why this stack)

Requirement platform গুলো একসাথে: Windows `.exe`, Android `.apk`, Web/PWA, Offline-first,
Google Drive sync, Multi-device, Printing — সবকিছু ভালোভাবে সামলাতে পারে এমন **একটি shared web codebase**
ব্যবহার করা হয়েছে (no duplicated business logic per platform):

| Layer | Choice | Reason |
|---|---|---|
| App core | Vanilla JS (ES modules via script tags), HTML/CSS | Zero-build, instant offline start, tiny footprint, works identically in browser/Electron/Capacitor WebView |
| Local database | IndexedDB (browser-native) | Offline-first, structured records, works on Windows/Android/Web without server |
| Windows app | Electron (`electron/main.js`) + electron-builder (NSIS + Portable) | Real installable `.exe` from the same web code |
| Android app | Capacitor (`capacitor.config.json`) + Gradle | Real `.apk` from the same web code; native shell only |
| Web/PWA | Static files + Service Worker + Web App Manifest | Installable PWA, offline shell caching |
| Cloud sync | Google Drive API (OAuth 2.0, `drive.file` scope) | User's own Drive storage; software owns folder/file/sync rules |
| Optional LAN sync | `server/server.js` (Node built-ins only) | Office-LAN multi-device bundle transport, zero dependencies |
| QR codes | Bundled qrcodejs (MIT) in `js/vendor/` | Works fully offline; encodes public verify URL |
| Passwords | PBKDF2-HMAC-SHA256, 100k iterations (WebCrypto), per-user salt; tagged fallback for non-secure contexts | No plain passwords ever stored |
| i18n | Built-in বাংলা/English toggle (default বাংলা) | BD printing businesses operate bilingually; system fonts render Bengali |
| Currency | ৳ BDT fixed (per requirement) | — |

Build ছাড়াই চলা (vanilla) সুবিধabl: কোনো framework lock-in নেই, প্রতিটি প্ল্যাটফর্মে একই কোড, installer তৈরির সময় শুধু Electron/Capacitor shell লাগে।

## Data model (IndexedDB stores)

`users, customers, products, quotations, invoices, payments, jobs, transactions, inventory,
stockMoves, suppliers, purchases, employees, logs, syncQueue, meta`

- Every record: `id, createdAt, updatedAt, version, deviceId` (conflict detection) + `demo` flag for sample data.
- `meta`: settings (business/invoice/drive), document counters (**duplicate prevention** via central counters + uniqueness re-check), drive folder IDs, last-sync timestamps.
- Document numbers: `INV-YYYY-NNNN`, `QT-…`, `JOB-…`, `PAY-…` allocated transactionally at save time.
- Invoice totals always recomputed with `calcTotals()` (subtotal − item/flat discounts → VAT → total). Payment status derived from payments (never hand-edited).

## Sync design (software-owned rules)

Google Drive structure created by the software:
```
Design Lab/
  Backup/  backup-YYYYMMDD-HHmmss.json
  Sync/    sync-<DEVICEID>.json
  Exports/
```
- **Push**: upload this device's bundle to `Sync/sync-<DEVICE>.json`; clear pending queue on success only.
- **Pull/Merge**: download other devices' bundles; per-record merge — newer `updatedAt` wins, tie → higher `version`, divergent same-version edits counted as **conflicts** and local copy kept (never silent data loss).
- **Offline**: all work continues locally; changes enter `syncQueue` (outbox) and push automatically (debounced) when online + connected; failures keep queue + retry counter.
- **Backup**: dated JSON in `Backup/` + in-app JSON export/import (Merge or Replace).
- Drive is **storage/transport only** — business rules, naming and structure live in `js/db.js` + `js/drive.js`. Disconnecting Drive never touches local data.

## Security
- PBKDF2 hashed passwords (+salt), login-required app, role-based permissions enforced in UI actions,
  security-question recovery, activity/audit log, input escaping (XSS hygiene), OAuth token kept in
  sessionStorage + memory only (never in source), no hardcoded credentials, cancel/void operations are
  soft (record kept, flagged, logged) rather than destructive deletes.

## Module map (spec §4)
A Auth/Users `app.js` · B Dashboard `views/dashboard.js` · C Invoice + N QR `views/billing.js` ·
D Quotation `views/billing.js` · E Customers+Ledger `views/customers.js` ·
F Products/Services `views/products.js` · G Payments/Due `views/payments.js` ·
H Jobs `views/jobs.js` · I Deliveries `views/deliveries.js` · J Accounts/CashBook `views/accounts.js` ·
K Inventory/Suppliers/Purchases `views/inventory.js` · L Employees `views/employees.js` ·
M Communication (WhatsApp wa.me / SMS) `views/comms.js` · O Reports `views/reports.js` ·
P Settings/Security/Backup/Drive `views/settings.js` + `js/drive.js`

## Future SaaS readiness
Record shape (`id/updatedAt/version/deviceId`) and bundle format are multi-tenant friendly: the LAN
sync server shows the same bundle transport over HTTP; replacing Drive transport with a central API
does not require changing business modules. Nothing in the UI/data layer is tied to a single tenant.
