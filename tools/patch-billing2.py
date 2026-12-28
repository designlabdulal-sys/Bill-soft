#!/usr/bin/env python3
"""Patch 2 (user request): Advance payment at billing + auto due, professional extras:
line unit field, line discount %/amount, flat discount % mode, delivery address,
quick full/half advance buttons, receipt offer after advance."""
import sys
B = '/home/user/DesignLab/js/views/billing.js'
s = open(B, encoding='utf-8').read()

def slice_replace(src, start, end, repl):
    i = src.index(start); j = src.index(end, i)
    return src[:i] + repl + src[j:]

NEW_RECALC = r'''  DL._docRecalc = function () {
    var box = document.getElementById('totSub'); if (!box) return null;
    var items = DL.readItems();
    var flatRaw = U.toNum((document.getElementById('f_flatDiscount') || {}).value);
    var flatTypeEl = document.getElementById('f_flatDiscType');
    var flatType = flatTypeEl ? flatTypeEl.value : 'amount';
    var vatP = U.toNum((document.getElementById('f_vatPercent') || {}).value);
    var base = U.calcTotals(items, 0, vatP);
    var flatAmt = flatType === 'percent' ? U.round2(base.subtotal * Math.min(Math.max(flatRaw, 0), 100) / 100) : flatRaw;
    var t = U.calcTotals(items, flatAmt, vatP);
    document.getElementById('totSub').textContent = U.fmtMoney2(t.subtotal + t.itemDiscount);
    document.getElementById('totLineDisc').textContent = '− ' + U.fmtMoney2(t.itemDiscount + t.flatDiscount);
    document.getElementById('totVat').textContent = U.fmtMoney2(t.vat);
    document.getElementById('totGrand').textContent = '৳ ' + U.fmtMoney2(t.total);
    var advEl = document.getElementById('totAdvance'), dueEl = document.getElementById('totDue');
    if (advEl && dueEl) {
      var rowAdv = document.getElementById('rowAdvance');
      if (rowAdv && document.getElementById('f_advanceAmount')) { rowAdv.style.display = ''; var rd = document.getElementById('rowDue'); if (rd) rd.style.display = ''; }
      var existing = U.toNum((document.getElementById('f_existingPaid') || {}).value);
      var advNow = U.toNum((document.getElementById('f_advanceAmount') || {}).value);
      var totalPaid = U.round2(existing + advNow);
      var due = U.round2(Math.max(0, t.total - totalPaid));
      advEl.textContent = '৳ ' + U.fmtMoney2(totalPaid);
      dueEl.textContent = '৳ ' + U.fmtMoney2(due);
      dueEl.style.color = due > 0 ? 'var(--danger)' : 'var(--ok)';
      var hint = document.getElementById('advanceHint');
      if (hint) {
        if (t.total > 0 && totalPaid > t.total) hint.innerHTML = '<span style="color:var(--ok)">' + DL.L('অতিরিক্ত ', 'Extra ') + DL.money(U.round2(totalPaid - t.total)) + DL.L(' অগ্রিম হিসেবে জমা থাকবে।', ' will stay as advance credit.') + '</span>';
        else if (due > 0 && totalPaid > 0) hint.innerHTML = '<span style="color:var(--warn)">' + DL.L('বাকি থাকবে: ', 'Remaining due: ') + DL.money(due) + '</span>';
        else if (due > 0) hint.innerHTML = '<span class="muted">' + DL.L('জমা দিলে বাকি অটোমেটিক হিসাব হবে।', 'Enter advance to auto-calculate the remaining due.') + '</span>';
        else if (t.total > 0) hint.innerHTML = '<span style="color:var(--ok)">✓ ' + DL.L('সম্পূর্ণ পরিশোধ হবে।', 'Fully paid.') + '</span>';
        else hint.innerHTML = '';
      }
    }
    return t;
  };
  DL._advanceQuick = function (kind) {
    var t = DL._docRecalc(); if (!t) return;
    var existing = U.toNum((document.getElementById('f_existingPaid') || {}).value);
    var adv = document.getElementById('f_advanceAmount'); if (!adv) return;
    if (kind === 'full') adv.value = String(Math.max(0, U.round2(t.total - existing)));
    else if (kind === 'half') adv.value = String(Math.max(0, U.round2(t.total / 2 - existing)));
    DL._docRecalc();
  };
'''
NEW_TOTBOX = r'''  function totalsBoxHTML(flat, vatP) {
    return '<div class="totbox">' +
      '<div class="r"><span>' + DL.L('সাবটোটাল', 'Subtotal') + '</span><b id="totSub">0.00</b></div>' +
      '<div class="r"><span>' + DL.L('মোট ছাড়', 'Total Discount') + '</span><b id="totLineDisc">− 0.00</b></div>' +
      '<div class="r"><span>VAT</span><b id="totVat">0.00</b></div>' +
      '<div class="r grand"><span>' + DL.L('সর্বমোট', 'GRAND TOTAL') + '</span><b id="totGrand">৳ 0.00</b></div>' +
      '<div class="r" id="rowAdvance" style="display:none"><span>' + DL.L('জমা (Advance)', 'Advance Paid') + '</span><b id="totAdvance" style="color:var(--ok)">৳ 0.00</b></div>' +
      '<div class="r" id="rowDue" style="display:none"><span><b>' + DL.L('বাকি (Due)', 'Due') + '</b></span><b id="totDue">৳ 0.00</b></div></div>';
  }
'''
NEW_LINESYNC = r'''  DL._lineSyncFrom = function (el, source) {
    var row = el.closest('.item-block'); if (!row) return;
    var qEl = row.querySelector('.it-qty'), rEl = row.querySelector('.it-rate'), tEl = row.querySelector('.it-total'), dEl = row.querySelector('.it-disc');
    if (!qEl || !rEl || !tEl) return;
    var qtyRaw = String(qEl.value || '').trim();
    var qty = qtyRaw === '' ? 1 : U.toNum(qtyRaw);
    var discRaw = U.toNum(dEl ? dEl.value : 0);
    var discTypeEl = row.querySelector('.it-disc-type');
    var discType = discTypeEl ? discTypeEl.value : 'amount';
    var rate = U.toNum(rEl.value);
    var effDisc = discType === 'percent' ? U.round2(qty * rate * Math.min(Math.max(discRaw, 0), 100) / 100) : discRaw;
    if (source === 'total') {
      var total = U.toNum(tEl.value);
      if (qty <= 0) qty = 1;
      if (discType === 'percent') {
        var pct = Math.min(Math.max(discRaw, 0), 99.99);
        rate = U.round2(total / Math.max(qty * (1 - pct / 100), 0.01));
      } else {
        rate = U.round2((total + effDisc) / qty);
      }
      rEl.value = rate ? String(rate) : '';
    } else {
      if (rEl.value.trim() !== '' || qtyRaw !== '') {
        var line = Math.max(0, U.round2(qty * rate - effDisc));
        tEl.value = String(line);
      }
    }
    DL._docRecalc();
  };
'''
NEW_READ = r'''  DL.readItems = function () {
    var items = [];
    Array.prototype.forEach.call(document.querySelectorAll('#itemsBox .item-block'), function (row) {
      var name = row.querySelector('.it-name').value.trim();
      var descEl = row.querySelector('.it-desc');
      var desc = descEl ? descEl.value.trim() : '';
      var qtyRaw = String(row.querySelector('.it-qty').value || '').trim();
      var qty = qtyRaw === '' ? 1 : U.toNum(qtyRaw);
      var rate = U.toNum(row.querySelector('.it-rate').value);
      var disc = U.toNum(row.querySelector('.it-disc').value);
      var discTypeEl = row.querySelector('.it-disc-type');
      var discType = discTypeEl ? discTypeEl.value : 'amount';
      var totalRaw = String(row.querySelector('.it-total').value || '').trim();
      var unitEl = row.querySelector('.it-unit');
      var unit = unitEl ? unitEl.value.trim() : (row.getAttribute('data-unit') || '');
      if (!name) return;
      if (qtyRaw !== '' && qty <= 0) return;
      if (qty <= 0) qty = 1;
      if (rate <= 0 && totalRaw !== '') {
        if (discType === 'percent') {
          var pct = Math.min(Math.max(disc, 0), 99.99);
          rate = U.round2(U.toNum(totalRaw) / Math.max(qty * (1 - pct / 100), 0.01));
        } else {
          rate = U.round2((U.toNum(totalRaw) + disc) / qty);
        }
      }
      if (rate <= 0 && totalRaw === '') return;
      var item = {
        name: name, desc: desc, qty: qty, rate: U.round2(rate), discount: disc,
        productId: row.getAttribute('data-product') || '', cost: U.toNum(row.getAttribute('data-cost') || 0),
        unit: unit
      };
      if (discType === 'percent') item.discountType = 'percent';
      items.push(item);
    });
    return items;
  };
'''
FLAT_HELPER = r'''  DL.flatDiscountFieldHTML = function (preset) {
    preset = preset || {};
    var isPct = U.toNum(preset.flatDiscountPercent || 0) > 0;
    var val = isPct ? preset.flatDiscountPercent : (preset.flatDiscount || 0);
    return '<div class="field"><label>' + DL.L('সার্বিক ছাড়', 'Flat discount') + '</label><div class="rowflex" style="flex-wrap:nowrap;gap:6px"><input type="number" name="flatDiscount" id="f_flatDiscount" class="fin" step="any" min="0" value="' + DL.esc(val) + '" style="flex:1" oninput="DL._docRecalc()"><select name="flatDiscType" id="f_flatDiscType" style="width:92px;flex:none" onchange="DL._docRecalc()"><option value="amount"' + (isPct ? '' : ' selected') + '>৳ ' + DL.L('টাকা', 'Taka') + '</option><option value="percent"' + (isPct ? ' selected' : '') + '>%' + DL.L(' শতাংশ', ' Percent') + '</option></select></div></div>';
  };
'''
ADVANCE_HTML = r'''      '<h4 style="margin:18px 0 8px">' + DL.L('পেমেন্ট জমা (Advance)', 'Advance Payment') + '</h4>' +
      '<div class="form-grid">' +
      DL.field(DL.L('জমার টাকা (৳)', 'Advance amount ৳'), 'advanceAmount', { type: 'number', num: 1, placeholder: '0.00', oninput: 'DL._docRecalc()' }) +
      DL.selectField(DL.L('জমার মাধ্যম', 'Payment method'), 'advanceMethod', U.PAY_METHODS.map(function (m) { return { v: m, t: m }; }), U.PAY_METHODS[0]) +
      DL.field(DL.L('তারিখ', 'Date'), 'advanceDate', { type: 'date', value: preset.date ? U.dateOnly(preset.date) : U.todayStr() }) +
      DL.field(DL.L('রেফারেন্স / TxID', 'Reference / TxID'), 'advanceRef', { placeholder: 'bKash TxID...' }) +
      '</div>' +
      '<div class="rowflex mt8"><span class="small muted">' + DL.L('দ্রুত জমা:', 'Quick advance:') + '</span><button type="button" class="btn sm" onclick="DL._advanceQuick(\'full\')">' + DL.L('সম্পূর্ণ পরিশোধ', 'Full payment') + '</button><button type="button" class="btn sm" onclick="DL._advanceQuick(\'half\')">' + DL.L('অর্ধেক (৫০%)', 'Half (50%)') + '</button><span id="advanceHint" class="small"></span></div>' +
      (editing ? '<p class="tiny muted mt8">' + DL.L('ইতিমধ্যে জমা হয়েছে ', 'Already paid: ') + DL.money(existingPaidVal) + DL.L('। উপরে লিখলে সেটি অতিরিক্ত পেমেন্ট হিসেবে যোগ হবে (ঐচ্ছিক)।', '. Amount above will be added as an additional payment (optional).') + '</p>' : '<p class="tiny muted mt8">' + DL.L('জমার টাকা লিখলেই সর্বমোটের নিচে বাকি (Due) অটোমেটিক হিসাব হবে। জমা না দিলে খালি রাখুন।', 'Enter advance and the remaining due auto-calculates under the total. Leave blank if no advance.') + '</p>') +
'''

