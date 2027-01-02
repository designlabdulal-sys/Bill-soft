/* Design Lab - Settings & Security, Users, Backup, Google Drive, Activity Log */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  DL._setTab = DL._setTab || 'business';

  /* ---------------- Users ---------------- */
  DL.userForm = function (u) {
    if (!DL.require('user.manage')) return;
    u = u || {};
    var roleOpts = Object.keys(U.ROLE_LABEL).map(function (r) { return { v: r, t: U.ROLE_LABEL[r] }; });
    DL.openModal({
      title: u.id ? DL.L('ব্যবহারকারী সম্পাদনা', 'Edit User') : DL.L('নতুন ব্যবহারকারী', 'New User'),
      body: '<form id="userForm"><div class="form-grid">' +
        DL.field(DL.L('নাম', 'Name'), 'name', { value: u.name || '', required: true }) +
        DL.field(DL.L('ইমেইল (লগইন)', 'Email (login)'), 'email', { type: 'email', value: u.email || '', required: true }) +
        DL.selectField(DL.L('ভূমিকা (Role)', 'Role'), 'role', roleOpts, u.role || 'staff', { required: true }) +
        DL.field(u.id ? DL.L('নতুন পাসওয়ার্ড (খালি রাখলে অপরিবর্তিত)', 'New password (blank = unchanged)') : DL.L('পাসওয়ার্ড', 'Password'), 'password', { type: 'password' }) +
        DL.field(DL.L('নিরাপত্তা প্রশ্ন', 'Security question'), 'secQ', { value: u.secQ || '' }) +
        DL.field(DL.L('নিরাপত্তা উত্তর', 'Security answer'), 'secA', { type: 'password' }) +
        '<div class="field full"><label><input type="checkbox" name="active" id="f_active" style="width:auto;margin-right:8px" ' + (u.active === false ? '' : 'checked') + '>' + DL.L('সক্রিয়', 'Active') + '</label></div>' +
        '</div><input type="hidden" name="id" value="' + DL.esc(u.id || '') + '"></form>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('সংরক্ষণ করুন', 'Save'), cls: 'primary', action: 'DL._saveUser()' }
      ]
    });
  };
  DL._saveUser = async function () {
    var v = DL.formVals(document.getElementById('userForm'));
    var users = await DL.db.all('users');
    var emailLc = v.email.toLowerCase();
    if (users.some(function (x) { return x.email === emailLc && x.id !== v.id; })) return DL.toast(DL.L('এই ইমেইল ইতিমধ্যে ব্যবহৃত।', 'This email is already used.'), 'err');
    var isNew = !v.id;
    var rec = isNew ? {} : await DL.db.get('users', v.id);
    if (isNew && (!v.password || v.password.length < 6)) return DL.toast(DL.L('কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।', 'Password must be at least 6 characters.'), 'err');
    rec.name = v.name; rec.email = emailLc; rec.role = v.role;
    var chk = document.getElementById('f_active'); rec.active = chk ? chk.checked : true;
    if (v.password) {
      if (v.password.length < 6) return DL.toast(DL.L('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.'), 'err');
      rec.passHash = U.packHash(await U.hashPassword(v.password));
    }
    if (v.secQ) rec.secQ = v.secQ;
    if (v.secA) rec.secAHash = U.packHash(await U.hashPassword(v.secA.toLowerCase().trim()));
    if (!isNew && rec.id === DL.state.user.id && rec.role !== 'owner' && DL.state.user.role === 'owner') {
      // prevent self-lockout from owner role
      if (v.role !== 'owner') return DL.toast(DL.L('নিজের Owner ভূমিকা নিজে সরাতে পারবেন না।', 'You cannot remove your own Owner role.'), 'err');
    }
    await DL.saveRecord('users', rec, isNew);
    await DL.refreshUsers();
    await DL.log(isNew ? 'user.create' : 'user.edit', rec.email + ' (' + rec.role + ')');
    DL.closeModal();
    DL.toast(DL.L('ব্যবহারকারী সংরক্ষিত।', 'User saved.'));
    DL.refresh();
  };
  DL.toggleUser = async function (id) {
    if (!DL.require('user.manage')) return;
    var u = await DL.db.get('users', id);
    if (u.id === DL.state.user.id) return DL.toast(DL.L('নিজের অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না।', 'You cannot disable your own account.'), 'err');
    u.active = !u.active;
    await DL.saveRecord('users', u, false);
    DL.refresh();
  };
  DL.deleteUser = function (id) {
    if (!DL.require('user.manage')) return;
    if (id === DL.state.user.id) return DL.toast(DL.L('নিজেকে মুছে ফেলা যাবে না।', 'You cannot delete yourself.'), 'err');
    DL.confirmBox(DL.L('ব্যবহারকারী মুছবেন?', 'Delete user?'), DL.L('ব্যবহারকারী মুছে ফেলা হবে। তার তৈরি রেকর্ড থেকে যাবে।', 'The user will be deleted. Records they created remain.'), async function () {
      await DL.deleteRecord('users', id);
      await DL.log('user.delete', id);
      DL.refresh();
    });
  };

  /* ---------------- Sample (demo) data — clearly tagged for testing, removable ---------------- */
  DL.loadSampleData = async function () {
    if (await DL.db.metaGet('demoLoaded')) return DL.toast(DL.L('ডেমো ডেটা আগেই লোড করা আছে।', 'Demo data already loaded.'), 'warn');
    var me = DL.state.user;
    function mkCust(name, mobile, address) { return U.stampNew({ name: name, mobile: mobile, address: address, email: '', company: '', notes: '', demo: true, createdBy: me.id }); }
    function mkProd(name, type, category, unit, rate, cost) { return U.stampNew({ name: name, type: type, category: category, unit: unit, rate: rate, cost: cost, desc: '', active: true, demo: true }); }
    var c1 = mkCust('রহিম উদ্দিন (Demo)', '01712000001', 'Mirpur, Dhaka');
    var c2 = mkCust('Fatema Khatun (Demo)', '01812000002', 'Uttara, Dhaka');
    var c3 = mkCust('ABC Traders (Demo)', '01912000003', 'Motijheel, Dhaka');
    for (var ci = 0; ci < [c1, c2, c3].length; ci++) { await DL.db.put('customers', [c1, c2, c3][ci]); await DL.db.enqueueSync('customers', [c1, c2, c3][ci].id, 'create'); }
    var prods = [
      mkProd('Business Card — 300gsm (Demo)', 'product', 'Printing (ছাপা)', 'pc (পিস)', 3, 1.2),
      mkProd('Banner Print — per sqft (Demo)', 'product', 'Banner & Flex', 'sqft (বর্গফুট)', 35, 18),
      mkProd('Logo Design (Demo)', 'service', 'Design (ডিজাইন)', 'pc (পিস)', 3000, 500),
      mkProd('Wedding Card (Demo)', 'product', 'Card (কার্ড)', 'pc (পিস)', 25, 10),
      mkProd('Leaflet A4 — 100pc (Demo)', 'product', 'Printing (ছাপা)', 'set (সেট)', 450, 280)
    ];
    for (var pi = 0; pi < prods.length; pi++) { await DL.db.put('products', prods[pi]); await DL.db.enqueueSync('products', prods[pi].id, 'create'); }
    var sup = U.stampNew({ name: 'Paper House BD (Demo)', mobile: '01612000009', email: '', address: 'Narayanganj', demo: true });
    await DL.db.put('suppliers', sup); await DL.db.enqueueSync('suppliers', sup.id, 'create');
    var stock = [
      U.stampNew({ name: 'A4 Offset Paper 80gsm (Demo)', category: 'Paper (কাগজ)', unit: 'ream', qty: 45, lowLevel: 10, cost: 420, demo: true }),
      U.stampNew({ name: 'Art Card 300gsm (Demo)', category: 'Paper (কাগজ)', unit: 'ream', qty: 8, lowLevel: 10, cost: 950, demo: true }),
      U.stampNew({ name: 'CMYK Ink Set (Demo)', category: 'Raw Material (কাঁচামাল)', unit: 'set', qty: 3, lowLevel: 2, cost: 2500, demo: true })
    ];
    for (var si = 0; si < stock.length; si++) { await DL.db.put('inventory', stock[si]); await DL.db.enqueueSync('inventory', stock[si].id, 'create'); }
    var emps = [
      U.stampNew({ name: 'Karim Designer (Demo)', role: 'Designer (ডিজাইনার)', mobile: '01512000007', salary: 25000, joinDate: U.addDays(U.todayStr(), -200), active: true, payments: [], attendance: {}, demo: true }),
      U.stampNew({ name: 'Jamal Pressman (Demo)', role: 'Pressman (প্রেসম্যান)', mobile: '01512000008', salary: 22000, joinDate: U.addDays(U.todayStr(), -150), active: true, payments: [], attendance: {}, demo: true })
    ];
    for (var ei = 0; ei < emps.length; ei++) { await DL.db.put('employees', emps[ei]); await DL.db.enqueueSync('employees', emps[ei].id, 'create'); }
    // Quotation
    var qItems = [{ name: prods[0].name, qty: 1000, rate: 3, discount: 0, productId: prods[0].id, cost: 1.2, unit: prods[0].unit }];
    var qt = U.calcTotals(qItems, 100, 0);
    var quo = U.stampNew({ number: await DL.db.allocateNumber('quotation', 'QT', 'quotations', 'number'), customerId: c3.id, customerName: c3.name, customerMobile: c3.mobile, customerAddress: c3.address, date: U.addDays(U.todayStr(), -3), validTill: U.addDays(U.todayStr(), 12), status: 'approved', notes: 'Demo quotation', items: qItems, flatDiscount: 100, vatPercent: 0, total: qt.total, totals: qt, createdBy: me.id, createdByName: me.name, demo: true });
    await DL.db.put('quotations', quo); await DL.db.enqueueSync('quotations', quo.id, 'create');
    // Invoices + payments
    async function mkInv(cust, items, daysAgo, dueDays, payAmt) {
      var t = U.calcTotals(items, 0, 0);
      var inv = U.stampNew({
        number: await DL.db.allocateNumber('invoice', 'INV', 'invoices', 'number'),
        verifyId: 'DLV-' + Date.now().toString(36).toUpperCase() + '-' + cust.id.slice(-3).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(),
        customerId: cust.id, customerName: cust.name, customerMobile: cust.mobile, customerAddress: cust.address,
        date: U.addDays(U.todayStr(), -daysAgo), dueDate: U.addDays(U.todayStr(), dueDays), notes: '',
        items: items, flatDiscount: 0, vatPercent: 0, subtotal: t.subtotal, vat: t.vat, total: t.total, totals: t,
        cancelled: false, quotationId: '', createdBy: me.id, createdByName: me.name, demo: true
      });
      await DL.db.put('invoices', inv); await DL.db.enqueueSync('invoices', inv.id, 'create');
      if (payAmt > 0) {
        var pay = U.stampNew({ number: await DL.db.allocateNumber('payment', 'PAY', 'payments', 'number'), type: 'receive', invoiceId: inv.id, customerId: cust.id, customerName: cust.name, customerMobile: cust.mobile, amount: payAmt, method: 'Cash (নগদ)', date: U.addDays(U.todayStr(), -daysAgo + 1), ref: '', note: 'Demo payment', createdBy: me.id, createdByName: me.name, demo: true });
        await DL.db.put('payments', pay); await DL.db.enqueueSync('payments', pay.id, 'create');
      }
      return inv;
    }
    await mkInv(c1, [{ name: prods[0].name, qty: 500, rate: 3, discount: 0, productId: prods[0].id, cost: 1.2, unit: prods[0].unit }, { name: prods[2].name, qty: 1, rate: 3000, discount: 0, productId: prods[2].id, cost: 500, unit: prods[2].unit }], 2, 5, 2000);
    await mkInv(c2, [{ name: prods[3].name, qty: 300, rate: 25, discount: 0, productId: prods[3].id, cost: 10, unit: prods[3].unit }], 1, 3, 7500);
    await mkInv(c3, [{ name: prods[1].name, qty: 40, rate: 35, discount: 0, productId: prods[1].id, cost: 18, unit: prods[1].unit }], 6, -1, 0);
    // Jobs
    var job1 = U.stampNew({ number: await DL.db.allocateNumber('job', 'JOB', 'jobs', 'number'), customerId: c1.id, customerName: c1.name, customerMobile: c1.mobile, title: 'Business Card — 500pc (Demo)', paperSize: 'Visiting Card', qty: 500, color: 'CMYK (4 Color)', designDetails: '300gsm art card', finishing: 'Lamination (ম্যাট/গ্লসি)', deliveryDate: U.todayStr(), priority: 'normal', notes: '', materialCost: 600, printCost: 400, labourCost: 200, otherCost: 0, totalCost: 1200, sellingPrice: 4500, status: 'printing', history: [{ status: 'pending', at: U.nowISO(), by: me.name, note: 'Created' }, { status: 'printing', at: U.nowISO(), by: me.name, note: 'Printing started' }], createdBy: me.id, demo: true });
    var job2 = U.stampNew({ number: await DL.db.allocateNumber('job', 'JOB', 'jobs', 'number'), customerId: c3.id, customerName: c3.name, customerMobile: c3.mobile, title: 'Banner 8×3 ft (Demo)', paperSize: 'Banner (Custom)', qty: 1, color: 'CMYK (4 Color)', designDetails: 'Flex banner', finishing: 'None', deliveryDate: U.addDays(U.todayStr(), -1), priority: 'urgent', notes: '', materialCost: 700, printCost: 300, labourCost: 150, otherCost: 0, totalCost: 1150, sellingPrice: 2400, status: 'processing', history: [{ status: 'pending', at: U.nowISO(), by: me.name, note: 'Created' }], createdBy: me.id, demo: true });
    await DL.db.put('jobs', job1); await DL.db.enqueueSync('jobs', job1.id, 'create');
    await DL.db.put('jobs', job2); await DL.db.enqueueSync('jobs', job2.id, 'create');
    // Expenses + other income
    var txs = [
      U.stampNew({ type: 'expense', category: 'Electricity (বিদ্যুৎ)', amount: 2500, date: U.addDays(U.todayStr(), -2), method: 'Cash (নগদ)', note: 'Demo bill', createdBy: me.id, createdByName: me.name, demo: true }),
      U.stampNew({ type: 'expense', category: 'Paper & Materials (কাগজ ও ম্যাটেরিয়াল)', amount: 5200, date: U.addDays(U.todayStr(), -4), method: 'Bank Transfer (ব্যাংক)', note: 'Demo purchase', createdBy: me.id, createdByName: me.name, demo: true }),
      U.stampNew({ type: 'income', category: 'Design Service (ডিজাইন সার্ভিস)', amount: 1500, date: U.addDays(U.todayStr(), -1), method: 'bKash (বিকাশ)', note: 'Demo extra income', createdBy: me.id, createdByName: me.name, demo: true })
    ];
    for (var ti = 0; ti < txs.length; ti++) { await DL.db.put('transactions', txs[ti]); await DL.db.enqueueSync('transactions', txs[ti].id, 'create'); }
    await DL.db.metaSet('demoLoaded', true);
    await DL.log('demo.load', 'Sample data loaded');
    DL.toast(DL.L('ডেমো ডেটা লোড হয়েছে। Settings → Data থেকে মুছে ফেলা যাবে।', 'Demo data loaded. Remove it any time from Settings → Data.'));
    DL.refresh();
  };
  DL.removeSampleData = async function () {
    var stores = ['customers', 'products', 'quotations', 'invoices', 'payments', 'jobs', 'transactions', 'inventory', 'stockMoves', 'suppliers', 'purchases', 'employees'];
    for (var i = 0; i < stores.length; i++) {
      var rows = await DL.db.all(stores[i]);
      for (var j = 0; j < rows.length; j++) if (rows[j].demo) { await DL.db.remove(stores[i], rows[j].id); await DL.db.enqueueSync(stores[i], rows[j].id, 'delete'); }
    }
    await DL.db.metaSet('demoLoaded', false);
    await DL.refreshCusts();
    DL.toast(DL.L('ডেমো ডেটা মুছে ফেলা হয়েছে।', 'Demo data removed.'));
    DL.refresh();
  };

  /* ---------------- Main settings view ---------------- */
  DL.views.settings = async function (el) {
    var s = DL.state.settings || DL.defaultSettings();
    var biz = s.business || {}, inv = s.invoice || {};
    var tab = DL._setTab || 'business';
    function tbtn(k, bn, en) { return '<button class="tab' + (tab === k ? ' active' : '') + '" onclick="DL._setTab=\'' + k + '\';DL.refresh()">' + DL.L(bn, en) + '</button>'; }
    var head = '<h2 style="margin:0 0 14px">' + DL.L('সেটিংস ও নিরাপত্তা', 'Settings & Security') + '</h2>' +
      '<div class="tabs">' + tbtn('business', 'প্রতিষ্ঠান ও ইনভয়েস', 'Business & Invoice') +
      (DL.can('user.manage') ? tbtn('users', 'ব্যবহারকারী', 'Users') : '') +
      tbtn('security', 'নিরাপত্তা', 'Security') +
      (DL.can('backup.manage') || DL.state.user.role === 'owner' ? tbtn('backup', 'ব্যাকআপ', 'Backup') : '') +
      (DL.can('backup.manage') || DL.state.user.role === 'owner' || DL.state.user.role === 'admin' ? tbtn('drive', 'Google Drive', 'Google Drive') : '') +
      tbtn('logs', 'অ্যাক্টিভিটি লগ', 'Activity Log') +
      tbtn('data', 'ডেটা (ডেমো/রিসেট)', 'Data') + '</div>';

    var body = '';
    if (tab === 'business') {
      body = '<div class="grid2"><div class="panel"><h3>' + DL.L('প্রতিষ্ঠান প্রোফাইল', 'Business Profile') + '</h3>' +
        '<form id="bizForm"><div class="form-grid">' +
        DL.field(DL.L('প্রতিষ্ঠানের নাম', 'Business name'), 'bname', { value: biz.name || '', required: true }) +
        DL.field(DL.L('ট্যাগলাইন', 'Tagline'), 'tagline', { value: biz.tagline || '' }) +
        DL.field(DL.L('ফোন', 'Phone'), 'phone', { value: biz.phone || '' }) +
        DL.field(DL.L('মোবাইল', 'Mobile'), 'mobile', { value: biz.mobile || '' }) +
        DL.field(DL.L('ইমেইল', 'Email'), 'email', { type: 'email', value: biz.email || '' }) +
        DL.areaField(DL.L('ঠিকানা', 'Address'), 'address', biz.address || '', { rows: 2 }) +
        DL.field(DL.L('WhatsApp-এ লিংকের নাম (ঐচ্ছিক)', 'WhatsApp link label (optional)'), 'waMediaLabel', { value: biz.waMediaLabel || '', placeholder: DL.L('ছবি/ভিডিও দেখুন', 'View photos/videos') }) +
        DL.field(DL.L('ছবি/ভিডিও লিংক (ঐচ্ছিক, https://...)', 'Photo/video link (optional, https://...)'), 'waMediaLink', { value: biz.waMediaLink || '', placeholder: 'https://drive.google.com/...' }) +
        '<div class="field full"><p class="tiny muted">' + DL.L('WhatsApp নম্বর: কাস্টমারের নম্বর 01XXXXXXXXX বা +8801XXXXXXXXX যেভাবেই থাকুক, WhatsApp-এ ', 'WhatsApp number: 01XXXXXXXXX or +8801XXXXXXXXX both work; sent as ') + '<b>' + DL.esc(DL.u.waDisplay('01712345678')) + '</b>' + DL.L(' ফরম্যাটে যায়।', '.') + '</p></div>' +
        '<div class="field full"><label>' + DL.L('লোগো (ইনভয়েসে দেখাবে)', 'Logo (shown on invoices)') + '</label><input type="file" id="logoInput" accept="image/*">' +
        (biz.logo ? '<div class="mt8"><img src="' + biz.logo + '" style="max-height:64px;border:1px solid var(--border);border-radius:8px;padding:4px"> <button type="button" class="btn sm danger" onclick="DL._removeLogo()">' + DL.L('লোগো সরান', 'Remove') + '</button></div>' : '') + '</div>' +
        '</div><button type="submit" class="btn primary mt16">' + DL.L('সংরক্ষণ করুন', 'Save') + '</button></form></div>' +
        '<div><div class="panel mb16"><h3>' + DL.L('ইনভয়েস সেটিংস', 'Invoice Settings') + '</h3>' +
        '<form id="invSetForm"><div class="form-grid">' +
        DL.field(DL.L('ইনভয়েস প্রিফিক্স', 'Invoice prefix'), 'iprefix', { value: inv.prefix || 'INV' }) +
        DL.field(DL.L('কোটেশন প্রিফিক্স', 'Quotation prefix'), 'qprefix', { value: inv.quotationPrefix || 'QT' }) +
        DL.field(DL.L('জব প্রিফিক্স', 'Job prefix'), 'jprefix', { value: inv.jobPrefix || 'JOB' }) +
        DL.field(DL.L('পেমেন্ট প্রিফিক্স', 'Payment prefix'), 'pprefix', { value: inv.paymentPrefix || 'PAY' }) +
        DL.field(DL.L('ডিফল্ট VAT (%)', 'Default VAT (%)'), 'vatPercent', { type: 'number', num: 1, value: inv.vatPercent || 0 }) +
        DL.areaField(DL.L('ইনভয়েস ফুটার নোট', 'Invoice footer note'), 'footer', inv.footer || '', { full: true, rows: 3 }) +
        '</div><button type="submit" class="btn primary mt16">' + DL.L('সংরক্ষণ করুন', 'Save') + '</button></form></div>' +
        '<div class="panel"><h3>' + DL.L('ভাষা, থিম ও মুদ্রা', 'Language, Theme & Currency') + '</h3>' +
        '<div class="form-grid">' +
        DL.selectField(DL.L('ভাষা', 'Language'), 'langSel', [{ v: 'bn', t: 'বাংলা' }, { v: 'en', t: 'English' }], s.lang || 'bn') +
        DL.selectField(DL.L('থিম', 'Theme'), 'themeSel', [{ v: 'light', t: DL.L('লাইট', 'Light') }, { v: 'dark', t: DL.L('ডার্ক', 'Dark') }], s.theme || 'light') +
        '<div class="field"><label>' + DL.L('মুদ্রা', 'Currency') + '</label><input value="Bangladeshi Taka (৳ BDT) — fixed" disabled></div>' +
        '</div><button class="btn primary mt16" onclick="DL._saveLangTheme()">' + DL.L('প্রয়োগ করুন', 'Apply') + '</button>' +
        '<p class="tiny muted mt16">' + DL.L('ভাষা/থিম ডিভাইসের localStorage-এও সংরক্ষিত থাকে, তাই লগইন ছাড়াই প্রযোজ্য হয়।', 'Language/theme are also kept in device localStorage, so they apply even before login.') + '</p></div></div></div>';
    } else if (tab === 'users') {
      var users = await DL.db.all('users');
      body = '<div class="panel"><div class="rowflex mb16"><h3 style="margin:0" class="grow">' + DL.L('ব্যবহারকারী ও ভূমিকা', 'Users & Roles') + '</h3><button class="btn primary" onclick="DL.userForm(null)">+ ' + DL.L('নতুন ব্যবহারকারী', 'New User') + '</button></div>' +
        '<div class="tbl-wrap" style="border:none"><table><thead><tr><th>' + DL.L('নাম', 'Name') + '</th><th>' + DL.L('ইমেইল', 'Email') + '</th><th>' + DL.L('ভূমিকা', 'Role') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' +
        users.map(function (u) {
          return '<tr><td><b>' + DL.esc(u.name) + '</b>' + (u.id === DL.state.user.id ? ' <span class="bdg info">' + DL.L('আপনি', 'You') + '</span>' : '') + '</td><td>' + DL.esc(u.email) + '</td><td>' + DL.esc(U.ROLE_LABEL[u.role] || u.role) + '</td>' +
            '<td>' + (u.active ? '<span class="bdg ok">' + DL.L('সক্রিয়', 'Active') + '</span>' : '<span class="bdg gray">' + DL.L('নিষ্ক্রিয়', 'Disabled') + '</span>') + '</td>' +
            '<td class="row-actions"><button class="btn sm" onclick="DL.userFormById(\'' + u.id + '\')">' + DL.L('সম্পাদনা', 'Edit') + '</button>' +
            '<button class="btn sm" onclick="DL.toggleUser(\'' + u.id + '\')">' + DL.L(u.active ? 'নিষ্ক্রিয়' : 'সক্রিয় করুন', u.active ? 'Disable' : 'Enable') + '</button>' +
            '<button class="btn sm danger" onclick="DL.deleteUser(\'' + u.id + '\')">' + DL.L('মুছুন', 'Delete') + '</button></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="totbox mt16"><p class="small" style="margin:0"><b>' + DL.L('ভূমিকা পরিচিতি:', 'Role guide:') + '</b><br>' +
        '• <b>Owner</b> — ' + DL.L('সবকিছু (মালিক)', 'full access (owner)') + '<br>• <b>Admin</b> — ' + DL.L('সব মডিউল + ব্যবহারকারী, কিন্তু মালিক অ্যাকাউন্ট মোছা নয়', 'all modules + users') + '<br>• <b>Manager</b> — ' + DL.L('বিলিং, জব, কাস্টমার, স্টক, রিপোর্ট', 'billing, jobs, customers, stock, reports') + '<br>• <b>Accountant</b> — ' + DL.L('পেমেন্ট, হিসাব, রিপোর্ট, ব্যাকআপ', 'payments, accounts, reports, backup') + '<br>• <b>Staff</b> — ' + DL.L('জব/ডেলিভারি আপডেট, কাস্টমার দেখা', 'job/delivery updates, view customers') + '</p></div></div>';
    } else if (tab === 'security') {
      body = '<div class="grid2"><div class="panel"><h3>' + DL.L('পাসওয়ার্ড পরিবর্তন', 'Change Password') + '</h3>' +
        '<form id="pwForm"><div class="form-grid" style="grid-template-columns:1fr">' +
        DL.field(DL.L('বর্তমান পাসওয়ার্ড', 'Current password'), 'cur', { type: 'password', required: true }) +
        DL.field(DL.L('নতুন পাসওয়ার্ড', 'New password'), 'newpw', { type: 'password', required: true }) +
        DL.field(DL.L('নতুন পাসওয়ার্ড নিশ্চিত করুন', 'Confirm new password'), 'newpw2', { type: 'password', required: true }) +
        '</div><button class="btn primary mt16" type="submit">' + DL.L('পরিবর্তন করুন', 'Change') + '</button></form></div>' +
        '<div class="panel"><h3>' + DL.L('পাসওয়ার্ড রিকভারি প্রশ্ন', 'Password Recovery Question') + '</h3>' +
        '<form id="secForm"><div class="form-grid" style="grid-template-columns:1fr">' +
        DL.field(DL.L('নিরাপত্তা প্রশ্ন', 'Security question'), 'secQ', { value: DL.state.user.secQ || '' }) +
        DL.field(DL.L('নিরাপত্তা উত্তর (নতুন/পরিবর্তন)', 'Security answer (new/changed)'), 'secA', { type: 'password' }) +
        '</div><button class="btn primary mt16" type="submit">' + DL.L('সংরক্ষণ করুন', 'Save') + '</button>' +
        '<p class="small muted mt16">' + DL.L('পাসওয়ার্ড PBKDF2 (100,000 iterations, SHA-256) দিয়ে হ্যাশ করে সংরক্ষিত হয় — আসল পাসওয়ার্ড কখনো সংরক্ষিত হয় না। HTTPS (বা Electron/File) ছাড়া plain HTTP-তে fallback hash ব্যবহৃত হয়।', 'Passwords are stored hashed with PBKDF2 (100,000 iterations, SHA-256) — plain passwords are never stored. On plain HTTP (non-secure context) a fallback hash is used; prefer HTTPS.') + '</p></form></div></div>';
    } else if (tab === 'backup') {
      var pending = await DL.db.pendingSync().catch(function () { return []; });
      var lastSync = await DL.db.metaGet('lastDriveSync');
      body = '<div class="grid2"><div class="panel"><h3>' + DL.L('ব্যাকআপ এক্সপোর্ট / ইমপোর্ট', 'Backup Export / Import') + '</h3>' +
        '<p class="small muted">' + DL.L('সম্পূর্ণ ব্যবসায়িক ডেটার একক JSON ব্যাকআপ ফাইল। নতুন ডিভাইসে সেটআপ করে এই ফাইল Import করলেই সব ডেটা ফিরবে।', 'A single JSON file with all business data. On a new device, set up and Import this file to restore everything.') + '</p>' +
        '<div class="rowflex mt16"><button class="btn primary" onclick="DL.exportBackup()">' + DL.L('ব্যাকআপ ডাউনলোড করুন', 'Download Backup') + '</button>' +
        '<button class="btn" onclick="document.getElementById(\'importFile\').click()">' + DL.L('ব্যাকআপ ইমপোর্ট করুন', 'Import Backup') + '</button>' +
        '<input type="file" id="importFile" accept=".json,application/json" class="hidden" onchange="DL.importBackupFile(this)"></div>' +
        '<div class="field mt16"><label>' + DL.L('ইমপোর্ট মোড', 'Import mode') + '</label><select id="importMode"><option value="merge">' + DL.L('Merge — নতুন রেকর্ড যোগ, নতুনতম আপডেট জিতবে (নিরাপদ)', 'Merge — add new records, newest update wins (safe)') + '</option><option value="replace">' + DL.L('Replace — সব ডেটা মুছে ব্যাকআপ দিয়ে প্রতিস্থাপন (সাবধান!)', 'Replace — wipe all data and restore from backup (careful!)') + '</option></select></div>' +
        '<p class="tiny muted mt16">' + DL.L('টিপ: নিয়মিত ব্যাকআপ নিন। Google Drive অটো-ব্যাকআপের জন্য Drive ট্যাব দেখুন।', 'Tip: back up regularly. For automatic Drive backup see the Drive tab.') + '</p></div>' +
        '<div class="panel"><h3>' + DL.L('সিঙ্ক অবস্থা', 'Sync Status') + '</h3><dl class="kv">' +
        '<dt>' + DL.L('অপেক্ষমাণ সিঙ্ক আইটেম', 'Pending sync items') + '</dt><dd>' + pending.length + '</dd>' +
        '<dt>' + DL.L('শেষ Drive সিঙ্ক', 'Last Drive sync') + '</dt><dd>' + (lastSync ? DL.d(lastSync) + ' ' + String(lastSync).slice(11, 19) : '—') + '</dd>' +
        '<dt>' + DL.L('এই ডিভাইস', 'This device') + '</dt><dd>' + DL.esc(DL.deviceId || '') + '</dd></dl>' +
        '<button class="btn mt16" onclick="DL._setTab=\'drive\';DL.refresh()">' + DL.L('Drive সেটিংসে যান', 'Go to Drive settings') + '</button></div></div>';
    } else if (tab === 'drive') {
      var drv = s.drive || {};
      var folders = (await DL.db.metaGet('driveFolders')) || {};
      var lastB = await DL.db.metaGet('lastDriveBackup');
      var lastS = await DL.db.metaGet('lastDriveSync');
      var lastP = await DL.db.metaGet('lastDrivePull');
      var pend2 = await DL.db.pendingSync().catch(function () { return []; });
      body = '<div class="panel mb16"><h3>' + DL.L('Google Drive ইন্টিগ্রেশন', 'Google Drive Integration') + '</h3>' +
        '<div class="totbox mb16"><b>' + DL.L('সফটওয়্যার-নির্ধারিত গঠন (Drive শুধু স্টোরেজ মাধ্যম):', 'Software-defined structure (Drive is only the storage medium):') + '</b><div class="mono small mt8" style="font-family:monospace">Design Lab/<br>&nbsp;&nbsp;Backup/&nbsp;&nbsp;backup-YYYYMMDD-HHmmss.json<br>&nbsp;&nbsp;Sync/&nbsp;&nbsp;&nbsp;&nbsp;sync-&lt;DEVICEID&gt;.json<br>&nbsp;&nbsp;Exports/</div>' +
        '<p class="tiny muted mt8">' + DL.L('ফোল্ডার তৈরি, ফাইল নামকরণ, সিরিয়াল ও সিঙ্ক নিয়ম সম্পূর্ণ Design Lab সফটওয়্যার নির্ধারণ করে। Drive সংযোগ বিচ্ছিন্ন হলেও Local Database অক্ষত থাকে।', 'Folder creation, file naming, serials and sync rules are fully decided by Design Lab software. Local database stays intact even if Drive disconnects.') + '</p></div>' +
        '<div class="form-grid"><div class="field full"><label>' + DL.L('Google OAuth Client ID', 'Google OAuth Client ID') + '</label><input id="driveClientId" value="' + DL.esc(drv.clientId || '') + '" placeholder="xxxxxxxx.apps.googleusercontent.com">' +
        '<div class="tiny muted mt8">' + DL.L('একবারের সেটআপ: Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client ID (Web application) তৈরি করে Authorized JavaScript origins-এ এই অ্যাপের ডোমেইন যোগ করুন, Drive API চালু করুন। বিস্তারিত: docs/04-Backup-Recovery-Guide-BN.md', 'One-time setup: Google Cloud Console → APIs & Services → Credentials → create OAuth 2.0 Client ID (Web application), add this app domain to Authorized JavaScript origins, enable Drive API. Details: docs/04-Backup-Recovery-Guide-BN.md') + '</div></div></div>' +
        '<div class="rowflex mt16">' +
        '<button class="btn" onclick="DL._saveDriveCfg()">' + DL.L('Client ID সংরক্ষণ', 'Save Client ID') + '</button>' +
        (DL.drive.isConnected() ? '<button class="btn danger" onclick="DL._driveDisconnect()">' + DL.L('সংযোগ বিচ্ছিন্ন', 'Disconnect') + '</button>' : '<button class="btn primary" onclick="DL._driveConnect()">' + DL.L('Drive সংযুক্ত করুন', 'Connect Drive') + '</button>') +
        '</div>' +
        '<dl class="kv mt16">' +
        '<dt>' + DL.L('স্ট্যাটাস', 'Status') + '</dt><dd>' + (DL.drive.isConnected() ? '<span class="bdg ok">' + DL.L('সংযুক্ত', 'Connected') + '</span>' : '<span class="bdg gray">' + DL.L('বিচ্ছিন্ন', 'Disconnected') + '</span>') + '</dd>' +
        '<dt>' + DL.L('Root Folder ID', 'Root Folder ID') + '</dt><dd style="font-family:monospace" class="small">' + DL.esc(folders.root || '—') + '</dd>' +
        '<dt>' + DL.L('শেষ সিঙ্ক (Push)', 'Last push') + '</dt><dd>' + (lastS ? DL.d(lastS) : '—') + '</dd>' +
        '<dt>' + DL.L('শেষ Pull/Merge', 'Last pull') + '</dt><dd>' + (lastP ? DL.d(lastP) : '—') + '</dd>' +
        '<dt>' + DL.L('শেষ ব্যাকআপ', 'Last backup') + '</dt><dd>' + (lastB ? DL.d(lastB) : '—') + '</dd>' +
        '<dt>' + DL.L('অপেক্ষমাণ সিঙ্ক', 'Pending sync') + '</dt><dd>' + pend2.length + ' ' + DL.L('আইটেম (offline নিরাপদ)', 'items (safe offline)') + '</dd>' +
        '</dl>' +
        '<div class="rowflex mt16">' +
        '<button class="btn primary" onclick="DL._driveAction(\'push\')">' + DL.L('এখনই Sync Push করুন', 'Push Sync Now') + '</button>' +
        '<button class="btn" onclick="DL._driveAction(\'pull\')">' + DL.L('অন্য ডিভাইস থেকে Pull/Merge', 'Pull / Merge from other devices') + '</button>' +
        '<button class="btn" onclick="DL._driveAction(\'backup\')">' + DL.L('এখনই Drive ব্যাকআপ', 'Drive Backup Now') + '</button>' +
        '<button class="btn" onclick="DL._driveListBackups()">' + DL.L('ব্যাকআপ তালিকা', 'List Backups') + '</button>' +
        '</div><div id="driveBackups" class="mt16"></div>' +
        '<p class="tiny muted mt16">' + DL.L('Conflict নিয়ম: প্রতি রেকর্ডে updatedAt + version থাকে। Merge-এ নতুনতমটি জিতে; একই version-এ ভিন্ন সম্পাদনা হলে Conflict হিসেবে গণনা হয় ও Local কপি নিরাপদ থাকে। Sync ব্যর্থ হলে ডেটা হারায় না — queue-তে থেকে যায় ও Retry হয়।', 'Conflict rule: every record carries updatedAt + version. On merge the newest wins; divergent edits at the same version are counted as conflicts and the local copy is kept safe. Failed sync never loses data — items stay queued and retry.') + '</p></div>';
    } else if (tab === 'logs') {
      var logs = (await DL.db.all('logs')).sort(function (a, b) { return String(b.time).localeCompare(String(a.time)); }).slice(0, 250);
      var lq = (DL._logQ || '').toLowerCase();
      var lrows = logs.filter(function (l) { return !lq || ((l.userName || '') + ' ' + (l.action || '') + ' ' + (l.details || '')).toLowerCase().indexOf(lq) >= 0; });
      body = '<div class="panel"><div class="searchbar"><div class="grow"><label>' + DL.L('লগ খুঁজুন', 'Search logs') + '</label><input id="logQ" value="' + DL.esc(DL._logQ || '') + '" oninput="DL._logQ=this.value;clearTimeout(DL._lqT);DL._lqT=setTimeout(function(){DL.refresh()},280)"></div></div>' +
        (lrows.length ? '<div class="tbl-wrap" style="border:none"><table><thead><tr><th>' + DL.L('সময়', 'Time') + '</th><th>' + DL.L('ব্যবহারকারী', 'User') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th><th>' + DL.L('বিবরণ', 'Details') + '</th></tr></thead><tbody>' +
          lrows.map(function (l) { return '<tr><td class="small">' + DL.d(l.time) + ' ' + String(l.time || '').slice(11, 19) + '</td><td>' + DL.esc(l.userName || '—') + '</td><td><span class="bdg gray">' + DL.esc(l.action || '') + '</span></td><td>' + DL.esc(l.details || '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="empty">' + DL.L('কোনো লগ নেই', 'No logs') + '</div>') + '</div>';
    } else if (tab === 'data') {
      var demoLoaded = await DL.db.metaGet('demoLoaded');
      body = '<div class="grid2"><div class="panel"><h3>' + DL.L('ডেমো (নমুনা) ডেটা', 'Demo / Sample Data') + '</h3>' +
        '<p class="small muted">' + DL.L('পরীক্ষার জন্য বাস্তবসম্মত ডেমো কাস্টমার, পণ্য, ইনভয়েস, পেমেন্ট, জব, স্টক ও ব্যয় লোড করুন। সব রেকর্ড "(Demo)" ট্যাগযুক্ত ও এক ক্লিকে মোছা যায়। এটি আসল ডেটা নয়।', 'Load realistic demo customers, products, invoices, payments, jobs, stock and expenses for testing. All records are tagged "(Demo)" and removable in one click. This is not real data.') + '</p>' +
        '<div class="rowflex mt16">' + (demoLoaded ? '<span class="bdg warn">' + DL.L('ডেমো লোড করা আছে', 'Demo loaded') + '</span><button class="btn danger" onclick="DL.confirmBox(DL.L(\'ডেমো ডেটা মুছবেন?\',\'Remove demo data?\'),\'\',function(){DL.removeSampleData()})">' + DL.L('ডেমো ডেটা মুছুন', 'Remove Demo Data') + '</button>' : '<button class="btn primary" onclick="DL.confirmBox(DL.L(\'ডেমো ডেটা লোড করবেন?\',\'Load demo data?\'),DL.L(\'নমুনা কাস্টমার/ইনভয়েস/জব তৈরি হবে। পরে মুছে ফেলা যাবে।\',\'Sample records will be created. Removable later.\'),function(){DL.loadSampleData()})">' + DL.L('ডেমো ডেটা লোড করুন', 'Load Demo Data') + '</button>') + '</div></div>' +
        '<div class="panel" style="border-color:var(--danger)"><h3 style="color:var(--danger)">' + DL.L('বিপদ অঞ্চল', 'Danger Zone') + '</h3>' +
        '<p class="small">' + DL.L('সব ডেটা স্থায়ীভাবে মুছে ফেলা (শুধু Owner)। আগে ব্যাকআপ ডাউনলোড নিশ্চিত করুন!', 'Permanently wipe ALL data (Owner only). Download a backup first!') + '</p>' +
        (DL.state.user.role === 'owner' ? '<button class="btn danger mt16" onclick="DL._dangerReset()">' + DL.L('সব ডেটা রিসেট করুন', 'Reset All Data') + '</button>' : '<p class="small muted">' + DL.L('এই কাজের জন্য Owner অনুমতি প্রয়োজন।', 'Owner permission required.') + '</p>') +
        '</div></div>';
    }

    el.innerHTML = head + body;

    // Bind forms
    var bizForm = document.getElementById('bizForm');
    if (bizForm) bizForm.onsubmit = async function (e) {
      e.preventDefault();
      var v = DL.formVals(e.target);
      s.business.name = v.bname; s.business.tagline = v.tagline; s.business.phone = v.phone;
      s.business.mobile = v.mobile; s.business.email = v.email; s.business.address = v.address;
      var _lk = String(v.waMediaLink || '').trim();
      if (_lk && !DL.u.safeHttpUrl(_lk)) return DL.toast(DL.L('ছবি/ভিডিও লিংক অবশ্যই https:// দিয়ে শুরু হতে হবে।', 'Photo/video link must start with https://'), 'err');
      s.business.waMediaLink = DL.u.safeHttpUrl(_lk); s.business.waMediaLabel = String(v.waMediaLabel || '').trim().slice(0, 60);
      await DL.saveSettings(s);
      DL.toast(DL.L('প্রতিষ্ঠান প্রোফাইল সংরক্ষিত।', 'Business profile saved.'));
      renderShellSafe();
    };
    var logoInput = document.getElementById('logoInput');
    if (logoInput) logoInput.onchange = function () {
      var f = logoInput.files[0]; if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = async function () {
          var maxW = 320, scale = Math.min(1, maxW / img.width);
          var cv = document.createElement('canvas');
          cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
          var lctx = cv.getContext ? cv.getContext('2d') : null;
          if (lctx) { lctx.drawImage(img, 0, 0, cv.width, cv.height); s.business.logo = cv.toDataURL('image/png'); }
          else { s.business.logo = img.src; } // no canvas: keep original image
          await DL.saveSettings(s);
          DL.toast(DL.L('লোগো সংরক্ষিত হয়েছে।', 'Logo saved.'));
          DL.refresh();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    };
    var invForm2 = document.getElementById('invSetForm');
    if (invForm2) invForm2.onsubmit = async function (e) {
      e.preventDefault();
      var v = DL.formVals(e.target);
      s.invoice.prefix = v.iprefix || 'INV'; s.invoice.quotationPrefix = v.qprefix || 'QT';
      s.invoice.jobPrefix = v.jprefix || 'JOB'; s.invoice.paymentPrefix = v.pprefix || 'PAY';
      s.invoice.vatPercent = U.toNum(v.vatPercent); s.invoice.footer = v.footer;
      await DL.saveSettings(s);
      DL.toast(DL.L('ইনভয়েস সেটিংস সংরক্ষিত।', 'Invoice settings saved.'));
    };
    var pwForm = document.getElementById('pwForm');
    if (pwForm) pwForm.onsubmit = async function (e) {
      e.preventDefault();
      var v = DL.formVals(e.target);
      var me = DL.state.user;
      if (!(await U.verifyPassword(v.cur, { passHash: me.passHash }))) return DL.toast(DL.L('বর্তমান পাসওয়ার্ড ভুল।', 'Current password is wrong.'), 'err');
      if (v.newpw.length < 6) return DL.toast(DL.L('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষর।', 'New password must be at least 6 characters.'), 'err');
      if (v.newpw !== v.newpw2) return DL.toast(DL.L('নতুন পাসওয়ার্ড মিলছে না।', 'Passwords do not match.'), 'err');
      me.passHash = U.packHash(await U.hashPassword(v.newpw));
      await DL.saveRecord('users', me, false);
      DL.state.user = me;
      DL.toast(DL.L('পাসওয়ার্ড পরিবর্তন সম্পন্ন।', 'Password changed.'));
      e.target.reset();
    };
    var secForm = document.getElementById('secForm');
    if (secForm) secForm.onsubmit = async function (e) {
      e.preventDefault();
      var v = DL.formVals(e.target);
      DL.state.user.secQ = v.secQ;
      if (v.secA) DL.state.user.secAHash = U.packHash(await U.hashPassword(v.secA.toLowerCase().trim()));
      await DL.saveRecord('users', DL.state.user, false);
      DL.toast(DL.L('নিরাপত্তা প্রশ্ন আপডেট হয়েছে।', 'Security question updated.'));
    };
  };
  function renderShellSafe() { if (DL.route) DL.refresh(); }

  DL._removeLogo = async function () {
    var s = DL.state.settings; s.business.logo = '';
    await DL.saveSettings(s); DL.refresh();
  };
  DL._saveLangTheme = async function () {
    var s = DL.state.settings;
    s.lang = document.getElementById('f_langSel').value;
    s.theme = document.getElementById('f_themeSel').value;
    await DL.saveSettings(s);
    DL.toast(DL.L('সেটিংস প্রয়োগ হয়েছে।', 'Settings applied.'));
    location.reload();
  };
  DL.userFormById = async function (id) { DL.userForm(await DL.db.get('users', id)); };

  /* Backup export/import */
  DL.exportBackup = async function () {
    var bundle = await DL.db.exportBundle();
    var d = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    var fname = 'DesignLab-Backup-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.json';
    U.downloadJSON(fname, bundle);
    await DL.log('backup.export', fname);
    DL.toast(DL.L('ব্যাকআপ ডাউনলোড হয়েছে: ' + fname, 'Backup downloaded: ' + fname));
  };
  DL.importBackupFile = function (input) {
    var f = input.files[0]; if (!f) return;
    var mode = (document.getElementById('importMode') || {}).value || 'merge';
    var reader = new FileReader();
    reader.onload = function () {
      DL.confirmBox(DL.L('ব্যাকআপ ইমপোর্ট করবেন?', 'Import this backup?'),
        mode === 'replace' ? DL.L('সতর্কতা: বর্তমান সব ডেটা মুছে ব্যাকআপের ডেটা প্রতিস্থাপন হবে! আগে ব্যাকআপ নেওয়া আছে কি?', 'Warning: ALL current data will be replaced by the backup! Did you take a backup first?') : DL.L('ব্যাকআপ ফাইলটি এই ডেটার সাথে Merge করা হবে (নতুনতম আপডেট জিতবে)।', 'The backup will be merged with current data (newest updates win).'),
        async function () {
          try {
            var bundle = JSON.parse(reader.result);
            if (mode === 'replace') {
              await DL.db.replaceFromBundle(bundle);
              DL.state.user = null;
              try { localStorage.removeItem('dl_session'); } catch (e) {}
              DL.toast(DL.L('Replace সম্পন্ন। আবার লগইন করুন।', 'Replace complete. Please sign in again.'));
              DL.showLogin();
            } else {
              var st = await DL.db.mergeBundle(bundle);
              // refresh current user object (may have been updated)
              DL.toast(DL.L('Merge সম্পন্ন — যোগ: ' + st.added + ', আপডেট: ' + st.updated + ', Conflict (local রাখা): ' + st.conflicts, 'Merge done — added: ' + st.added + ', updated: ' + st.updated + ', conflicts (local kept): ' + st.conflicts));
              await DL.refreshUsers(); await DL.refreshCusts();
              DL.refresh();
            }
            DL.log('backup.import', mode);
          } catch (e) {
            DL.toast(DL.L('ইমপোর্ট ব্যর্থ: ', 'Import failed: ') + e.message, 'err');
          }
        }, mode === 'replace' ? DL.L('হ্যাঁ, Replace করুন', 'Yes, Replace') : DL.L('হ্যাঁ, Merge করুন', 'Yes, Merge'));
    };
    reader.readAsText(f);
    input.value = '';
  };

  /* Drive actions */
  DL._saveDriveCfg = async function () {
    var s = DL.state.settings;
    s.drive = s.drive || {};
    s.drive.clientId = document.getElementById('driveClientId').value.trim();
    await DL.saveSettings(s);
    DL.toast(DL.L('Drive Client ID সংরক্ষিত। এখন Connect করুন।', 'Drive Client ID saved. Now click Connect.'));
  };
  DL._driveConnect = async function () {
    // Set the Client ID in memory first and call connect() synchronously, so the Google popup
    // is opened inside the click's user gesture (popup blockers reject it after an await).
    var el = document.getElementById('driveClientId');
    if (el) { DL.state.settings.drive = DL.state.settings.drive || {}; DL.state.settings.drive.clientId = el.value.trim(); }
    DL._saveDriveCfgSilent().catch(function () {});
    try {
      DL.toast(DL.L('Google সাইন-ইন পপআপ আসছে…', 'Google sign-in popup opening…'));
      await DL.drive.connect();
      DL.toast(DL.L('Google Drive সংযুক্ত হয়েছে ✓', 'Google Drive connected ✓'));
      DL.refresh();
    } catch (e) { DL.toast(DL.L('Drive সংযোগ ব্যর্থ: ', 'Drive connect failed: ') + e.message, 'err'); }
  };
  DL._saveDriveCfgSilent = async function () {
    var el = document.getElementById('driveClientId');
    if (!el) return;
    var s = DL.state.settings; s.drive = s.drive || {};
    s.drive.clientId = el.value.trim();
    await DL.saveSettings(s);
  };
  DL._driveDisconnect = function () {
    DL.drive.disconnect();
    DL.toast(DL.L('Drive সংযোগ বিচ্ছিন্ন। Local ডেটা অক্ষত আছে।', 'Drive disconnected. Local data is intact.'), 'warn');
    DL.refresh();
  };
  DL._driveAction = async function (kind) {
    try {
      if (kind === 'push') {
        var r = await DL.drive.pushSync(true);
        DL.toast(DL.L('Sync Push সম্পন্ন (' + (r.pushed || 0) + 'টি আইটেম)', 'Sync push complete (' + (r.pushed || 0) + ' items)'));
      } else if (kind === 'pull') {
        var p = await DL.drive.pullSync(true);
        DL.toast(DL.L('Pull/Merge সম্পন্ন — যোগ: ' + p.added + ', আপডেট: ' + p.updated + ', Conflict: ' + p.conflicts, 'Pull/merge done — added: ' + p.added + ', updated: ' + p.updated + ', conflicts: ' + p.conflicts));
        await DL.refreshUsers(); await DL.refreshCusts();
      } else if (kind === 'backup') {
        var f = await DL.drive.dailyBackup();
        DL.toast(DL.L('Drive ব্যাকআপ সম্পন্ন: ' + f, 'Drive backup complete: ' + f));
      }
      await DL.log('drive.' + kind, kind);
      DL.refresh();
    } catch (e) { DL.toast(DL.L('Drive ব্যর্থ: ', 'Drive failed: ') + e.message, 'err'); DL.refresh(); }
  };
  DL._driveListBackups = async function () {
    var box = document.getElementById('driveBackups');
    if (!box) return;
    box.innerHTML = '<span class="spin"></span> ' + DL.L('তালিকা লোড হচ্ছে…', 'Loading list…');
    try {
      var files = await DL.drive.listBackups();
      if (!files.length) { box.innerHTML = '<div class="empty">' + DL.L('Backup ফোল্ডারে কোনো ব্যাকআপ নেই।', 'No backups in the Backup folder.') + '</div>'; return; }
      box.innerHTML = '<h4>' + DL.L('Drive ব্যাকআপসমূহ', 'Drive Backups') + '</h4><table><thead><tr><th>' + DL.L('ফাইল', 'File') + '</th><th>' + DL.L('তারিখ', 'Date') + '</th><th></th></tr></thead><tbody>' +
        files.map(function (f) {
          return '<tr><td style="font-family:monospace" class="small">' + DL.esc(f.name) + '</td><td>' + DL.d(f.modifiedTime) + '</td>' +
            '<td><button class="btn sm" onclick="DL._driveRestore(\'' + f.id + '\',\'' + DL.esc(f.name) + '\')">' + DL.L('Restore (Merge)', 'Restore (Merge)') + '</button></td></tr>';
        }).join('') + '</tbody></table>';
    } catch (e) { box.innerHTML = '<div class="small" style="color:var(--danger)">' + DL.esc(e.message) + '</div>'; }
  };
  DL._driveRestore = async function (fileId, name) {
    DL.confirmBox(DL.L('Drive ব্যাকআপ Restore করবেন?', 'Restore this Drive backup?'),
      DL.L('ফাইল: ' + name + ' — এই ব্যাকআপটি বর্তমান ডেটার সাথে Merge করা হবে (নতুনতম আপডেট জিতবে)।', 'File: ' + name + ' — it will be merged with current data (newest wins).'),
      async function () {
        try {
          var text = await DL.drive.downloadFile(fileId);
          var st = await DL.db.mergeBundle(JSON.parse(text));
          DL.toast(DL.L('Restore সম্পন্ন — যোগ: ' + st.added + ', আপডেট: ' + st.updated + ', Conflict: ' + st.conflicts, 'Restore done — added: ' + st.added + ', updated: ' + st.updated + ', conflicts: ' + st.conflicts));
          await DL.refreshUsers(); await DL.refreshCusts();
          DL.refresh();
        } catch (e) { DL.toast(DL.L('Restore ব্যর্থ: ', 'Restore failed: ') + e.message, 'err'); }
      }, DL.L('Restore করুন', 'Restore'));
  };
  DL._dangerReset = function () {
    if (DL.state.user.role !== 'owner') return DL.toast(DL.L('শুধু Owner পারে।', 'Owner only.'), 'err');
    DL.openModal({
      title: '⚠ ' + DL.L('সব ডেটা মুছবেন?', 'Delete ALL data?'),
      body: '<p class="small">' + DL.L('এটি স্থায়ী! সব কাস্টমার, ইনভয়েস, জব, হিসাব — সব মুছে যাবে। নিশ্চিত করতে নিচে DELETE লিখুন।', 'This is PERMANENT! All customers, invoices, jobs and accounts will be wiped. Type DELETE below to confirm.') + '</p>' +
        '<div class="field"><label>DELETE</label><input id="resetConfirmText" placeholder="DELETE"></div>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('সব মুছে ফেলুন', 'Wipe everything'), cls: 'danger', action: 'DL._doResetAll()' }
      ]
    });
  };
  DL._doResetAll = async function () {
    var v = (document.getElementById('resetConfirmText') || {}).value || '';
    if (v.trim().toUpperCase() !== 'DELETE') return DL.toast(DL.L('DELETE লিখতে হবে।', 'Type DELETE to confirm.'), 'err');
    await DL.db.wipeAll();
    DL.state.user = null;
    DL.closeModal();
    DL.toast(DL.L('সব ডেটা মোছা হয়েছে। নতুন সেটআপ শুরু হচ্ছে।', 'All data wiped. Starting fresh setup.'), 'warn');
    DL.showSetup(true);
  };
})(window);
