# Design Lab — ইনস্টলেশন গাইড (বাংলা)

আপনাকে কোনো কোড কপি-পেস্ট, Terminal কমান্ড বা Build করতে হবে না। নিচের যেকোনো একটি উপায়ে ব্যবহার শুরু করুন।

## ১) Windows Desktop (সবচেয়ে সহজ)
1. `DesignLab-Setup-1.0.0.exe` ফাইলটি ডাউনলোড করুন।
2. ডাবল-ক্লিক করে Install Wizard অনুসরণ করুন (Next → Install → Finish)।
3. Desktop/Start Menu থেকে **Design Lab** খুলুন।
4. প্রথমবার **Owner Setup** স্ক্রিন আসবে: প্রতিষ্ঠানের নাম (Design Lab), আপনার নাম, ইমেইল, পাসওয়ার্ড ও নিরাপত্তা প্রশ্ন/উত্তর দিন → **Create account & sign in**।

> Portable সংস্করণ (`DesignLab-Portable-1.0.0.exe`) Install ছাড়াই চালানো যায় (পেনড্রাইভ থেকেও)।

## ২) Android App
1. `DesignLab-v1.0.0.apk` ডাউনলোড করুন (ফোনে সরাসরি বা USB দিয়ে)।
2. ফাইলটি খুলুন → প্রয়োজনে "Unknown sources" অনুমতি দিন → **Install**।
3. **Design Lab** আইকন থেকে অ্যাপ খুলে Owner Setup (একই ধাপ) সম্পন্ন করুন।

> প্রথম সংস্করণের APK একটি সাধারণ (debug) সাইন করা টেস্ট বিল্ড হতে পারে — ব্যবহারে কোনো সীমাবদ্ধতা নেই; Play Store প্রকাশের জন্য release keystore দিয়ে নতুন বিল্ড লাগবে (Admin Guide দেখুন)।

## ৩) Web / PWA (Browser)
- Live deployment লিংক থাকলে ব্রাউজারে খুলুন।
- নিজে host করতে চাইলে: পুরো প্রজেক্ট ফোল্ডারটি যেকোনো static host-এ (Netlify/Vercel/GitHub Pages/আপনার সার্ভার) আপলোড করলেই চলবে — কোনো build step নেই।
- **PWA Install:** Chrome/Edge-এ ঠিকানা খুলে ⋮ মেনু → "Install Design Lab" (বা অ্যাড্রেস বারে Install আইকন)। এরপর Desktop/Home screen থেকে অ্যাপের মতো খুলবে এবং offline-এও চলবে।

> ⚠️ পাসওয়ার্ড হ্যাশিং ও Service Worker পূর্ণ নিরাপত্তার জন্য **HTTPS** ঠিকানা ব্যবহার করুন (বেশিরভাগ host স্বয়ংক্রিয় HTTPS দেয়)।

## প্রথম সেটআপের পরে
1. **Settings → Business:** ঠিকানা, ফোন, ইমেইল, লোগো দিন (ইনভয়েসে ছাপা হবে)।
2. **Products & Services:** আপনার প্রিন্টিং পণ্য ও ডিজাইন সার্ভিসের দর যোগ করুন।
3. **Settings → Data → Load Demo Data** (ঐচ্ছিক): সিস্টেম শিখতে নমুনা ডেটা দেখুন; শেখা শেষে মুছে ফেলুন।
4. **Settings → Backup:** প্রথম ব্যাকআপ ডাউনলোড করে নিরাপদে রাখুন।
5. (ঐচ্ছিক) **Settings → Google Drive:** OAuth Client ID দিয়ে সংযুক্ত করে multi-device sync চালু করুন — বিস্তারিত docs/04।

## আনইনস্টল
- **Windows:** Settings → Apps → Design Lab → Uninstall (আপনার ব্যবসায়িক ডেটা অ্যাপের ডেটা ফোল্ডারে থাকে; আগে Backup ডাউনলোড নিন)।
- **Android:** আইকন চেপে ধরে Uninstall।
- **PWA:** ব্রাউজারের অ্যাপ সেটিংস থেকে সরান।

## সমস্যা হলে
- লগইন সমস্যা: "Forgot password?" থেকে নিরাপত্তা উত্তরে রিসেট করুন।
- ডেটা অন্য ডিভাইসে নেওয়া: পুরোনো ডিভাইস থেকে Backup ডাউনলোড → নতুন ডিভাইসে Import (docs/04)।
