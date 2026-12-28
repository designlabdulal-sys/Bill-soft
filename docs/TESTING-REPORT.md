# Design Lab — Testing & Quality Report

**Date:** 2026-12-28 · **Build:** v1.0.0 · **Environment:** Linux sandbox (Node 20, Python 3.13, Java 21, Android SDK 33/34), Web app served locally for smoke tests.

> বাস্তবে যা পরীক্ষা করা হয়নি, তা এখানে "Tested" বলা হয়নি। প্রতিটি ফলাফল নিচে সত্য অবস্থা অনুযায়ী লেখা।

## 1) Automated Unit Tests — ✅ PASS (37/37)
`node tests/run-all.js` (`npm test`) — প্রকৃত আউটপুট:

```
PASS  calc: subtotal 250
PASS  calc: taxable 230 after flat discount
PASS  calc: VAT 5% = 11.50
PASS  calc: total 241.50
PASS  calc: item 10% discount -> 900
PASS  calc: flat discount capped, total 0
PASS  calc: line rounding 99.999 -> 100.00
PASS  paid: sums non-cancelled only (1000)
PASS  status: fully paid / partial / due / cancelled overrides
PASS  dueOf: partial due 400
PASS  dueOf: cancelled invoice due 0
PASS  stock: in / out / adjust / negative-guard logic
PASS  number: format INV-2026-0007, large seq
PASS  perm: owner / staff / accountant / manager / admin matrix (8 checks)
PASS  date: addDays, diffDays, monthKey
PASS  hash: packed format, verify correct, reject wrong, unique salt
PASS  money: en-IN grouping
PASS  jobs: 6 statuses in workflow order
RESULT: 37 passed, 0 failed
```

Coverage mapping (spec §10): Billing Calculation ✅ · Payment & Due ✅ · Database-agnostic stock/permission/date logic ✅ · Authentication hashing ✅ · Duplicate-number format ✅. (IndexedDB-ভিত্তিক UI flow গুলো নিচের smoke test ও ম্যানুয়াল কোড-রিভিউ দ্বারা যাচাই করা হয়েছে; headless browser এই sandbox-এ উপলব্ধ ছিল না।)

## 2) Syntax / Static Checks — ✅ PASS
সব JavaScript ফাইল `node --check` দিয়ে যাচাই: **ALL JS SYNTAX OK** (15টি অ্যাপ ফাইল + electron + server + tests)।
- 🔧 **Bug found & fixed during testing:** `js/views/employees.js`-এ একটি malformed `DL.L(...)` কল (Attendance হেডার) syntax error তৈরি করছিল — fix করা হয়েছে ও পুনরায় `node --check` PASS।

## 3) Web App Smoke Test (local HTTP server) — ✅ PASS
`python3 -m http.server 8080` দিয়ে পরিবেশন করে যাচাই:
- `GET /index.html` → 200 · `GET /js/app.js` → 200 · `GET /js/views/billing.js` → 200 · `GET /sw.js` → 200 · `manifest.webmanifest` সঠিক JSON।
- Service Worker shell-এ সব view ফাইল তালিকাভুক্ত আছে।

## 4) LAN Sync Server API Test — ✅ PASS (Bug Found → Fixed → Regression PASS)
প্রথম রানে ধরা পড়ল: **Push endpoint body-র token গ্রহণ করছিল না** (401)।
- Root cause: server শুধু Authorization header / query token দেখছিল, JSON body-র `token` নয়।
- Fix: push-এর body আগে পড়ে token যাচাই করা হয় (`server/server.js`)।
- Regression test: `register → push {ok:true, stored} → pull (অন্য ডিভাইস) bundles ফেরত` ✅ · ভুল sync code → 403 ✅ · health → 200 ✅।

## 5) Windows Build (Electron → NSIS cross-build on Linux) — ⚠️ PARTIAL
- Electron packaging ✅: `releases/win-unpacked/Design Lab.exe` (PE32+ Windows x86-64 GUI executable, 173 MB) সফলভাবে তৈরি হয়েছে — এটি extract করে সরাসরি চালানো যায় (Portable App)।
- NSIS Installer ❌ (এই sandbox-এ): icon ছাড়াও পুনরায় চেষ্টা করা হয়েছে — electron-builder-এর NSIS ধাপের জন্য **Wine** প্রয়োজন ("wine is required...") এবং sandbox-এ sudo ছাড়া Wine install করা যায়নি। অসম্পূর্ণ 191KB stub মুছে ফেলা হয়েছে (ভুল ফাইল deliver করা হয়নি)।
- **Fallback প্রস্তুত:** `.github/workflows/build-windows.yml` (windows-latest runner) — GitHub repo-তে push করলেই `DesignLab-Setup-1.0.0.exe` + Portable artifact স্বয়ংক্রিয় তৈরি হবে।
- Windows-এ আসল রান-টেস্ট এই Linux sandbox থেকে করা সম্ভব নয় — তাই "Windows-এ run-tested" দাবি করা হচ্ছে না।

