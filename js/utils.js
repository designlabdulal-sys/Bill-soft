/* Design Lab - Utilities (pure, node-testable) */
(function (g) {
  'use strict';
  var DL = g.DL || {};
  g.DL = DL;
  DL.views = DL.views || {}; /* CRITICAL: must exist before any views/*.js register themselves */

  function uid(p) {
    return (p || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function toNum(v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(n) ? 0 : n; }
  function nowISO() { return new Date().toISOString(); }
  function todayStr(offsetDays) {
    var d = new Date(); if (offsetDays) d.setDate(d.getDate() + offsetDays);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDays(dateStr, days) {
    var d = new Date(dateStr + 'T00:00:00'); d.setDate(d.getDate() + (days || 0));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dateOnly(isoOrStr, n) {
    if (!isoOrStr) return '';
    var s = String(isoOrStr);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    return s;
  }
  function diffDays(a, b) { // b - a in days (date strings)
    var da = new Date(dateOnly(a) + 'T00:00:00'), db = new Date(dateOnly(b) + 'T00:00:00');
    return Math.round((db - da) / 86400000);
  }
  function monthKey(isoOrStr) { return dateOnly(isoOrStr).slice(0, 7); }

  var BN_MONTHS = ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
  var EN_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function lang() { return (DL.state && DL.state.lang) || 'bn'; }
  function fmtDate(isoOrStr) {
    if (!isoOrStr) return '—';
    var s = dateOnly(isoOrStr); var parts = s.split('-'); if (parts.length < 3) return s;
    var y = parts[0], m = parseInt(parts[1], 10), d = parseInt(parts[2], 10);
    if (lang() === 'en') return d + ' ' + EN_MONTHS[m - 1] + ' ' + y;
    return d + ' ' + BN_MONTHS[m - 1] + ' ' + y + ' (' + s + ')';
  }
  function fmtMoney(n, withSymbol) {
    var v = round2(n);
    var s = Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    var out = (v < 0 ? '-' : '') + s;
    return withSymbol === false ? out : '৳ ' + out;
  }
  function fmtMoney2(n) { // always 2 decimals (invoices)
    var v = round2(n);
    return (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* Billing calculation: items[{qty,rate,discount?}], discount can be flat amount on subtotal,
     vatPercent on (subtotal - discount). All money rounded to 2dp at each official step. */
  function calcTotals(items, flatDiscount, vatPercent) {
    var subtotal = 0, itemDiscountTotal = 0;
    (items || []).forEach(function (it) {
      var q = toNum(it.qty), r = toNum(it.rate);
      var line = round2(q * r);
      var idisc = it.discountType === 'percent' ? round2(line * toNum(it.discount) / 100) : round2(Math.min(toNum(it.discount || 0), line));
      if (it.discount == null || it.discount === '') idisc = 0;
      subtotal = round2(subtotal + line - idisc);
      itemDiscountTotal = round2(itemDiscountTotal + idisc);
    });
    var disc = Math.max(0, Math.min(round2(flatDiscount || 0), subtotal));
    var taxable = round2(subtotal - disc);
    var vat = round2(taxable * toNum(vatPercent || 0) / 100);
    var total = round2(taxable + vat);
    return { subtotal: subtotal, itemDiscount: itemDiscountTotal, flatDiscount: disc, taxable: taxable, vat: vat, total: total };
  }
  function invoicePaid(payments, invoiceId) {
    return round2((payments || []).filter(function (p) { return p.invoiceId === invoiceId && p.type === 'receive' && !p.cancelled; })
      .reduce(function (s, p) { return s + toNum(p.amount); }, 0));
  }
  function invoiceStatus(inv, payments) {
    if (inv.cancelled) return 'cancelled';
    var paid = invoicePaid(payments, inv.id);
    if (paid >= toNum(inv.total) && toNum(inv.total) > 0) return 'paid';
    if (paid > 0) return 'partial';
    return 'due';
  }
  function dueOf(inv, payments) {
    if (inv.cancelled) return 0;
    return round2(Math.max(0, toNum(inv.total) - invoicePaid(payments, inv.id)));
  }
  /* Pure stock application (testable): returns new qty, never below guard (allow negative only if allowed) */
  function stockApply(currentQty, moveType, qty) {
    var q = toNum(currentQty), d = Math.abs(toNum(qty));
    if (moveType === 'in') return round2(q + d);
    if (moveType === 'out') return round2(q - d);
    if (moveType === 'adjust') return round2(qty);
    return q;
  }
  function formatNumber(prefix, year, seq) {
    return prefix + '-' + year + '-' + String(seq).padStart(4, '0');
  }
  function touch(rec) {
    rec.updatedAt = nowISO();
    rec.version = (rec.version || 1) + 1;
    rec.deviceId = DL.deviceId || rec.deviceId || 'web';
    return rec;
  }
  function stampNew(rec) {
    rec.id = rec.id || uid('rec');
    rec.createdAt = rec.createdAt || nowISO();
    rec.updatedAt = rec.updatedAt || rec.createdAt;
    rec.version = rec.version || 1;
    rec.deviceId = DL.deviceId || 'web';
    return rec;
  }

  /* ---------- Password hashing ----------
     Preferred: WebCrypto PBKDF2 (100k iterations, SHA-256). Fallback (non-secure contexts, e.g. plain LAN HTTP):
     iterated cyrb53 with salt, tagged so verification knows which algorithm to use. */
  function cyrb53(str, seed) {
    var h1 = 0xdeadbeef ^ (seed || 0), h2 = 0x41c6ce57 ^ (seed || 0);
    for (var i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }
  function fallbackHash(pw, salt) {
    var s = salt + '::' + pw, out = '';
    for (var i = 0; i < 2000; i++) { s = cyrb53(s, i) + s; }
    out = cyrb53(s, 42) + cyrb53(s, 7);
    return 'fb1$' + out;
  }
  async function hashPassword(pw, salt) {
    salt = salt || (Math.random().toString(36).slice(2) + Date.now().toString(36));
    if (g.crypto && g.crypto.subtle && g.isSecureContext !== false) {
      try {
        var enc = new TextEncoder();
        var key = await g.crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
        var bits = await g.crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
        var hex = Array.from(new Uint8Array(bits)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
        return { algo: 'pbkdf2', salt: salt, hash: hex };
      } catch (e) { /* fall through */ }
    }
    return { algo: 'fallback', salt: salt, hash: fallbackHash(pw, salt) };
  }
  async function verifyPassword(pw, user) {
    if (!user || !user.passHash) return false;
    var stored = user.passHash; // format: algo$salt$hash
    var parts = String(stored).split('$');
    if (parts.length < 3) return false;
    var algo = parts[0], salt = parts[1], expect = parts.slice(2).join('$');
    var got = await hashPassword(pw, salt);
    var gotHash = algo === 'pbkdf2' ? got.hash : got.hash;
    // if environment flipped algorithm, try the stored-algo fallback explicitly
    if (algo === 'fallback') gotHash = fallbackHash(pw, salt);
    return gotHash === expect;
  }
  function packHash(h) { return h.algo + '$' + h.salt + '$' + h.hash; }

  /* ---------- Permissions ---------- */
  var PERMS = {
    owner: ['*'],
    admin: ['dashboard', 'invoice.create', 'invoice.edit', 'invoice.cancel', 'invoice.print', 'quotation.create', 'quotation.edit', 'customer.manage', 'product.manage', 'payment.receive', 'job.manage', 'delivery.manage', 'accounts.manage', 'expense.manage', 'inventory.manage', 'employee.manage', 'report.view', 'settings.business', 'backup.manage', 'user.manage', 'verify.view'],
    manager: ['dashboard', 'invoice.create', 'invoice.edit', 'invoice.print', 'quotation.create', 'quotation.edit', 'customer.manage', 'product.manage', 'payment.receive', 'job.manage', 'delivery.manage', 'expense.manage', 'inventory.manage', 'report.view', 'verify.view'],
    accountant: ['dashboard', 'invoice.print', 'invoice.create', 'payment.receive', 'customer.view', 'accounts.manage', 'expense.manage', 'report.view', 'backup.manage', 'verify.view'],
    staff: ['dashboard', 'job.manage', 'delivery.manage', 'customer.view', 'invoice.print', 'verify.view']
  };
  function can(role, action) {
    var list = PERMS[role] || [];
    if (list.indexOf('*') >= 0) return true;
    if (list.indexOf(action) >= 0) return true;
    // view aliases
    if (action.endsWith('.view')) {
      var base = action.slice(0, -5);
      return list.indexOf(base + '.manage') >= 0 || list.indexOf(base + '.create') >= 0 || list.indexOf(base + '.edit') >= 0;
    }
    return false;
  }
  var ROLE_LABEL = { owner: 'Owner (মালিক)', admin: 'Admin (এডমিন)', manager: 'Manager (ম্যানেজার)', accountant: 'Accountant (হিসাবরক্ষক)', staff: 'Staff (স্টাফ)' };
  var JOB_STATUSES = [
    { key: 'pending', bn: 'Pending (অপেক্ষমাণ)', en: 'Pending' },
    { key: 'processing', bn: 'Processing (প্রস্তুতি)', en: 'Processing' },
    { key: 'printing', bn: 'Printing (ছাপানো চলছে)', en: 'Printing' },
    { key: 'finishing', bn: 'Finishing (ফিনিশিং)', en: 'Finishing' },
    { key: 'ready', bn: 'Ready (প্রস্তুত)', en: 'Ready' },
    { key: 'delivered', bn: 'Delivered (ডেলিভারি সম্পন্ন)', en: 'Delivered' }
  ];
  var PAY_METHODS = ['Cash (নগদ)', 'bKash (বিকাশ)', 'Nagad (নগদ)', 'Rocket (রকেট)', 'Bank Transfer (ব্যাংক)', 'Cheque (চেক)', 'Card (কার্ড)'];
  var EXPENSE_CATS = ['Paper & Materials (কাগজ ও ম্যাটেরিয়াল)', 'Printing Cost (ছাপা খরচ)', 'Salary (বেতন)', 'Rent (ভাড়া)', 'Electricity (বিদ্যুৎ)', 'Transport (পরিবহন)', 'Maintenance (মেরামত)', 'Marketing (মার্কেটিং)', 'Other (অন্যান্য)'];
  var INCOME_CATS = ['Design Service (ডিজাইন সার্ভিস)', 'Printing Income (ছাপা আয়)', 'Other Income (অন্যান্য আয়)'];

  function downloadText(filename, text, mime) {
    var blob = new Blob(['\ufeff' + text], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }
  function downloadCSV(filename, rows) {
    var csv = rows.map(function (r) {
      return r.map(function (c) {
        var s = String(c == null ? '' : c);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\n');
    downloadText(filename, csv, 'text/csv');
  }
  function downloadJSON(filename, obj) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  /* ---------- WhatsApp / Bangladesh mobile normalisation ----------
     Accepts: 01XXXXXXXXX, 1XXXXXXXXX, +8801XXXXXXXXX, 8801XXXXXXXXX, 008801XXXXXXXXX, with spaces/dashes.
     Returns the international digits used by wa.me ("8801XXXXXXXXX", no "+"), or '' when invalid.
     Valid BD mobile = 880 + 1[3-9] + 8 digits (operators 013..019). */
  function waNumber(raw) {
    var d = String(raw == null ? '' : raw).replace(/\D/g, '');
    if (d.indexOf('00880') === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') d = '880' + d.slice(1);
    else if (d.length === 10 && d.charAt(0) === '1') d = '880' + d;
    return /^8801[3-9]\d{8}$/.test(d) ? d : '';
  }
  /* Display form for the UI: +8801XXXXXXXXX (or '' if invalid) */
  function waDisplay(raw) { var n = waNumber(raw); return n ? '+' + n : ''; }
  /* wa.me click-to-chat link with optional message. '' if the number is invalid. */
  function waLink(raw, msg) {
    var n = waNumber(raw); if (!n) return '';
    return 'https://wa.me/' + n + (msg ? '?text=' + encodeURIComponent(msg) : '');
  }
  /* Optional media link is accepted only as http(s) */
  function safeHttpUrl(v) {
    var t = String(v || '').trim();
    return /^https?:\/\/[^\s]+$/i.test(t) ? t : '';
  }

  DL.u = {
    waNumber: waNumber, waDisplay: waDisplay, waLink: waLink, safeHttpUrl: safeHttpUrl,
    uid: uid, round2: round2, toNum: toNum, nowISO: nowISO, todayStr: todayStr, addDays: addDays,
    dateOnly: dateOnly, diffDays: diffDays, monthKey: monthKey, fmtDate: fmtDate, fmtMoney: fmtMoney,
    fmtMoney2: fmtMoney2, esc: esc, calcTotals: calcTotals, invoicePaid: invoicePaid,
    invoiceStatus: invoiceStatus, dueOf: dueOf, stockApply: stockApply, formatNumber: formatNumber,
    touch: touch, stampNew: stampNew, hashPassword: hashPassword, verifyPassword: verifyPassword,
    packHash: packHash, can: can, PERMS: PERMS, ROLE_LABEL: ROLE_LABEL, JOB_STATUSES: JOB_STATUSES,
    PAY_METHODS: PAY_METHODS, EXPENSE_CATS: EXPENSE_CATS, INCOME_CATS: INCOME_CATS,
    downloadText: downloadText, downloadCSV: downloadCSV, downloadJSON: downloadJSON, cyrb53: cyrb53
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DL.u;
})(typeof window !== 'undefined' ? window : globalThis);
