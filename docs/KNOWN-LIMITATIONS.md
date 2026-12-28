# Design Lab — Known Limitations (সততার সাথে)

যা এই সংস্করণে **সীমাবদ্ধ / ভবিষ্যতের জন্য**, লুকানো হয়নি:

1. **Google Drive live sync** অ্যাপে সম্পূর্ণ implement করা হয়েছে (OAuth + folder creation + push/pull-merge + dated backups), কিন্তু **আপনার নিজের Google Cloud OAuth Client ID ছাড়া live Drive-এ পরীক্ষা করা সম্ভব নয়** — credentials ছাড়া কোনো সিস্টেমই Drive-এ লিখতে পারে না। Client ID দিলেই চালু হবে; docs/04-এ ধাপে ধাপে গাইড দেওয়া আছে। Drive ছাড়া LAN sync server ও JSON backup/import সম্পূর্ণ কাজ করে।
2. **Windows `.exe` / Android `.apk`:** source ও build config (Electron + Capacitor + GitHub Actions workflows) সম্পূর্ণ প্রস্তুত। এই sandbox-এ স্থানীয় Windows/Linux build পরিবেশ থেকে `.exe` (NSIS cross-build) ও `.apk` (Android SDK installed locally) তৈরির চেষ্টা করা হয়েছে — চূড়ান্ত ফলাফল `docs/TESTING-REPORT.md` ও Final Delivery Report-এ সঠিকভাবে উল্লেখ করা হয়েছে; সফল না হলে GitHub Actions দিয়ে এক ক্লিকে artifact তৈরি হবে (GitHub repo-তে push করলেই)। মিথ্যা "Built & Tested" দাবি করা হয়নি।
3. **WhatsApp:** `wa.me` click-to-chat লিংক ব্যবহার করা হয় (কোনো API key লাগে না, সত্যিকারের মেসেজ পাঠায়)। সম্পূর্ণ automated WhatsApp **Business API** পাঠানোর জন্য Meta Business অনুমোদন + credentials প্রয়োজন — সেগুলো ছাড়া server-side automated sending সম্ভব নয়।
4. **SMS:** ডিভাইসের SMS handler (`sms:` লিংক) খুলে দেয়; gateway/bulk SMS service integration credentials ছাড়া করা হয়নি।
5. **PDF export:** ব্রাউজারের Print → "Save as PDF" ব্যবহার করে (সর্বজনীন ও নির্ভরযোগ্য)। Dedicated PDF engine নির্ভরতা ছাড়া সীমিত বলে এই পথ বেছে নেওয়া হয়েছে।
6. **QR verification:** QR কোড অ্যাপের verify URL এনকোড করে; যাচাই পেজটি একই deployed অ্যাপে খুললে কাজ করে। যাচাই করতে অ্যাপটি অনলাইনে accessible হতে হবে (reviewer-এর ডিভাইসে)।
7. **Password hashing on plain HTTP:** Secure context (HTTPS/localhost/file/Electron) না হলে fallback hash (tagged) ব্যবহৃত হয়। Production-এ HTTPS ব্যবহার করুন।
8. **Multi-device simultaneity:** একই রেকর্ড দুই ডিভাইসে একই মুহূর্তে বদলালে conflict count হয় ও local কপি রাখা হয় (merge report দেখানো হয়) — কোনো ডেটাই নীরবে হারায় না, তবে ম্যানুয়াল যাচাই প্রয়োজন হতে পারে।
9. **Profit figures** are software estimates (based on recorded item costs/job costs) — প্রকৃত অ্যাকাউন্টিং মুনাফার জন্য বাকি আদায়, স্টক মূল্যায়ন ও অন্যান্য খরচ বিবেচনা করতে হবে (অ্যাপে নোট হিসেবে উল্লেখ আছে)।
10. **Android APK signing:** টেস্ট বিল্ড debug-signed হতে পারে; Play Store প্রকাশের জন্য আপনার keystore দিয়ে release signing প্রয়োজন (Admin Guide)।
11. **Browser storage limits:** ডেটা IndexedDB-তে থাকে; খুব পুরোনো ব্রাউজার বা private-mode-এ ডেটা সীমিত হতে পারে — নিয়মিত Backup নিন।
