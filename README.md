# Design Lab — Printing Press & Design Business Management Software

**Design Lab** একটি সম্পূর্ণ Business Management Software: Billing, Quotation, Printing Job, Payment/Due,
Delivery, Accounts, Inventory, Employees, Reports, QR Verification, Google Drive Sync — বাংলা ও English, ৳ BDT।

- **Platforms:** Windows Desktop (`.exe`, Electron) • Android (`.apk`, Capacitor) • Web/PWA (browser, installable)
- **Offline-first:** ইন্টারনেট ছাড়াই সম্পূর্ণ কাজ; Google Drive দিয়ে multi-device sync ও automatic backup
- **Shared codebase:** একটি web codebase থেকে সব প্ল্যাটফর্ম — business logic একবার, সবখানে একই

## দ্রুত শুরু (Web/PWA)
1. কোনো static web server দিয়ে `index.html` পরিবেশন করুন, অথবা `releases/` থেকে Windows/Android বিল্ড নিন।
2. প্রথমবার খুললে **Owner Account Setup** আসবে — প্রতিষ্ঠানের নাম, আপনার নাম, ইমেইল, পাসওয়ার্ড ও নিরাপত্তা প্রশ্ন দিন।
3. চাইলে Settings → Data থেকে **Demo Data** লোড করে দেখতে পারেন (ভুয়া ডেটা, এক ক্লিকে মোছা যায়)।

## ডকুমেন্টেশন
- [ইনস্টলেশন গাইড (বাংলা)](docs/01-Installation-Guide-BN.md)
- [ব্যবহারকারী ম্যানুয়াল (বাংলা)](docs/02-User-Manual-BN.md)
- [অ্যাডমিন গাইড (বাংলা)](docs/03-Admin-Guide-BN.md)
- [ব্যাকআপ ও রিকভারি গাইড (বাংলা)](docs/04-Backup-Recovery-Guide-BN.md)
- [Architecture](docs/ARCHITECTURE.md) • [Testing Report](docs/TESTING-REPORT.md) • [Release Notes](docs/RELEASE-NOTES.md) • [Known Limitations](docs/KNOWN-LIMITATIONS.md)

## মডিউলসমূহ (A–P)
Auth/Users • Dashboard • Billing/Invoice (QR) • Quotation • Customers/Ledger • Products & Services •
Payments & Due • Printing Jobs • Deliveries • Income/Expense/Cash Book • Inventory/Suppliers/Purchases •
Employees/Attendance/Salary • Communication (WhatsApp/SMS reminders) • QR Verification • Reports (PDF/CSV) • Settings & Security (Backup, Google Drive, Activity Log)

## ডেভেলপার নোট (ঐচ্ছিক — ব্যবহারকারীর প্রয়োজন নেই)
```bash
npm test                    # unit tests (billing, due, stock, permissions, hashing)
node server/server.js       # ঐচ্ছিক LAN sync server (পোর্ট 8090)
npm run dist:win            # Windows .exe build (Electron) -> releases/
npx cap add android         # Android project তৈরি করে sync করুন
```
GitHub Actions workflow (`.github/workflows/`) দিয়ে Windows ও Android build স্বয়ংক্রিয়ভাবে artifact তৈরি হয়।

---
© Design Lab — সকল অধিকার সংরক্ষিত। Bangladeshi Taka (৳ BDT)।
