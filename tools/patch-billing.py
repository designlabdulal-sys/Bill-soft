#!/usr/bin/env python3
"""Patch billing.js + app.css:
1) Inline (auto-create) customer on invoice/quotation forms.
2) Item editor: description field, qty, unit price, editable line total with auto unit-price derivation.
"""
import sys

B = '/home/user/DesignLab/js/views/billing.js'
C = '/home/user/DesignLab/css/app.css'
s = open(B, encoding='utf-8').read()
css = open(C, encoding='utf-8').read()

def slice_replace(src, start, end, repl):
    i = src.index(start); j = src.index(end, i)
    return src[:i] + repl + src[j:]

NEW_ITEMROW = r'''  DL.itemRowHTML = function (it, products) {
    it = it || { name: '', desc: '', qty: '', rate: '', discount: 0, unit: '' };
    var opts = '<option value="">— ' + DL.L('পণ্য থেকে বাছাই (ঐচ্ছিক)', 'Pick from products (optional)') + ' —</option>' +
      (products || []).filter(function (p) { return p.active !== false; }).map(function (p) {
        return '<option value="' + p.id + '" data-name="' + DL.esc(p.name) + '" data-rate="' + p.rate + '" data-cost="' + (p.cost || 0) + '" data-unit="' + DL.esc(p.unit || '') + '" data-desc="' + DL.esc(p.desc || '') + '"' + (it.productId === p.id ? ' selected' : '') + '>' + DL.esc(p.name) + ' (' + DL.money(p.rate) + ')</option>';
      }).join('') + '<option value="custom">' + DL.L('কাস্টম আইটেম (নিজে লিখুন)', 'Custom item (type below)') + '</option>';
    var baseQty = it.qty == null || it.qty === '' ? 1 : U.toNum(it.qty);
    var gross = U.round2(baseQty * U.toNum(it.rate || 0));
    var netDisc = Math.min(U.toNum(it.discount || 0), gross);
    var lineTotal = (it.rate != null && it.rate !== '') ? String(U.round2(gross - netDisc)) : '';
    return '<div class="item-block"' + (it.productId ? ' data-product="' + it.productId + '" data-cost="' + (it.cost || 0) + '" data-unit="' + DL.esc(it.unit || '') + '"' : '') + '>' +
      '<div class="field"><label class="tiny">' + DL.L('পণ্য বাছাই (ঐচ্ছিক)', 'Pick product (optional)') + '</label><select class="it-prod" onchange="DL._itemPick(this)">' + opts + '</select></div>' +
      '<div class="field mt8"><label class="tiny">' + DL.L('বিবরণ (Description)', 'Description') + '</label><input class="it-name fin" placeholder="' + DL.L('যেমন: বিজনেস কার্ড 300gsm, ম্যাট লেমিনেশনসহ 500 পিস', 'e.g. Business Card 300gsm, matte lamination, 500 pcs') + '" value="' + DL.esc(it.name || '') + '"></div>' +
      '<div class="field mt8"><label class="tiny">' + DL.L('বিস্তারিত নোট (ঐচ্ছিক)', 'Details note (optional)') + '</label><input class="it-desc fin" placeholder="' + DL.L('সাইজ / রঙ / ফিনিশিং / বিশেষ নির্দেশনা...', 'Size / colour / finishing / special instruction...') + '" value="' + DL.esc(it.desc || '') + '"></div>' +
      '<div class="item-nums">' +
      '<div><label class="tiny">' + DL.L('পরিমাণ', 'Quantity') + '</label><input type="number" class="it-qty fin" step="any" min="0" value="' + DL.esc(it.qty == null ? '' : it.qty) + '" placeholder="1" oninput="DL._lineSyncFrom(this,\'calc\')"></div>' +
      '<div><label class="tiny">' + DL.L('একক মূল্য (৳)', 'Unit price ৳') + '</label><input type="number" class="it-rate fin" step="any" min="0" value="' + DL.esc(it.rate == null ? '' : it.rate) + '" placeholder="0.00" oninput="DL._lineSyncFrom(this,\'calc\')"></div>' +
      '<div><label class="tiny">' + DL.L('মোট মূল্য (৳)', 'Total price ৳') + '</label><input type="number" class="it-total fin" step="any" min="0" value="' + DL.esc(lineTotal) + '" placeholder="0.00" oninput="DL._lineSyncFrom(this,\'total\')"></div>' +
      '<div><label class="tiny">' + DL.L('ছাড় (৳)', 'Discount ৳') + '</label><input type="number" class="it-disc fin" step="any" min="0" value="' + DL.esc(it.discount == null ? 0 : it.discount) + '" oninput="DL._lineSyncFrom(this,\'calc\')"></div>' +
      '<button type="button" class="btn sm danger" onclick="DL._removeItem(this)">✕</button>' +
      '</div><div class="tiny muted mt8">' + DL.L('টিপ: মোট মূল্য লিখলেই একক মূল্য অটোমেটিক সেট হবে (মোট ÷ পরিমাণ)।', 'Tip: typing the total price auto-sets the unit price (total / quantity).') + '</div></div>';
  };
'''
NEW_PICK = r'''  DL._lineSyncFrom = function (el, source) {
    var row = el.closest('.item-block'); if (!row) return;
    var qEl = row.querySelector('.it-qty'), rEl = row.querySelector('.it-rate'), tEl = row.querySelector('.it-total'), dEl = row.querySelector('.it-disc');
    if (!qEl || !rEl || !tEl) return;
    var qtyRaw = String(qEl.value || '').trim();
    var qty = qtyRaw === '' ? 1 : U.toNum(qtyRaw);
    var disc = U.toNum(dEl ? dEl.value : 0);
    if (source === 'total') {
      var total = U.toNum(tEl.value);
      if (qty <= 0) qty = 1;
      var rate = U.round2((total + disc) / qty);
      rEl.value = rate ? String(rate) : '';
    } else {
      if (rEl.value.trim() !== '' || qtyRaw !== '') {
        var line = Math.max(0, U.round2(qty * U.toNum(rEl.value) - disc));
        tEl.value = String(line);
      }
    }
    DL._docRecalc();
  };
  DL._itemPick = function (sel) {
    var row = sel.closest('.item-block'); if (!row) return;
    var opt = sel.options[sel.selectedIndex];
    if (sel.value && sel.value !== 'custom' && opt) {
      row.querySelector('.it-name').value = opt.getAttribute('data-name') || '';
      var desc = opt.getAttribute('data-desc') || '';
      var dEl = row.querySelector('.it-desc');
      if (desc && dEl && !dEl.value.trim()) dEl.value = desc;
      var r = row.querySelector('.it-rate'); if (r) r.value = opt.getAttribute('data-rate') || '';
      row.setAttribute('data-product', sel.value); row.setAttribute('data-cost', opt.getAttribute('data-cost') || 0); row.setAttribute('data-unit', opt.getAttribute('data-unit') || '');
    } else { row.removeAttribute('data-product'); }
    DL._lineSyncFrom(sel, 'calc');
  };
  DL._removeItem = function (btn) { var row = btn.closest('.item-block'); if (row) row.remove(); DL._docRecalc(); };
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
      var totalRaw = String(row.querySelector('.it-total').value || '').trim();
      if (!name) return;
      if (qtyRaw !== '' && qty <= 0) return;
      if (qty <= 0) qty = 1;
      if (rate <= 0 && totalRaw !== '') rate = U.round2((U.toNum(totalRaw) + disc) / qty);
      if (rate <= 0 && totalRaw === '') return;
      items.push({
        name: name, desc: desc, qty: qty, rate: U.round2(rate), discount: disc,
        productId: row.getAttribute('data-product') || '', cost: U.toNum(row.getAttribute('data-cost') || 0),
        unit: row.getAttribute('data-unit') || ''
      });
    });
    return items;
  };
'''
HELPERS = r'''  /* ---------- Inline customer (auto-create on bill save) ---------- */
  DL.customerFieldsHTML = function (cust) {
    cust = cust || {};
    var list = (DL._custCache || []).map(function (c) { return '<option value="' + DL.esc(c.name) + '">'; }).join('');
    return '<input name="customerName" id="f_customerName" class="fin" list="custList" autocomplete="off" placeholder="' + DL.L('কাস্টমারের নাম লিখুন বা তালিকা থেকে বাছাই করুন', 'Type customer name or pick from list') + '" value="' + DL.esc(cust.name || '') + '" onchange="DL._custNamePick(this)" oninput="DL._custNameInput(this)">' +
      '<datalist id="custList">' + list + '</datalist>' +
      '<input type="hidden" name="customerId" id="f_customerId" value="' + DL.esc(cust.id || '') + '">';
  };
  DL._custNamePick = function (input) {
    var customers = DL._custCache || [];
    var c = customers.filter(function (x) { return x.name === (input.value || '').trim(); })[0];
    var hid = document.getElementById('f_customerId');
    var mob = document.getElementById('f_customerMobile');
    var adr = document.getElementById('f_customerAddress');
    if (c) { if (hid) hid.value = c.id; if (mob) mob.value = c.mobile || ''; if (adr) adr.value = c.address || ''; }
  };
  DL._custNameInput = function (input) {
    var hid = document.getElementById('f_customerId');
    if (!hid || !hid.value) return;
    var customers = DL._custCache || [];
    var c = customers.filter(function (x) { return x.id === hid.value; })[0];
    if (c && c.name !== (input.value || '').trim()) hid.value = '';
  };
  DL.resolveCustomer = async function (v) {
    var name = String(v.customerName || '').trim();
    var mobile = String(v.customerMobile || '').trim();
    var address = String(v.customerAddress || '').trim();
    if (!name) { DL.toast(DL.L('কাস্টমারের নাম লিখুন।', 'Enter the customer name.'), 'err'); return null; }
    var customers = await DL.refreshCusts();
    var byId = v.customerId ? customers.filter(function (c) { return c.id === v.customerId; })[0] : null;
    if (byId && byId.name === name) {
      if ((mobile && mobile !== (byId.mobile || '')) || (address && address !== (byId.address || ''))) {
        var upd = Object.assign({}, byId);
        if (mobile) upd.mobile = mobile;
        if (address) upd.address = address;
        await DL.saveRecord('customers', upd, false);
        await DL.refreshCusts();
        return upd;
      }
      return byId;
    }
    var dup = customers.filter(function (c) { return c.name === name && (!mobile || !c.mobile || c.mobile === mobile); })[0];
    if (dup) return dup;
    var rec = U.stampNew({ name: name, mobile: mobile, email: '', company: '', address: address, notes: '', createdBy: DL.state.user ? DL.state.user.id : '' });
    await DL.saveRecord('customers', rec, true);
    await DL.refreshCusts();
    await DL.log('customer.auto-create', name + (mobile ? ' • ' + mobile : ''));
    var out = Object.assign({}, rec); out._justCreated = true;
    return out;
  };
'''
NEW_CUSTBLOCK = r'''<div class="field full"><label class="req">' + DL.L('কাস্টমার (নাম লিখুন বা তালিকা থেকে বাছাই)', 'Customer (type name or pick from list)') + '</label>' + DL.customerFieldsHTML(presetCustomer) + '<div class="tiny muted mt8">' + DL.L('টিপ: নতুন নাম লিখলে বিল সেভ করার সময় কাস্টমার অটোমেটিক তৈরি হয়ে যাবে। তালিকা থেকে বাছাই করলে মোবাইল/ঠিকানা অটোমেটিক বসবে।', 'Tip: a typed new name auto-creates the customer when the bill is saved. Picking from the list auto-fills mobile/address.') + '</div></div>' +
      '<div class="field"><label>' + DL.L('কাস্টমারের মোবাইল', 'Customer mobile') + '</label><input name="customerMobile" id="f_customerMobile" class="fin" value="' + DL.esc(presetCustomer.mobile || '') + '" placeholder="01XXXXXXXXX"></div>' +
      '<div class="field"><label>' + DL.L('কাস্টমারের ঠিকানা', 'Customer address') + '</label><input name="customerAddress" id="f_customerAddress" class="fin" value="' + DL.esc(presetCustomer.address || '') + '"></div>' +
      '''

