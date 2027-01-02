## v1.0.3 (Final Build) — সোর্স যাচাই ও ফিক্স
- **WhatsApp popup ফিক্স:** ব্রাউজার নতুন ট্যাব ব্লক করলে আর "লিংক খুলুন" popup দেখানো হয় না; বর্তমান পেজেই সরাসরি WhatsApp-এ রিডাইরেক্ট হয়। Android-এ Browser plugin, Electron-এ system browser আগের মতোই।
- **Frame/প্রিভিউ:** অ্যাপ iframe-এ থাকলে top পেজে খোলার চেষ্টা হয়; সেটিও অনুমোদিত না হলে একটি ছোট বার্তা দেখায় যে অ্যাপটি আলাদা ট্যাবে খুলতে হবে।
- **যাচাই:** `tests/e2e/check_whatsapp_blocked.py` 8/8 — সাধারণ ব্রাউজার, ব্লক করা ব্রাউজার (redirect), iframe-এ popup অনুমোদিত, iframe-এ popup নিষিদ্ধ।
- **WhatsApp এক ক্লিকে বিল (ফিক্স):** বিল সেভের পর "WhatsApp-এ বিল পাঠান" ক্লিকে সরাসরি কাস্টমারের নম্বরে `wa.me/8801XXXXXXXXX` লিংক খোলে। ক্লিকের মুহূর্তেই tab খোলা হয় (popup-blocker বাধা দেয় না)।
- **+880 ফরম্যাট:** `01XXXXXXXXX`, `1XXXXXXXXX`, `+8801XXXXXXXXX`, `8801XXXXXXXXX`, `0088...` — সব একই `8801XXXXXXXXX`-এ রূপান্তর। অবৈধ নম্বরে (যেমন `017123`, `012...`) লিংক তৈরি হয় না, বার্তা দেখায়। আগের ভুল (`0088...`, শূন্য ছাড়া নম্বরে `881...`) ঠিক করা হয়েছে।
- **ছবি/ভিডিও লিংক:** Settings → প্রতিষ্ঠান প্রোফাইল-এ "ছবি/ভিডিও লিংক" (https://...) ও লিংকের নাম সেভ করলে প্রতিটি WhatsApp বিল বার্তায় সেটি যুক্ত হয়। শুধু https লিংক গ্রহণযোগ্য।
- **সীমাবদ্ধতা:** WhatsApp click-to-chat (wa.me) দিয়ে ফাইল (ছবি/PDF) সরাসরি সংযুক্ত করা যায় না; তাই ছবি/ভিডিও লিংক হিসেবে যায়।
- **যাচাই:** unit test 50/50; `tests/e2e/check_whatsapp.py` 12/12 (আসল browser, আসল ক্লিক); `tests/e2e/check_features.py` 26/26।
- **বিল/কোটেশন প্রিন্ট:** হেডারের সংখ্যার কলাম ডানে মেলানো (আগে হেডার বাঁয়ে ছিল); টোটাল/বাকি ব্লক সরল লেআউটে; কাস্টমারের স্বাক্ষর সরানো হয়েছে; কর্তৃপক্ষের স্বাক্ষর ডান দিকে; QR কোড কাস্টমার স্বাক্ষরের জায়গায় (বাম দিকে) বসানো হয়েছে। কোটেশনে QR নেই।
- **বাংলা font বান্ডল:** Noto Sans Bengali (OFL) অ্যাপের সাথে — অফলাইনে ও প্রিন্ট/PDF-এ বাংলা সবসময় ঠিক দেখাবে।
- **WhatsApp:** নতুন `DL.openExternal` — Android-এ `@capacitor/browser`, ব্রাউজারে পপ-আপ ব্লক হলে ক্লিকযোগ্য লিংকসহ বার্তা; Electron-এ system browser।
- **Google Drive:** Client ID সেট করে সরাসরি popup খোলা (ব্রাউজার popup-blocker এড়াতে)।
- **যাচাই:** `tests/e2e/check_features.py` — WhatsApp লিংক, প্রিন্ট ও স্বাক্ষর, ব্যাকআপ ডাউনলোড/রিস্টোর, Drive ত্রুটি বার্তা, সব পেজ: 26/26 পাস।
- **Android প্রজেক্ট সম্পূর্ণ:** `android/app/build.gradle` যোগ করা হয়েছে (ছিল না, ফলে APK build হতো না); `versionCode 4` / `versionName 1.0.3`।
- **Android ওয়েব অ্যাসেট সিঙ্ক:** পুরোনো কপির বদলে বর্তমান সোর্স থেকে `npm run android:sync` দিয়ে তৈরি।
- **Android template ক্লিনআপ:** ভুল package-এর নমুনা test ফাইল সরানো হয়েছে; `gradle.properties`-এর ডুপ্লিকেট JVM setting ঠিক করা হয়েছে।
- **Repo ক্লিনআপ:** `android/` এখন Git-এ আছে; মেশিন-নির্দিষ্ট `local.properties` ও একবারের patch স্ক্রিপ্ট (হার্ডকোড path) সরানো হয়েছে।
- **স্থিরতা:** ড্যাশবোর্ড চার্ট ও লোগো আপলোডে canvas না থাকলে crash না করে নিরাপদে এড়িয়ে যাওয়া হয়।
- **যাচাই:** 37/37 unit test pass; সব নেভিগেশন পেজ খোলা, Owner Setup → Invoice (advance payment সহ) → Payment → Invoice list ফ্লো পাস।

## v1.0.3 — 2026-12-28 (আপডেট)
- **ডবল একক মূল্য সরানো:** এডিটর থেকে আলাদা Unit ফিল্ড ও প্রিন্ট থেকে Unit কলাম বাদ — এখন শুধু একটাই একক মূল্য (দর)।
- **পাসওয়ার্ড দেখানো/লুকানো (👁):** লগইন, প্রথম সেটআপ ও সেটিংসের সব পাসওয়ার্ড ঘরে চোখের বাটন।
- **এক ক্লিকে WhatsApp-এ বিল:** বিল সেভের পরপরই "WhatsApp-এ বিল পাঠান" বাটন (সঠিক নম্বর ফরম্যাটিংসহ); ইনভয়েস তালিকাতেও WhatsApp বাটন।
- **পেমেন্টের পর WhatsApp রসিদ:** পেমেন্ট সেভের পর রসিদ প্রিন্টের পাশাপাশি WhatsApp-এ পাঠানোর অপশন (পরিমাণ + বাকি টাকাসহ)।
- **প্রিন্ট যাচাই ও উন্নতি:** ছাড়ের সারিতে % দেখানো, প্রিন্টে রঙ ঠিকভাবে ছাপা (color-adjust), হেডার পুনরাবৃত্তি।
- **বাগ ফিক্স:** (ক) wa.me নম্বর ফরম্যাট বাগ — 018.. নম্বর ভুল হচ্ছিল, এখন 88018.. সঠিক হয়। (খ) নাম টাইপ করে তৈরি কাস্টমারের বিলে Customer ID লিংক না হওয়ার বাগ — এখন সঠিকভাবে লিংক হয়; পুরনো ডেটা অটো-রিপেয়ার হয়।

## v1.0.2 — 2026-12-28 (আপডেট)
- **বিলের সঙ্গেই জমা (Advance):** ইনভয়েস ফর্মে জমার পরিমাণ/মাধ্যম/তারিখ/রেফারেন্স; জমা লিখলেই **বাকি (Due) অটোমেটিক** হিসাব হয়ে দেখায়। দ্রুত বোতাম: পুরোটা জমা / অর্ধেক জমা। সেভ করলে PAY পেমেন্ট তৈরি, স্ট্যাটাস Partial/Paid, রিসিট প্রিন্টের অফার।
- **সার্বিক ছাড় % মোড:** ফ্ল্যাট ৳ অথবা শতকরা (%) — দুটোই।
- **লাইন ছাড় %/৳:** প্রতিটি আইটেমে % বা সরাসরি টাকা ছাড়ের টগল।
- **প্রতিটি আইটেমের একক (Unit):** pc/sqft/set/hour/ream/kg/dozen ইত্যাদি, প্রিন্টে দেখায়।
- **ডেলিভারি ঠিকানা:** বিলে আলাদা ডেলিভারি ঠিকানা, প্রিন্টেড ইনভয়েসে ছাপা হয়।

# Design Lab — Release Notes

## v1.0.1 — 2026-12-28 (আপডেট)
- **Inline Customer:** বিল/কোটেশন ফর্মেই কাস্টমারের নাম, মোবাইল, ঠিকানা লেখা যায় — নতুন নাম হলে সেভের সময় কাস্টমার অটোমেটিক তৈরি হয় (আগে কাস্টমার ফেজে পেজে গিয়ে যোগ করতে হতো)।
- **আইটেম লাইন উন্নতি:** বিবরণ (Description) ও বিস্তারিত নোট ঘর, পরিমাণ, একক মূল্য ও **মোট মূল্য** ঘর — মোট মূল্য লিখলে একক মূল্য অটোমেটিক সেট হয়।
- **Critical fix:** ভিউ রেজিস্ট্রেশন ক্রমের ত্রুটি (সব পেজ খুলছিল না) ঠিক করা হয়েছে; jsdom E2E দিয়ে Setup→Customer→Invoice Flow যাচাই করা।
- মোবাইলে মেনু বোতামে "মেনু" লেখা যোগ করা হয়েছে।

## v1.0.0 — 2026-12-28
প্রথম সম্পূর্ণ রিলিজ।

### অন্তর্ভুক্ত মডিউল (A–P)
- **Auth & Users:** প্রথমবার Owner setup, Email/Password login, PBKDF2 হ্যাশ, Security-question recovery, Owner/Admin/Manager/Accountant/Staff roles, user CRUD/disable, Activity Log।
- **Dashboard:** বিক্রয়/আদায়/পাওনা/ব্যয়/লাভ কার্ড, ৭ দিন ও ৬ মাসের চার্ট, নোটিফিকেশন (overdue job, due, low stock, today's delivery)।
- **Billing:** professional invoice (বাংলা+English), auto number, item/flat discount, VAT, Paid/Partial/Due, print/PDF, cancel (controlled), QR verification code, duplicate prevention।
- **Quotation:** auto number, print/PDF, quotation→invoice conversion, status/history।
- **Customers:** CRUD, search, totals, ledger, history।
- **Products & Services:** category/unit/rate/cost/profit, enable/disable।
- **Payments & Due:** receive (partial/advance), methods, receipt print, void, due list, WhatsApp reminder, ledger。
- **Jobs:** specs (paper/colour/finishing), cost breakdown + profit, 6-stage pipeline, history, overdue alerts, stock deduction।
- **Deliveries:** schedule, pending/ready/upcoming, confirm delivery, history।
- **Accounts:** income/expense, cash book, daily closing, monthly summary, P&L।
- **Inventory:** stock in/out/adjust, paper/raw materials, low-stock alerts, suppliers, purchases, valuation, history।
- **Employees:** info, salary payment (cash book-এ যুক্ত), attendance P/A/L/H, payment history।
- **Communication:** WhatsApp (wa.me) / SMS templates — payment reminder, delivery ready, promo।
- **QR Verification:** প্রতিটি ইনভয়েসে unique QR + public verify page (valid/cancelled/not-found)।
- **Reports:** Sales/Payment/Expense/Due/Customer/Stock/Job/Employee/P&L — Today/Week/Month/Year/Custom, CSV (Excel) + Print/PDF।
- **Settings & Security:** business profile + logo, invoice settings, language/theme, users/permissions, activity log, JSON backup export/import (Merge/Replace), Google Drive sync/backup, demo data load/remove, guarded reset।

### প্ল্যাটফর্ম
- Web/PWA: সম্পূর্ণ, offline-first (Service Worker)।
- Windows: Electron shell + NSIS/Portable installer config + GitHub Actions workflow।
- Android: Capacitor shell + Gradle workflow (debug APK; release signing গাইডসহ)।

### Sync & Backup
- Local IndexedDB + outbox queue; Google Drive push/pull-merge/dated backups (software-owned folder structure); conflict detection (updatedAt+version); JSON backup/restore; optional LAN sync server।

### Testing
- 37টি automated unit test (billing calculation, due/payment, permissions, stock, numbering, PBKDF2 hashing, dates) — সব pass। বিস্তারিত docs/TESTING-REPORT.md।