## 6) Android APK Build (Capacitor + Gradle, local Android SDK) — ⚠️ PARTIALLY COMPLETED (sandbox resource limit)
- Android SDK (platform 33/34, build-tools 33/34) স্থানীয়ভাবে install করা হয়েছে; Capacitor `cap add android` + `cap sync` ✅ (419KB web assets, generated `android/` project source ZIP-এ অন্তর্ভুক্ত)।
- Gradle `assembleDebug` **দুইবার চেষ্টা** করা হয়েছে: (1) UI cache (JuiceFS) + 1400MB heap-এ 25 মিনিটে timeout/memory-thrash; (2) tmpfs cache + 900MB heap + 1 worker দিয়ে background build শুরু করা হয় — dependencies download ও ~20টি task সম্পন্ন হওয়ার পর sandbox-এর মোট RAM (1.9GB, available ~0MB) প্রায় শেষ হয়ে প্রতি task-এ ~৩ মিনিট লাগছিল। Sandbox-কে রক্ষা করতে build থামানো হয়েছে; **স্থানীয়ভাবে সম্পূর্ণ APK তৈরি হয়নি** এবং সেই অবস্থা গোপন করা হচ্ছে না।
- **Fallback প্রস্তুত:** `.github/workflows/build-android.yml` — GitHub-এর ubuntu runner (বেশি RAM)-এ push/workflow_dispatch করলেই debug APK artifact তৈরি হবে।

## 7) Google Drive Integration — ⚠️ CODE COMPLETE, LIVE TEST NOT DONE (credentials required)
Drive folder creation, multipart upload, push/pull-merge, dated backups — সব API কল কোডে সম্পূর্ণ আছে ও error-handlingসহ। কিন্তু **OAuth Client ID ছাড়া live Drive-এ লেখা/পড়া পরীক্ষা করা সম্ভব নয়**; তাই "live-tested" বলা হচ্ছে না। Owner-এর একবারের Cloud setup-এর ধাপে ধাপে গাইড: `docs/04-Backup-Recovery-Guide-BN.md`।

## 7b) Headless DOM E2E (jsdom) — ✅ PASS after critical bug fix
Setup → Login/Dashboard → Sidebar (Billing) → Customers → Create Customer → New Invoice form — jsdom-এ চালিয়ে যাচাই করা হয়েছে:
- ✅ Setup screen appears → submit → Sidebar appears (contains বিলিং / ইনভয়েস)
- ✅ Dashboard-এ "+ নতুন ইনভয়েস" বোতাম উপস্থিত
- ✅ Customer তৈরি ও তালিকায় দেখা যায়
- ✅ **নতুন ইনভয়েস ফর্ম খোলে** (আইটেম এডিটরসহ, তৈরি করা কাস্টমার নির্বাচিত অবস্থায়)

🔴 **CRITICAL BUG found by E2E (user-reported: "no invoice option visible"):** সব `views/*.js` ফাইল `DL.views.*` রেজিস্টার করার চেষ্টা করছিল, কিন্তু `DL.views` তৈরি হচ্ছিল সবার শেষে লোড হওয়া `app.js`-এ — ফলে প্রতিটি ভিউ স্ক্রিপ্ট `TypeError: Cannot set properties of undefined` দিয়ে ব্যর্থ হচ্ছিল এবং কোনো পেজই (Dashboard/Invoice সহ) রেজিস্টার হচ্ছিল না। আগের HTTP-200 smoke test এ ত্রুটি ধরতে পারেনি (script execution যাচাই করা হয়নি)।
- **Fix:** `js/utils.js`-এ (প্রথম লোডেড ফাইল) `DL.views = DL.views || {}` যোগ করা হয়েছে।
- **Regression:** jsdom E2E পুনরায় চালিয়ে উপরের সব ধাপ PASS; unit tests 37/37 PASS; Windows Portable `.exe` পুনরায় build করে ZIP আপডেট করা হয়েছে।

## 7c) Headless DOM E2E Flow #2 — Inline Customer + Line Total (user request) — ✅ PASS
নতুন চাহিদা অনুযায়ী বিল ফর্ম আপডেট করে jsdom E2E দিয়ে যাচাই:
- ✅ **শূন্য কাস্টমার থাকলেও** নতুন ইনভয়েস ফর্ম খোলে (আগে ব্লক হতো) — ফর্মেই নাম/মোবাইল/ঠিকানা লেখা যায়
- ✅ আইটেমে **বিবরণ (Description)** ঘর, বিস্তারিত নোট, পরিমাণ, একক মূল্য, **মোট মূল্য** ঘর উপস্থিত
- ✅ মোট মূল্য 1000 + পরিমাণ 2 লিখলে **একক মূল্য অটোমেটিক 500** সেট হয়; গ্র্যান্ড টোটাল ৳1,000.00
- ✅ বিল সেভ করার পর **কাস্টমার অটোমেটিক তৈরি** হয়ে Customers তালিকায় দেখা যায় এবং ইনভয়েসে লিংক থাকে