try:
    # --- core functions ---
    s = slice_replace(s, "  DL._lineSyncFrom = function (el, source) {", "  DL._itemPick = function (sel) {", NEW_LINESYNC)
    s = slice_replace(s, "  DL.readItems = function () {", "  DL._docRecalc = function () {", NEW_READ)
    s = slice_replace(s, "  DL._docRecalc = function () {", "  function totalsBoxHTML(flat, vatP) {", NEW_RECALC + "")
    s = slice_replace(s, "  function totalsBoxHTML(flat, vatP) {", "  function custOptions(customers, selectedId) {", NEW_TOTBOX)

    # --- item pick: set unit field too ---
    old_rate = "var r = row.querySelector('.it-rate'); if (r) r.value = opt.getAttribute('data-rate') || '';"
    assert old_rate in s
    s = s.replace(old_rate, old_rate + "\n      var uEl = row.querySelector('.it-unit'); if (uEl) uEl.value = opt.getAttribute('data-unit') || '';")

    # --- item desc row: add unit input ---
    old_desc = """'<div class="field mt8"><label class="tiny">' + DL.L('বিস্তারিত নোট (ঐচ্ছিক)', 'Details note (optional)') + '</label><input class="it-desc fin" placeholder="' + DL.L('সাইজ / রঙ / ফিনিশিং / বিশেষ নির্দেশনা...', 'Size / colour / finishing / special instruction...') + '" value="' + DL.esc(it.desc || '') + '"></div>' +"""
    new_desc = """'<div class="rowflex mt8" style="flex-wrap:nowrap;align-items:flex-end"><div class="field grow"><label class="tiny">' + DL.L('বিস্তারিত নোট (ঐচ্ছিক)', 'Details note (optional)') + '</label><input class="it-desc fin" placeholder="' + DL.L('সাইজ / রঙ / ফিনিশিং / বিশেষ নির্দেশনা...', 'Size / colour / finishing / special instruction...') + '" value="' + DL.esc(it.desc || '') + '"></div><div class="field" style="width:118px;flex:none"><label class="tiny">' + DL.L('একক', 'Unit') + '</label><input class="it-unit fin" placeholder="pc / set" value="' + DL.esc(it.unit || '') + '"></div></div>' +"""
    assert old_desc in s; s = s.replace(old_desc, new_desc)

    # --- line discount: amount/percent select ---
    old_disc = r"""'<div><label class="tiny">' + DL.L('ছাড় (৳)', 'Discount ৳') + '</label><input type="number" class="it-disc fin" step="any" min="0" value="' + DL.esc(it.discount == null ? 0 : it.discount) + '" oninput="DL._lineSyncFrom(this,\'calc\')"></div>' +"""
    new_disc = r"""'<div><label class="tiny">' + DL.L('ছাড়', 'Discount') + '</label><div class="rowflex" style="flex-wrap:nowrap;gap:5px"><input type="number" class="it-disc fin" step="any" min="0" value="' + DL.esc(it.discount == null ? 0 : it.discount) + '" oninput="DL._lineSyncFrom(this,\'calc\')" style="flex:1"><select class="it-disc-type fin" style="width:62px;flex:none;padding:9px 4px" onchange="DL._lineSyncFrom(this,'calc')"><option value="amount"' + (it.discountType === 'percent' ? '' : ' selected') + '>৳</option><option value="percent"' + (it.discountType === 'percent' ? ' selected' : '') + '>%</option></select></div></div>' +"""
    # fix onchange quoting: in JS source it must be \'calc\' like oninput
    new_disc = new_disc.replace("DL._lineSyncFrom(this,'calc')", r"DL._lineSyncFrom(this,\'calc\')")
    assert old_disc in s, "disc cell not found"; s = s.replace(old_disc, new_disc)

    # --- flat discount helper + field (both forms) ---
    anchor = "  /* ---------- Invoice form (new / edit) ---------- */"
    assert anchor in s; s = s.replace(anchor, FLAT_HELPER + anchor, 1)
    old_flat = "DL.field(DL.L('সার্বিক ছাড় (৳)', 'Flat discount ৳'), 'flatDiscount', { type: 'number', num: 1, value: preset.flatDiscount || 0 })"
    assert s.count(old_flat) == 2, s.count(old_flat)
    s = s.replace(old_flat, "DL.flatDiscountFieldHTML(preset)")
    old_vat = "DL.field('VAT (%)', 'vatPercent', { type: 'number', num: 1, value: preset.vatPercent != null ? preset.vatPercent : (DL.invCfg().vatPercent || 0) })"
    assert s.count(old_vat) == 2, s.count(old_vat)
    s = s.replace(old_vat, "DL.field('VAT (%)', 'vatPercent', { type: 'number', num: 1, oninput: 'DL._docRecalc()', value: preset.vatPercent != null ? preset.vatPercent : (DL.invCfg().vatPercent || 0) })")

    # --- calc in both save handlers: support flat % ---
    old_calc = "var t = U.calcTotals(items, v.flatDiscount, v.vatPercent);"
    assert s.count(old_calc) == 2, s.count(old_calc)
    s = s.replace(old_calc, "var _t0 = U.calcTotals(items, 0, v.vatPercent);\n    var _flatAmt = v.flatDiscType === 'percent' ? U.round2(_t0.subtotal * Math.min(Math.max(U.toNum(v.flatDiscount), 0), 100) / 100) : U.toNum(v.flatDiscount);\n    var t = U.calcTotals(items, _flatAmt, v.vatPercent);")
    old_rec = "rec.flatDiscount = t.flatDiscount; rec.vatPercent = U.toNum(v.vatPercent);"
    assert s.count(old_rec) == 2, s.count(old_rec)
    s = s.replace(old_rec, "rec.flatDiscount = t.flatDiscount; rec.flatDiscountPercent = v.flatDiscType === 'percent' ? U.toNum(v.flatDiscount) : 0; rec.vatPercent = U.toNum(v.vatPercent);")
    old_new = "items: items, flatDiscount: t.flatDiscount, vatPercent: U.toNum(v.vatPercent),"
    assert s.count(old_new) == 1
    s = s.replace(old_new, "items: items, flatDiscount: t.flatDiscount, flatDiscountPercent: v.flatDiscType === 'percent' ? U.toNum(v.flatDiscount) : 0, deliveryAddress: v.deliveryAddress || '', vatPercent: U.toNum(v.vatPercent),")
    old_editline = "rec.date = v.date; rec.dueDate = v.dueDate || ''; rec.notes = v.notes; rec.jobRef = v.jobRef || '';"
    assert s.count(old_editline) == 1
    s = s.replace(old_editline, old_editline + " rec.deliveryAddress = v.deliveryAddress || '';")

    # --- invoice form: existingPaid tracking ---
    old_var = "    var editing = null;"
    assert s.count(old_var) == 1
    s = s.replace(old_var, "    var editing = null;\n    var existingPaidVal = 0;")
    old_preset = "      preset = editing;"
    assert s.count(old_preset) == 1
    s = s.replace(old_preset, "      preset = editing;\n      existingPaidVal = U.invoicePaid(await DL.db.all('payments'), editing.id);")
    old_hidden = """'<form id="invForm"><input type="hidden" id="f_editId" value="' + DL.esc(editId || '') + '"><input type="hidden" id="f_quotationId" value="' + DL.esc(preset.quotationId || (fromQ ? fromQ.id : '')) + '">' +"""
    assert s.count(old_hidden) == 1
    s = s.replace(old_hidden, old_hidden + """\n      '<input type="hidden" id="f_existingPaid" value="' + existingPaidVal + '">' +""")

    # --- delivery address field (after jobRef in invoice form) ---
    old_job = "DL.field(DL.L('জব নম্বর (ঐচ্ছিক, যুক্ত করতে)', 'Job # (optional link)'), 'jobRef', { value: preset.jobRef || '', placeholder: 'JOB-2026-0001' }) +"
    assert s.count(old_job) == 1
    s = s.replace(old_job, old_job + "\n      DL.field(DL.L('ডেলিভারির ঠিকানা (ঐচ্ছিক)', 'Delivery address (optional)'), 'deliveryAddress', { value: preset.deliveryAddress || '', placeholder: DL.L('কাস্টমারের ঠিকানা থেকে আলাদা হলে লিখুন', 'If different from customer address') }) +")

    # --- advance payment section (invoice form, before buttons row) ---
    old_btns = """'<div class="rowflex mt16" style="justify-content:flex-end"><a class="btn" href="#/invoices">' + DL.L('বাতিল', 'Cancel') + '</a>' +"""
    assert s.count(old_btns) == 1
    s = s.replace(old_btns, ADVANCE_HTML + old_btns)

    # --- create advance payment on save + receipt offer ---
    old_save = "await DL.saveRecord('invoices', rec, !editId);"
    assert s.count(old_save) == 1
    adv_block = old_save + """
    var advancePayId = null;
    var _advAmt = U.round2(U.toNum(v.advanceAmount || 0));
    if (_advAmt > 0) {
      var _payNum = await DL.db.allocateNumber('payment', (DL.invCfg().paymentPrefix || 'PAY'), 'payments', 'number');
      var _pay = { number: _payNum, type: 'receive', invoiceId: rec.id, customerId: rec.customerId, customerName: rec.customerName, customerMobile: rec.customerMobile, amount: _advAmt, method: v.advanceMethod || U.PAY_METHODS[0], date: v.advanceDate || v.date, ref: v.advanceRef || '', note: DL.L('বিল তৈরির সময় জমা', 'Advance at billing') + ' (' + rec.number + ')', createdBy: DL.state.user.id, createdByName: DL.state.user.name };
      await DL.saveRecord('payments', _pay, true);
      advancePayId = _pay.id;
      await DL.log('payment.receive', _payNum + ' • ' + DL.money(_advAmt) + ' • ' + rec.customerName + ' (advance)');
    }"""
    s = s.replace(old_save, adv_block)
    si = s.index("DL._saveInvoice = async")
    ni = s.index("DL.navigate('#/invoices');", si)
    s = s[:ni] + "DL.navigate('#/invoices');\n    if (advancePayId) DL.confirmBox(DL.L('রিসিট প্রিন্ট করবেন?', 'Print receipt?'), DL.L('জমার টাকার রিসিট এখনই প্রিন্ট/PDF করতে পারেন।', 'You can print/PDF the advance receipt now.'), function () { DL.printReceipt(advancePayId); }, DL.L('প্রিন্ট করুন', 'Print'));" + s[ni+len("DL.navigate('#/invoices');"):]

    # --- doc: delivery address line ---
    old_doc = """(doc.customerAddress ? '<div class="meta" style="color:#333">' + DL.esc(doc.customerAddress) + '</div>' : '') +"""
    assert s.count(old_doc) == 1
    s = s.replace(old_doc, old_doc + """ (doc.deliveryAddress ? '<div class="meta" style="color:#333"><b>' + DL.L('ডেলিভারি ঠিকানা', 'Delivery address') + ':</b> ' + DL.esc(doc.deliveryAddress) + '</div>' : '') +""")
except Exception as e:
    print("PATCH2 FAILED:", e); sys.exit(1)

open(B, 'w', encoding='utf-8').write(s)
print("billing.js patch2 OK")
