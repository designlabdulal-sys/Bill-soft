# Design Lab — ব্যাকআপ ও রিকভারি গাইড (বাংলা)

## মূল নীতি
- **Local Database (IndexedDB) হলো আসল ডেটা।** Google Drive কখনো মূল ডেটাবেস নয় — Drive শুধু ব্যাকআপ ও সিঙ্কের **স্টোরেজ মাধ্যম**।
- ফোল্ডার গঠন, ফাইল নাম, সিরিয়াল, সিঙ্ক নিয়ম — সব **সফটওয়্যার** নির্ধারণ করে:
  ```
  Design Lab/
    Backup/   backup-YYYYMMDD-HHmmss.json      (তারিখযুক্ত ব্যাকআপ)
    Sync/     sync-<DEVICEID>.json              (প্রতি ডিভাইসের সিঙ্ক বান্ডল)
    Exports/  (ভবিষ্যৎ এক্সপোর্টের জন্য সংরক্ষিত)
  ```
- Drive সংযোগ বিচ্ছিন্ন/ইন্টারনেট বন্ধ হলেও সব কাজ ও ডেটা Local-এ অক্ষত থাকে; ইন্টারনেট ফিরলে pending সিঙ্ক হয়।

## ১) ম্যানুয়াল ব্যাকআপ (JSON) — Settings → Backup
- **Download Backup:** সব ডেটা এক JSON ফাইলে (`DesignLab-Backup-YYYYMMDD-HHmm.json`)। নিরাপদ জায়গায় (পেনড্রাইভ/Drive) রাখুন।
- **Import Backup:**
  - **Merge (সুপারিশকৃত):** ব্যাকআপের রেকর্ড বর্তমান ডেটার সাথে মিলিয়ে নতুনতম আপডেট জিতবে; নতুন রেকর্ড যোগ হবে; ডুপ্লিকেট হবে না।
  - **Replace:** বর্তমান সব ডেটা মুছে ব্যাকআপ বসাবে (শুধু নিশ্চিত হলে; আগে ব্যাকআপ নিন)।
- নতুন ডিভাইসে: অ্যাপ Setup করে (Owner অ্যাকাউন্ট খুলে) Backup Import করুন → লগইন/ডেটা ফিরবে। Replace-এর পর আবার লগইন করতে হবে।

## ২) Google Drive সিঙ্ক ও অটো-ব্যাকআপ (একবারের সেটআপ)
1. [Google Cloud Console](https://console.cloud.google.com) → প্রজেক্ট তৈরি করুন।
2. **APIs & Services → Library → Google Drive API → Enable।**
3. **APIs & Services → OAuth consent screen:** External সিলেক্ট করে অ্যাপের নাম (Design Lab) দিন; নিজের ইমেইল টেস্ট ইউজার হিসেবে যোগ করুন।
4. **Credentials → Create Credentials → OAuth client ID → Web application:**
   - **Authorized JavaScript origins:** অ্যাপ যেখানে চলবে তার ঠিকানা (যেমন `https://designlab.example.com` বা পরীক্ষার জন্য `http://localhost:8080`)।
   - তৈরি Client ID কপি করুন (`xxxx.apps.googleusercontent.com`)।
5. অ্যাপে **Settings → Google Drive** → Client ID বসিয়ে **Save** → **Connect Drive** → Google অ্যাকাউন্ট দিয়ে অনুমতি দিন।
6. সফটওয়্যার `Design Lab` রুট ও সাবফোল্ডার তৈরি করে স্ট্যাটাস দেখাবে।

> কোনো Client ID/টোকেন সোর্স কোডে hardcoded নয়; টোকেন শুধু session-এ থাকে।

## ৩) সিঙ্ক কীভাবে কাজ করে
- প্রতিটি ডিভাইসের আলাদা Device ID (যেমন `Windows-A1B2C3`) থাকে।
- কোনো রেকর্ড তৈরি/বদলালে তা **Sync Queue (outbox)**-এ যায়। Online + Drive connected থাকলে debounce করে স্বয়ংক্রিয় Push হয় (`Sync/sync-<DEVICE>.json` আপডেট)।
- **Pull/Merge:** অন্য ডিভাইসের বান্ডল নামিয়ে প্রতি রেকর্ডে `updatedAt` + `version` মিলিয়ে merge — **নতুনতম জিতে**। একই version-এ ভিন্ন সম্পাদনা হলে **Conflict** হিসেবে গণনা হয় ও Local কপি নিরাপদ থাকে (নীরবে ডেটা হারানো হয় না)।
- **Duplicate প্রতিরোধ:** Invoice/Quotation/Job/Payment নম্বর কেন্দ্রীয় counter + uniqueness যাচাই দিয়ে তৈরি; merge-এ counter সর্বোচ্চ মান ধরে রাখে।
- **ব্যর্থতা:** Sync ব্যর্থ হলেও Local ডেটা অক্ষত; আইটেম queue-তে `failed` + retry count নিয়ে থেকে যায়, পরের চেষ্টায় আবার Push হয়।
- Settings → Google Drive-এ **Sync Status** (শেষ push/pull/backup, pending আইটেম) দেখা যায়; ম্যানুয়াল **Push Now / Pull-Merge / Backup Now** বোতামও আছে।

## ৪) Drive ব্যাকআপ থেকে Restore
Settings → Google Drive → **List Backups** → পছন্দের তারিখের ফাইল → **Restore (Merge)**।

## ৫) বিকল্প: অফিস LAN Sync Server
একই LAN-এ রাখা ঐচ্ছিক সার্ভার (`server/server.js`, কোনো dependency নেই): `node server/server.js` (পোর্ট 8090)। এটি শুধু ডিভাইস বান্ডল পরিবহন করে; আসল ডেটা প্রতিটি ডিভাইসেই থাকে। ইন্টারনেটে ব্যবহার করলে HTTPS reverse proxy আবশ্যক। বিস্তারিত `server/README.md`।

## নিয়মিত রুটিন (সুপারিশ)
- সপ্তাহে অন্তত একবার **Download Backup** করে আলাদা জায়গায় রাখুন।
- Drive connected রাখুন — তাহলে প্রতিদিনের কাজ স্বয়ংক্রিয় সিঙ্ক ও তারিখযুক্ত ব্যাকআপ পাবেন।
- বড় পরিবর্তনের (মাসের ক্লোজিং, প্রাইস বদল) আগে ম্যানুয়াল ব্যাকআপ নিন।