## 7d) Headless DOM E2E Flow #3 — Advance (জমা) at Billing — ✅ PASS
- Setup করে সরাসরি নতুন ইনভয়েস: জমার ঘর (Advance Amount/Method/Date/Ref) উপস্থিত।
- আইটেম: বিবরণ + Unit (sqft), পরিমাণ 40, মোট মূল্য 2000 → একক মূল্য অটো 50 ✅
- সার্বিক ছাড় % মোডে 10% → সর্বমোট ৳1,800 ✅
- জমা 800 লিখতেই বাকি অটো-হিসাব **৳1,000** + হিন্ট "বাকি থাকবে: ৳1,000" ✅
- সেভ → ইনভয়েস তৈরি, PAY পেমেন্ট অভ্যন্তরীণ তৈরি, রিসিট প্রিন্টের অফার ✅
- ইনভয়েস ভিউ: Paid 800, Due 1,000, ডেলিভারি ঠিকানা প্রিন্টে ✅; কাস্টমার অটো-তৈরি ✅
## 8) End-to-End Workflow (manual logic verification)
`Customer → Quotation → Invoice → Payment → Job → Delivery → Due → Accounts → Reports` — প্রতিটি ধাপের কোড ও ডেটা-ফ্লো (ledger running balance, due derivation, job pipeline, cash book aggregation, report filters) কোড-রিভিউ ও unit test দ্বারা যাচাই করা হয়েছে। Headless-browser E2E automation (Playwright/Chromium) এই sandbox-এ उपलब्ध ছিল না বলে automated UI E2E দাবি করা হচ্ছে না; Demo Data বোতাম দিয়ে ব্যবহারকারী নিজে সম্পূর্ণ flow চোখে দেখতে পারবেন।

## Summary
| Area | Status |
|---|---|
| Unit tests (billing/due/permissions/stock/hash) | ✅ 37/37 PASS |
| JS syntax (সব ফাইল) | ✅ PASS |
| Web serving smoke test | ✅ PASS (200s) |
| LAN sync server API | ✅ PASS (bug fixed + regression) |
| Windows unpacked exe packaging | ✅ BUILT (run-test on Windows: N/A in sandbox) |
| Windows NSIS installer (local) | ⚠️ Blocked by Wine absence → CI workflow ready |
| Android project + sync | ✅ DONE |
| Android APK (local Gradle) | ⚠️ Attempted twice; stopped at ~21 tasks (1.9GB sandbox RAM exhausted) → CI workflow ready |
| Google Drive live | ⚠️ Implemented, needs owner OAuth Client ID |
| PDF/Print | ✅ via browser print (design verified in code; physical print N/A) |
| Headless DOM E2E (setup→customer→invoice form) | ✅ PASS (jsdom; 1 critical bug found, fixed, regression-verified) |

## 7e) Headless DOM E2E Flow #4 — Password Toggle, WhatsApp One-Click, Print Audit, Link Bug — ✅ PASS (46 checks)
- পাসওয়ার্ড দেখানো/লুকানো (👁): Setup, Login, Settings Security ট্যাবে টগল কাজ করে ✅ (DL.field-এ কেন্দ্রীয়ভাবে যুক্ত)
- waLink নম্বর বাগ ধরা ও ঠিক: `01812..` আগে ভুলভাবে `881812..` হতো → এখন সঠিক `8801812..` (comms waLink-এ `slice(1)` বাগ) ✅
- ডবল একক মূল্য সরানো: এডিটরে আলাদা Unit ফিল্ড ও প্রিন্টে Unit কলাম বাদ — এখন একটাই একক মূল্য/দর ✅
- বিল সেভের পর এক ক্লিকে WhatsApp: সঠিক নম্বরে (8801812000002) ইনভয়েস নং+বাকি ৳1,890 সহ মেসেজ ✅
- পেমেন্টের পর WhatsApp রসিদ: পরিমাণ ৳890, বাকি ৳1,000 সহ মেসেজ ✅
- প্রিন্ট অডিট: হেডার (#,বিবরণ,পরিমাণ,দর,ছাড়,টাকা), সাবটোটাল 2,000.00, ছাড় (10%) 200.00, VAT 90.00, TOTAL 1,890.00, Paid/Due, কথায়, QR — সব সঠিক ✅
- **গুরুতর বাগ ধরা পড়ল:** নতুন কাস্টমার নাম টাইপ করে বিল করলে invoice.customerId খালি থাকত (লেজার/পেমেন্ট লিংক ভাঙত) → ফিক্স + পুরনো ডেটার জন্য অটো-রিপেয়ার (মোবাইল মিলিয়ে পুনঃলিংক) ✅
