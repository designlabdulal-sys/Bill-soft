# Design Lab — Optional LAN Sync Server

এটি ঐচ্ছিক। মূল অ্যাপটি Offline-first — সার্ভার ছাড়াই সম্পূর্ণ কাজ করে।
একই অফিস LAN-এ Windows/Android/Web ডিভাইসের মধ্যে ডেটা আদান-প্রদানের জন্য এই হালকা সার্ভার ব্যবহার করা যায়।
ক্লাউড সিঙ্কের মূল পথ হলো Google Drive (অ্যাপের Settings → Google Drive)।

## চালানো
```bash
node server/server.js        # ডিফল্ট পোর্ট 8090, PORT এনভায়রনমেন্ট দিয়ে বদলানো যায়
```

## API
| Method | Endpoint | বর্ণনা |
|---|---|---|
| GET | `/health` | সার্ভার জীবিত কি না |
| POST | `/api/register` `{syncCode}` | ব্যবসার সিঙ্ক কোড দিয়ে টোকেন নিন (কমপক্ষে ৬ অক্ষর) |
| POST | `/api/push` `{token, deviceId, generatedAt, bundle}` | ডিভাইসের সিঙ্ক বান্ডল পাঠান |
| GET | `/api/pull?token=...&since=ISO&deviceId=...` | অন্য ডিভাইসের নতুন বান্ডলসমূহ |

- ডেটা সংরক্ষিত হয় `server/server-data/sync-bundles.json`-এ।
- ইন্টারনেটে ব্যবহার করলে অবশ্যই HTTPS reverse proxy (যেমন Caddy/Nginx) পেছনে রাখুন।
- এটি Business Database নয় — প্রতিটি ডিভাইসের আসল ডেটা তার নিজের Local Database-এ থাকে; সার্ভার শুধু বান্ডল পরিবহন করে।