try:
    s = slice_replace(s, "  DL.itemRowHTML = function (it, products) {", "  DL._itemPick = function (sel) {", NEW_ITEMROW)
    s = slice_replace(s, "  DL._itemPick = function (sel) {", "  DL._addItem = function () {", NEW_PICK)
    s = slice_replace(s, "  DL.readItems = function () {", "  DL._docRecalc = function () {", NEW_READ)
    anchor = "  /* ---------- Invoice form (new / edit) ---------- */"
    assert anchor in s; s = s.replace(anchor, HELPERS + anchor, 1)

    start_m = "<div class=\"field\"><label class=\"req\">' + DL.L('কাস্টমার', 'Customer')"
    end_m = "DL.field(DL.L('তারিখ', 'Date'), 'date', { type: 'date', value: preset.date"
    n = 0
    while start_m in s:
        i = s.index(start_m); j = s.index(end_m, i)
        s = s[:i] + NEW_CUSTBLOCK + s[j:]; n += 1
    assert n == 2, n

    old_anchor = "if (DL._presetCustomerId) { preset.customerId = DL._presetCustomerId; DL._presetCustomerId = null; }"
    assert old_anchor in s
    s = s.replace(old_anchor, old_anchor + "\n    var presetCustomer = { id: preset.customerId || '', name: preset.customerName || '', mobile: preset.customerMobile || '', address: preset.customerAddress || '' };\n    var _pcFound = customers.filter(function (c) { return c.id === preset.customerId; })[0];\n    if (_pcFound) presetCustomer = _pcFound;", 1)

    qi = s.index("async function quotationFormView")
    items_line = "var items = preset.items && preset.items.length ? preset.items : [{}];"
    ii = s.index(items_line, qi)
    s = s[:ii] + "var presetCustomer = { id: preset.customerId || '', name: preset.customerName || '', mobile: preset.customerMobile || '', address: preset.customerAddress || '' };\n    var _pcFoundQ = customers.filter(function (c) { return c.id === preset.customerId; })[0];\n    if (_pcFoundQ) presetCustomer = _pcFoundQ;\n    " + s[ii:]

    # remove "create customer first" blockers
    i = s.index("    if (!customers.length) {")
    j = s.index("return;\n    }\n", i) + len("return;\n    }\n")
    s = s[:i] + s[j:]
    q_block = "    if (!customers.length) { el.innerHTML = '<div class=\"panel\"><div class=\"empty\"><div class=\"big\">' + DL.L('আগে কাস্টমার তৈরি করুন', 'Create a customer first') + '</div></div></div>'; return; }\n"
    assert q_block in s; s = s.replace(q_block, "")

    old_cust = "var cust = (DL._custCache || []).filter(function (c) { return c.id === v.customerId; })[0] || {};"
    assert s.count(old_cust) == 2, s.count(old_cust)
    s = s.replace(old_cust, "var cust = await DL.resolveCustomer(v);\n    if (!cust) return;")

    old_val = "if (!v.customerId) return DL.toast(DL.L('কাস্টমার নির্বাচন করুন।', 'Select a customer.'), 'err');"
    assert old_val in s
    s = s.replace(old_val, "if (!v.customerName || !String(v.customerName).trim()) return DL.toast(DL.L('কাস্টমারের নাম লিখুন।', 'Enter the customer name.'), 'err');")

    old_toast = "DL.toast(editId ? DL.L('ইনভয়েস আপডেট হয়েছে।', 'Invoice updated.') : DL.L('ইনভয়েস তৈরি হয়েছে: ' + rec.number, 'Invoice created: ' + rec.number));"
    assert old_toast in s
    s = s.replace(old_toast, old_toast + "\n    if (cust && cust._justCreated) DL.toast(DL.L('নতুন কাস্টমার অটোমেটিক তৈরি হয়েছে: ' + cust.name, 'New customer auto-created: ' + cust.name));")
except Exception as e:
    print("PATCH FAILED:", e); sys.exit(1)

open(B, 'w', encoding='utf-8').write(s)
print("billing.js patched OK")

# CSS
o1 = ".item-row{display:grid;grid-template-columns:2.2fr .8fr 1fr 1fr auto;gap:8px;align-items:end;margin-bottom:9px}"
n1 = ".item-block{border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:10px;background:var(--surface2)}\n.item-nums{display:grid;grid-template-columns:1fr 1.1fr 1.1fr 1fr auto;gap:8px;align-items:end;margin-top:9px}"
assert o1 in css; css = css.replace(o1, n1)
o2 = "  .item-row{grid-template-columns:1.6fr .7fr .9fr auto}\n  .item-row .rate-f{display:none}"
n2 = "  .item-nums{grid-template-columns:1fr 1fr}\n  .item-nums .btn{grid-column:1/-1}"
assert o2 in css; css = css.replace(o2, n2)
open(C, 'w', encoding='utf-8').write(css)
print("app.css patched OK")
