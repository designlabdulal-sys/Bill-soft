/* Design Lab - Inventory & Stock + Suppliers + Purchases */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;
  var TAB = 'stock';

  DL.stockItemForm = function (it) {
    it = it || {};
    DL.openModal({
      title: it.id ? DL.L('স্টক আইটেম সম্পাদনা', 'Edit Stock Item') : DL.L('নতুন স্টক আইটেম', 'New Stock Item'),
      body: '<form id="stockForm"><div class="form-grid">' +
        DL.field(DL.L('নাম', 'Name'), 'name', { value: it.name || '', required: true, placeholder: DL.L('যেমন: A4 অফসেট পেপার 80gsm', 'e.g. A4 Offset Paper 80gsm'), full: true }) +
        DL.selectField(DL.L('ক্যাটাগরি', 'Category'), 'category', ['Paper (কাগজ)', 'Raw Material (কাঁচামাল)', 'Product (পণ্য)', 'Packaging (প্যাকেজিং)', 'Other'].map(function (c) { return { v: c, t: c }; }), it.category || 'Paper (কাগজ)') +
        DL.field(DL.L('একক', 'Unit'), 'unit', { value: it.unit || 'ream', placeholder: 'ream / kg / pc' }) +
        DL.field(DL.L('বর্তমান পরিমাণ', 'Current qty'), 'qty', { type: 'number', num: 1, value: it.qty == null ? 0 : it.qty }) +
        DL.field(DL.L('কম স্টক সতর্কতা (Low level)', 'Low-stock alert level'), 'lowLevel', { type: 'number', num: 1, value: it.lowLevel == null ? 10 : it.lowLevel }) +
        DL.field(DL.L('একক খরচ (৳)', 'Unit cost ৳'), 'cost', { type: 'number', num: 1, value: it.cost || 0 }) +
        '</div><input type="hidden" name="id" value="' + DL.esc(it.id || '') + '"></form>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('সংরক্ষণ করুন', 'Save'), cls: 'primary', action: 'DL._saveStockItem()' }
      ]
    });
  };
  DL._saveStockItem = async function () {
    if (!DL.require('inventory.manage')) return;
    var v = DL.formVals(document.getElementById('stockForm'));
    if (!v.name) return DL.toast(DL.L('নাম আবশ্যক।', 'Name is required.'), 'err');
    var isNew = !v.id;
    var rec = isNew ? {} : await DL.db.get('inventory', v.id);
    rec.name = v.name; rec.category = v.category; rec.unit = v.unit;
    rec.qty = U.toNum(v.qty); rec.lowLevel = U.toNum(v.lowLevel); rec.cost = U.toNum(v.cost);
    await DL.saveRecord('inventory', rec, isNew);
    DL.closeModal();
    DL.toast(DL.L('স্টক আইটেম সংরক্ষিত।', 'Stock item saved.'));
    DL.refresh();
  };
  DL.stockMoveForm = function (itemId, forcedType) {
    DL.db.all('inventory').then(function (items) {
      var opts = items.map(function (i) { return '<option value="' + i.id + '"' + (i.id === itemId ? ' selected' : '') + '>' + DL.esc(i.name) + ' (' + i.qty + ' ' + DL.esc(i.unit || '') + ')</option>'; }).join('');
      DL.openModal({
        title: DL.L('স্টক লেনদেন', 'Stock Transaction'),
        body: '<form id="moveForm"><div class="form-grid">' +
          '<div class="field full"><label class="req">' + DL.L('আইটেম', 'Item') + '</label><select name="itemId" id="f_itemId" required>' + opts + '</select></div>' +
          DL.selectField(DL.L('ধরন', 'Type'), 'type', [{ v: 'in', t: DL.L('স্টক ইন (+)', 'Stock In (+)') }, { v: 'out', t: DL.L('স্টক আউট (−)', 'Stock Out (−)') }, { v: 'adjust', t: DL.L('সমন্বয় (সরাসরি সেট)', 'Adjustment (set qty)') }], forcedType || 'in', { required: true }) +
          DL.field(DL.L('পরিমাণ', 'Quantity'), 'qty', { type: 'number', num: 1, required: true, value: 1 }) +
          DL.field(DL.L('তারিখ', 'Date'), 'date', { type: 'date', value: U.todayStr(), required: true }) +
          DL.field(DL.L('রেফারেন্স', 'Reference'), 'ref', { placeholder: 'JOB-2026-0001 / PO...' }) +
          DL.field(DL.L('নোট', 'Note'), 'note', {}) +
          '</div></form>',
        buttons: [
          { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
          { text: DL.L('সংরক্ষণ করুন', 'Save'), cls: 'primary', action: 'DL._saveStockMove()' }
        ]
      });
    });
  };
  DL._saveStockMove = async function () {
    if (!DL.require('inventory.manage')) return;
    var v = DL.formVals(document.getElementById('moveForm'));
    var item = await DL.db.get('inventory', v.itemId);
    if (!item) return DL.toast(DL.L('আইটেম পাওয়া যায়নি', 'Item not found'), 'err');
    var before = U.toNum(item.qty);
    var after = U.stockApply(before, v.type, U.toNum(v.qty));
    if (v.type === 'out' && after < 0) return DL.toast(DL.L('স্টকে পর্যাপ্ত নেই! বর্তমান: ' + before, 'Insufficient stock! Current: ' + before), 'err');
    item.qty = after;
    await DL.saveRecord('inventory', item, false);
    var mv = U.stampNew({ itemId: item.id, itemName: item.name, type: v.type, qty: U.toNum(v.qty), before: before, after: after, date: v.date, ref: v.ref || '', note: v.note || '', createdBy: DL.state.user.id, createdByName: DL.state.user.name });
    await DL.saveRecord('stockMoves', mv, true);
    DL.closeModal();
    DL.toast(DL.L('স্টক আপডেট: ' + item.name + ' → ' + after, 'Stock updated: ' + item.name + ' → ' + after));
    DL.refresh();
  };
  DL.deleteStockItem = function (id) {
    if (!DL.require('inventory.manage')) return;
    DL.confirmBox(DL.L('স্টক আইটেম মুছবেন?', 'Delete stock item?'), DL.L('আইটেমটি মুছে ফেলা হবে (মুভমেন্ট হিস্টরি থাকবে)।', 'The item will be deleted (movement history is kept).'), async function () {
      await DL.deleteRecord('inventory', id);
      DL.refresh();
    });
  };
  /* Suppliers + purchases */
  DL.supplierForm = function (s) {
    s = s || {};
    DL.openModal({
      title: s.id ? DL.L('সাপ্লায়ার সম্পাদনা', 'Edit Supplier') : DL.L('নতুন সাপ্লায়ার', 'New Supplier'),
      body: '<form id="supForm"><div class="form-grid">' +
        DL.field(DL.L('নাম / প্রতিষ্ঠান', 'Name / Company'), 'name', { value: s.name || '', required: true }) +
        DL.field(DL.L('মোবাইল', 'Mobile'), 'mobile', { value: s.mobile || '' }) +
        DL.field(DL.L('ইমেইল', 'Email'), 'email', { type: 'email', value: s.email || '' }) +
        DL.areaField(DL.L('ঠিকানা', 'Address'), 'address', s.address || '', { full: true, rows: 2 }) +
        '</div><input type="hidden" name="id" value="' + DL.esc(s.id || '') + '"></form>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('সংরক্ষণ করুন', 'Save'), cls: 'primary', action: 'DL._saveSupplier()' }
      ]
    });
  };
  DL._saveSupplier = async function () {
    if (!DL.require('inventory.manage')) return;
    var v = DL.formVals(document.getElementById('supForm'));
    if (!v.name) return DL.toast(DL.L('নাম আবশ্যক।', 'Name is required.'), 'err');
    var isNew = !v.id;
    var rec = isNew ? {} : await DL.db.get('suppliers', v.id);
    Object.assign(rec, { name: v.name, mobile: v.mobile, email: v.email, address: v.address });
    await DL.saveRecord('suppliers', rec, isNew);
    DL.closeModal(); DL.refresh();
  };
  DL.purchaseForm = async function () {
    var items = await DL.db.all('inventory');
    var sups = await DL.db.all('suppliers');
    DL.openModal({
      title: DL.L('নতুন ক্রয় (Purchase)', 'New Purchase'),
      body: '<form id="purForm"><div class="form-grid">' +
        '<div class="field"><label>' + DL.L('সাপ্লায়ার', 'Supplier') + '</label><select name="supplierId" id="f_supplierId">' + sups.map(function (s2) { return '<option value="' + s2.id + '">' + DL.esc(s2.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label class="req">' + DL.L('আইটেম', 'Item') + '</label><select name="itemId" id="f_itemId" required>' + items.map(function (i) { return '<option value="' + i.id + '">' + DL.esc(i.name) + '</option>'; }).join('') + '</select></div>' +
        DL.field(DL.L('পরিমাণ', 'Quantity'), 'qty', { type: 'number', num: 1, required: true, value: 1 }) +
        DL.field(DL.L('একক খরচ (৳)', 'Unit cost ৳'), 'cost', { type: 'number', num: 1, required: true, value: 0 }) +
        DL.field(DL.L('তারিখ', 'Date'), 'date', { type: 'date', value: U.todayStr(), required: true }) +
        DL.selectField(DL.L('পেমেন্ট স্ট্যাটাস', 'Payment'), 'paidStatus', [{ v: 'paid', t: DL.L('পরিশোধিত', 'Paid') }, { v: 'due', t: DL.L('বাকি', 'Due') }], 'paid') +
        '</div></form>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('ক্রয় সংরক্ষণ করুন', 'Save Purchase'), cls: 'primary', action: 'DL._savePurchase()' }
      ]
    });
  };
  DL._savePurchase = async function () {
    if (!DL.require('inventory.manage')) return;
    var v = DL.formVals(document.getElementById('purForm'));
    var item = await DL.db.get('inventory', v.itemId);
    var sup = await DL.db.get('suppliers', v.supplierId);
    if (!item) return DL.toast(DL.L('আইটেম নির্বাচন করুন', 'Select an item'), 'err');
    var qty = U.toNum(v.qty), cost = U.toNum(v.cost);
    var rec = {
      supplierId: v.supplierId || '', supplierName: sup ? sup.name : '', itemId: item.id, itemName: item.name,
      qty: qty, cost: cost, total: U.round2(qty * cost), date: v.date, paidStatus: v.paidStatus,
      createdBy: DL.state.user.id
    };
    await DL.saveRecord('purchases', rec, true);
    item.qty = U.stockApply(item.qty, 'in', qty);
    if (cost > 0) item.cost = cost;
    await DL.saveRecord('inventory', item, false);
    var mv = U.stampNew({ itemId: item.id, itemName: item.name, type: 'in', qty: qty, after: item.qty, date: v.date, ref: 'Purchase', note: (rec.supplierName || '') + ' • ' + DL.money(rec.total), createdBy: DL.state.user.id });
    await DL.db.put('stockMoves', mv); await DL.db.enqueueSync('stockMoves', mv.id, 'create');
    // paid purchases also hit cash book as expense if marked paid
    if (v.paidStatus === 'paid' && rec.total > 0) {
      var tx = U.stampNew({ type: 'expense', category: 'Paper & Materials (কাগজ ও ম্যাটেরিয়াল)', amount: rec.total, date: v.date, method: U.PAY_METHODS[0], note: DL.L('ক্রয়: ', 'Purchase: ') + item.name + ' (' + (rec.supplierName || '') + ')', createdBy: DL.state.user.id, createdByName: DL.state.user.name });
      await DL.saveRecord('transactions', tx, true);
    }
    DL.closeModal();
    DL.toast(DL.L('ক্রয় সংরক্ষিত ও স্টক আপডেট হয়েছে।', 'Purchase saved, stock updated.'));
    DL.refresh();
  };

  DL.views.inventory = async function (el) {
    var items = (await DL.db.all('inventory')).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var moves = (await DL.db.all('stockMoves')).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    var sups = await DL.db.all('suppliers');
    var purs = (await DL.db.all('purchases')).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    var low = items.filter(function (i) { return U.toNum(i.qty) <= U.toNum(i.lowLevel || 0); });
    var stockValue = U.round2(items.reduce(function (s, i) { return s + U.toNum(i.qty) * U.toNum(i.cost || 0); }, 0));
    var tab = DL._invTab || 'stock';
    function tabBtn(k, bn, en) { return '<button class="tab' + (tab === k ? ' active' : '') + '" onclick="DL._invTab=\'' + k + '\';DL.refresh()">' + DL.L(bn, en) + '</button>'; }

    var body = '';
    if (tab === 'stock') {
      body = (items.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('আইটেম', 'Item') + '</th><th>' + DL.L('ক্যাটাগরি', 'Category') + '</th><th class="right">' + DL.L('পরিমাণ', 'Qty') + '</th><th class="right">' + DL.L('খরচ একক', 'Unit Cost') + '</th><th class="right">' + DL.L('মূল্য', 'Value') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' +
        items.map(function (i) {
          var isLow = U.toNum(i.qty) <= U.toNum(i.lowLevel || 0);
          return '<tr><td><b>' + DL.esc(i.name) + '</b></td><td>' + DL.esc(i.category || '') + '</td><td class="right">' + i.qty + ' ' + DL.esc(i.unit || '') + '</td><td class="right">' + DL.money(i.cost || 0) + '</td><td class="right">' + DL.money(U.round2(U.toNum(i.qty) * U.toNum(i.cost || 0))) + '</td>' +
            '<td>' + (isLow ? '<span class="bdg warn">' + DL.L('কম স্টক', 'Low') + '</span>' : '<span class="bdg ok">' + DL.L('ঠিক আছে', 'OK') + '</span>') + '</td>' +
            '<td class="row-actions">' + (DL.can('inventory.manage') ?
              '<button class="btn sm" onclick="DL.stockMoveForm(\'' + i.id + '\',\'in\')">' + DL.L('ইন', 'In +') + '</button>' +
              '<button class="btn sm" onclick="DL.stockMoveForm(\'' + i.id + '\',\'out\')">' + DL.L('আউট', 'Out −') + '</button>' +
              '<button class="btn sm" onclick="DL.stockAdjust(\'' + i.id + '\')">' + DL.L('সমন্বয়', 'Adjust') + '</button>' +
              '<button class="btn sm" onclick="DL.stockItemFormById(\'' + i.id + '\')">' + DL.L('সম্পাদনা', 'Edit') + '</button>' +
              '<button class="btn sm danger" onclick="DL.deleteStockItem(\'' + i.id + '\')">✕</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="empty"><div class="big">' + DL.L('কোনো স্টক আইটেম নেই', 'No stock items') + '</div><p class="small">' + DL.L('কাগজ ও কাঁচামাল যোগ করুন।', 'Add paper and raw materials.') + '</p></div>');
    } else if (tab === 'moves') {
      body = moves.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('আইটেম', 'Item') + '</th><th>' + DL.L('ধরন', 'Type') + '</th><th class="right">' + DL.L('পরিমাণ', 'Qty') + '</th><th class="right">' + DL.L('পরে', 'After') + '</th><th>' + DL.L('রেফারেন্স/নোট', 'Ref/Note') + '</th></tr></thead><tbody>' +
        moves.slice(0, 60).map(function (m) {
          var t = m.type === 'in' ? '<span class="bdg ok">IN +</span>' : m.type === 'out' ? '<span class="bdg danger">OUT −</span>' : '<span class="bdg warn">SET</span>';
          return '<tr><td>' + DL.d(m.date) + '</td><td>' + DL.esc(m.itemName || '') + '</td><td>' + t + '</td><td class="right">' + m.qty + '</td><td class="right">' + (m.after != null ? m.after : '') + '</td><td>' + DL.esc(m.ref || '') + ' ' + DL.esc(m.note || '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty">' + DL.L('মুভমেন্ট নেই', 'No movements') + '</div>';
    } else if (tab === 'suppliers') {
      body = (DL.can('inventory.manage') ? '<button class="btn primary mb16" onclick="DL.supplierForm(null)">+ ' + DL.L('নতুন সাপ্লায়ার', 'New Supplier') + '</button>' : '') +
        (sups.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('নাম', 'Name') + '</th><th>' + DL.L('মোবাইল', 'Mobile') + '</th><th>' + DL.L('ঠিকানা', 'Address') + '</th><th></th></tr></thead><tbody>' +
          sups.map(function (s2) { return '<tr><td><b>' + DL.esc(s2.name) + '</b></td><td>' + DL.esc(s2.mobile || '') + '</td><td>' + DL.esc(s2.address || '') + '</td><td><button class="btn sm" onclick="DL.supplierFormById(\'' + s2.id + '\')">' + DL.L('সম্পাদনা', 'Edit') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">' + DL.L('সাপ্লায়ার নেই', 'No suppliers') + '</div>');
    } else {
      body = (DL.can('inventory.manage') ? '<button class="btn primary mb16" onclick="DL.purchaseForm()">' + DL.L('নতুন ক্রয়', 'New Purchase') + '</button>' : '') +
        (purs.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('সাপ্লায়ার', 'Supplier') + '</th><th>' + DL.L('আইটেম', 'Item') + '</th><th class="right">' + DL.L('পরিমাণ', 'Qty') + '</th><th class="right">' + DL.L('মোট', 'Total') + '</th><th>' + DL.L('পেমেন্ট', 'Payment') + '</th></tr></thead><tbody>' +
          purs.map(function (p) { return '<tr><td>' + DL.d(p.date) + '</td><td>' + DL.esc(p.supplierName || '') + '</td><td>' + DL.esc(p.itemName || '') + '</td><td class="right">' + p.qty + '</td><td class="right">' + DL.money(p.total) + '</td><td>' + (p.paidStatus === 'paid' ? '<span class="bdg ok">' + DL.L('পরিশোধিত', 'Paid') + '</span>' : '<span class="bdg warn">' + DL.L('বাকি', 'Due') + '</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">' + DL.L('ক্রয় রেকর্ড নেই', 'No purchases') + '</div>');
    }

    el.innerHTML = '<div class="rowflex mb16"><h2 style="margin:0" class="grow">' + DL.L('ইনভেন্টরি ও স্টক', 'Inventory & Stock') + '</h2>' +
      (DL.can('inventory.manage') ? '<button class="btn" onclick="DL.stockMoveForm(null,\'in\')">' + DL.L('স্টক ইন/আউট', 'Stock In/Out') + '</button><button class="btn primary" onclick="DL.stockItemForm(null)">+ ' + DL.L('নতুন আইটেম', 'New Item') + '</button>' : '') + '</div>' +
      '<div class="stat-grid">' +
      '<div class="stat"><div class="lbl">' + DL.L('মোট আইটেম', 'Items') + '</div><div class="val">' + items.length + '</div></div>' +
      '<div class="stat"><div class="lbl">' + DL.L('স্টকের মূল্য', 'Stock Value') + '</div><div class="val">' + DL.money(stockValue) + '</div></div>' +
      '<div class="stat"><div class="lbl">' + DL.L('কম স্টক সতর্কতা', 'Low Stock Alerts') + '</div><div class="val amber">' + low.length + '</div>' + (low.length ? '<div class="sub">' + low.map(function (i) { return DL.esc(i.name); }).slice(0, 3).join(', ') + '</div>' : '') + '</div>' +
      '</div>' +
      '<div class="tabs">' + tabBtn('stock', 'স্টক', 'Stock') + tabBtn('moves', 'মুভমেন্ট ইতিহাস', 'Movements') + tabBtn('suppliers', 'সাপ্লায়ার', 'Suppliers') + tabBtn('purchases', 'ক্রয়', 'Purchases') + '</div>' +
      '<div class="panel">' + body + '</div>';
  };
  DL.stockItemFormById = async function (id) { if (DL.require('inventory.manage')) DL.stockItemForm(await DL.db.get('inventory', id)); };
  DL.supplierFormById = async function (id) { if (DL.require('inventory.manage')) DL.supplierForm(await DL.db.get('suppliers', id)); };
  DL.stockAdjust = function (id) { DL.stockMoveForm(id, 'adjust'); };
})(window);
