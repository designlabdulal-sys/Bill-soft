/* Design Lab - Billing & Invoice, Quotation, QR Verification */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  /* ---------- Amount in words (English, standard BD invoice practice) ---------- */
  function moneyInWords(n) {
    var ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    var tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    function two(x) { return x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : ''); }
    function three(x) { var h = Math.floor(x / 100), r = x % 100; return (h ? ones[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? two(r) : ''); }
    n = Math.round(U.toNum(n)); if (n === 0) return 'Zero';
    var out = [], crore = Math.floor(n / 10000000); n %= 10000000;
    var lakh = Math.floor(n / 100000); n %= 100000;
    var thou = Math.floor(n / 1000); n %= 1000;
    if (crore) out.push(three(crore) + ' Crore');
    if (lakh) out.push(two(lakh) + ' Lakh');
    if (thou) out.push(two(thou) + ' Thousand');
    if (n) out.push(three(n));
    return out.join(' ');
  }
  DL.moneyInWords = moneyInWords;

  /* ---------- Printable document (invoice / quotation) ---------- */
  DL.docHTML = function (doc, kind) {
    var biz = DL.biz(), cfg = DL.invCfg();
    var isQ = kind === 'quotation';
    var payments = DL._docPayments || [];
    var paid = isQ ? 0 : U.invoicePaid(payments, doc.id);
    var total = U.toNum(doc.total);
    var due = isQ ? 0 : Math.max(0, U.round2(total - paid));
    var logo = biz.logo ? '<img src="' + biz.logo + '" style="max-height:60px;margin-right:12px">' : '';
    var items = (doc.items || []).map(function (it, i) {
      var line = U.round2(U.toNum(it.qty) * U.toNum(it.rate));
      var disc = it.discountType === 'percent' ? U.round2(line * U.toNum(it.discount) / 100) : U.round2(U.toNum(it.discount || 0));
      if (!it.discount) disc = 0;
      var amt = U.round2(line - disc);
      return '<tr><td>' + (i + 1) + '</td><td>' + DL.esc(it.name) + (it.desc ? '<div style="font-size:12px;color:#555">' + DL.esc(it.desc) + '</div>' : '') + '</td>' +
        '<td class="right">' + U.toNum(it.qty) + '</td><td class="right">' + U.fmtMoney2(it.rate) + '</td><td class="right">' + U.fmtMoney2(disc) + '</td><td class="right">' + U.fmtMoney2(amt) + '</td></tr>';
    }).join('');
    var title = isQ ? DL.L('কোটেশন', 'QUOTATION') : DL.L('ইনভয়েস', 'INVOICE');
    var cancelledBanner = (!isQ && doc.cancelled) ? '<div style="border:2px solid #b42318;color:#b42318;text-align:center;font-weight:800;padding:7px;margin-bottom:12px;border-radius:6px">✕ ' + DL.L('বাতিলকৃত ইনভয়েস — CANCELLED', 'CANCELLED INVOICE') + '</div>' : '';
    // QR verification block: sits in the left signature slot (where the customer signature used to be)
    var qrBlock = '';
    if (!isQ && doc.verifyId) {
      qrBlock = '<div class="qr-wrap"><div class="qr-box" id="qrCodeBox" data-text="' + DL.esc(DL.verifyUrl(doc.verifyId)) + '"></div>' +
        '<div><div style="font-family:monospace;font-size:11px">' + DL.esc(doc.verifyId) + '</div>' +
        '<div style="font-size:10px;color:#555">' + DL.L('স্ক্যান করে যাচাই করুন', 'Scan to verify') + '</div></div></div>';
    }
    var t = doc.totals || U.calcTotals(doc.items || [], doc.flatDiscount, doc.vatPercent);
    var statusTxt = doc.cancelled ? 'CANCELLED'
      : (total > 0 && paid >= total) ? DL.L('সম্পূর্ণ পরিশোধিত', 'FULLY PAID')
      : paid > 0 ? DL.L('আংশিক পরিশোধিত', 'PARTIALLY PAID')
      : DL.L('বকেয়া', 'UNPAID');
    function row(label, value, cls) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td><td class="r">' + value + '</td></tr>';
    }
    var sumRows = row(DL.L('সাবটোটাল', 'Subtotal'), U.fmtMoney2(t.subtotal + (t.itemDiscount || 0)));
    if ((t.itemDiscount || 0) > 0) sumRows += row(DL.L('আইটেম ছাড়', 'Item Discount'), '− ' + U.fmtMoney2(t.itemDiscount));
    if (U.toNum(doc.flatDiscount) > 0) sumRows += row(DL.L('ছাড়', 'Discount') + (U.toNum(doc.flatDiscountPercent) > 0 ? ' (' + U.toNum(doc.flatDiscountPercent) + '%)' : ''), '− ' + U.fmtMoney2(doc.flatDiscount));
    if (U.toNum(doc.vatPercent) > 0) sumRows += row('VAT (' + U.toNum(doc.vatPercent) + '%)', U.fmtMoney2(t.vat));
    sumRows += row(DL.L('সর্বমোট', 'TOTAL'), '৳ ' + U.fmtMoney2(total), 'grand');
    if (!isQ) {
      sumRows += row(DL.L('পরিশোধিত', 'Paid'), U.fmtMoney2(paid));
      sumRows += row('<b>' + DL.L('বাকি', 'Due') + '</b>', '<b>' + U.fmtMoney2(due) + '</b>');
    }
    return '<div class="doc">' +
      '<div class="doc-head"><div style="display:flex;align-items:center">' + logo + '<div>' +
        '<div class="cname">' + DL.esc(biz.name || 'Design Lab') + '</div>' +
        '<div style="font-size:13px;color:#444">' + DL.esc(biz.tagline || '') + '</div>' +
        '<div class="meta" style="color:#333">' + DL.esc(biz.address || '') + (biz.phone ? '<br>' + DL.L('ফোন', 'Phone') + ': ' + DL.esc(biz.phone) : '') + (biz.email ? ' • ' + DL.esc(biz.email) : '') + '</div></div></div>' +
        '<div style="text-align:right"><div style="font-size:22px;font-weight:800;color:#0f766e">' + title + '</div>' +
        '<div class="meta"><b>' + (isQ ? DL.L('কোটেশন নং', 'Quotation No') : DL.L('ইনভয়েস নং', 'Invoice No')) + ':</b> ' + DL.esc(doc.number) + '</div>' +
        '<div class="meta"><b>' + DL.L('তারিখ', 'Date') + ':</b> ' + DL.esc(U.dateOnly(doc.date)) + '</div>' +
        (!isQ && doc.dueDate ? '<div class="meta"><b>' + DL.L('পরিশোধের শেষ তারিখ', 'Due Date') + ':</b> ' + DL.esc(U.dateOnly(doc.dueDate)) + '</div>' : '') +
        (isQ && doc.validTill ? '<div class="meta"><b>' + DL.L('মেয়াদ', 'Valid Till') + ':</b> ' + DL.esc(U.dateOnly(doc.validTill)) + '</div>' : '') +
        '<div class="meta"><b>' + DL.L('প্রস্তুতকারী', 'Prepared by') + ':</b> ' + DL.esc(doc.createdByName || '') + '</div></div></div>' +
      cancelledBanner +
      '<div style="margin-bottom:12px"><b>' + DL.L('কাস্টমার', 'Customer') + ':</b> <span style="font-size:16px;font-weight:700">' + DL.esc(doc.customerName || '') + '</span>' +
        (doc.customerMobile ? ' <span style="color:#333">(' + DL.esc(doc.customerMobile) + ')</span>' : '') +
        (doc.customerAddress ? '<div class="meta" style="color:#333">' + DL.esc(doc.customerAddress) + '</div>' : '') +
        (doc.deliveryAddress ? '<div class="meta" style="color:#333"><b>' + DL.L('ডেলিভারি ঠিকানা', 'Delivery address') + ':</b> ' + DL.esc(doc.deliveryAddress) + '</div>' : '') + '</div>' +
      '<table class="items"><thead><tr><th style="width:34px">#</th><th>' + DL.L('বিবরণ', 'Description') + '</th><th class="right" style="width:90px">' + DL.L('পরিমাণ', 'Qty') + '</th><th class="right" style="width:110px">' + DL.L('দর', 'Rate') + '</th><th class="right" style="width:90px">' + DL.L('ছাড়', 'Disc') + '</th><th class="right" style="width:120px">' + DL.L('টাকা', 'Amount') + '</th></tr></thead><tbody>' + items + '</tbody></table>' +
      '<div class="sum-wrap">' +
        '<div class="sum-left"><b>' + DL.L('কথায় (টাকা)', 'Amount in words') + ':</b> ' + DL.esc(moneyInWords(total)) + ' Taka Only' +
          (doc.notes ? '<div style="margin-top:8px"><b>' + DL.L('নোট', 'Notes') + ':</b> ' + DL.esc(doc.notes) + '</div>' : '') +
          (isQ ? '' : '<div style="margin-top:12px"><b>' + DL.L('পেমেন্ট স্ট্যাটাস', 'Payment Status') + ':</b> ' + statusTxt + '</div>') +
        '</div>' +
        '<table class="sum">' + sumRows + '</table>' +
      '</div>' +
      '<div class="sign-row">' +
        '<div class="sig-left">' + qrBlock + '</div>' +
        '<div class="sig-right"><div class="sig-line">' + DL.L('কর্তৃপক্ষের স্বাক্ষর', 'Authorized Signature') + '</div></div>' +
      '</div>' +
      '<div class="foot"><div>' + DL.esc(cfg.footer || '') + '<br><span style="font-size:11px">Generated by Design Lab Software • ' + DL.esc(biz.name || 'Design Lab') + '</span></div></div>' +
      '</div>';
  };
  DL.printInvoice = async function (id, kind) {
    var store = kind === 'quotation' ? 'quotations' : 'invoices';
    var doc = await DL.db.get(store, id);
    if (!doc) return;
    DL._docPayments = kind === 'quotation' ? [] : await DL.db.all('payments');
    DL.printDoc(DL.docHTML(doc, kind));
  };

  /* ---------- Items editor (shared) ---------- */
  DL.itemRowHTML = function (it, products) {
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
      '<div><label class="tiny">' + DL.L('ছাড়', 'Discount') + '</label><div class="rowflex" style="flex-wrap:nowrap;gap:5px"><input type="number" class="it-disc fin" step="any" min="0" value="' + DL.esc(it.discount == null ? 0 : it.discount) + '" oninput="DL._lineSyncFrom(this,\'calc\')" style="flex:1"><select class="it-disc-type fin" style="width:62px;flex:none;padding:9px 4px" onchange="DL._lineSyncFrom(this,\'calc\')"><option value="amount"' + (it.discountType === 'percent' ? '' : ' selected') + '>৳</option><option value="percent"' + (it.discountType === 'percent' ? ' selected' : '') + '>%</option></select></div></div>' +
      '<button type="button" class="btn sm danger" onclick="DL._removeItem(this)">✕</button>' +
      '</div><div class="tiny muted mt8">' + DL.L('টিপ: মোট মূল্য লিখলেই একক মূল্য অটোমেটিক সেট হবে (মোট ÷ পরিমাণ)।', 'Tip: typing the total price auto-sets the unit price (total / quantity).') + '</div></div>';
  };
  DL._lineSyncFrom = function (el, source) {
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
  DL._itemPick = function (sel) {
    var row = sel.closest('.item-block'); if (!row) return;
    var opt = sel.options[sel.selectedIndex];
    if (sel.value && sel.value !== 'custom' && opt) {
      row.querySelector('.it-name').value = opt.getAttribute('data-name') || '';
      var desc = opt.getAttribute('data-desc') || '';
      var dEl = row.querySelector('.it-desc');
      if (desc && dEl && !dEl.value.trim()) dEl.value = desc;
      var r = row.querySelector('.it-rate'); if (r) r.value = opt.getAttribute('data-rate') || '';
      var uEl = row.querySelector('.it-unit'); if (uEl) uEl.value = opt.getAttribute('data-unit') || '';
      row.setAttribute('data-product', sel.value); row.setAttribute('data-cost', opt.getAttribute('data-cost') || 0); row.setAttribute('data-unit', opt.getAttribute('data-unit') || '');
    } else { row.removeAttribute('data-product'); }
    DL._lineSyncFrom(sel, 'calc');
  };
  DL._removeItem = function (btn) { var row = btn.closest('.item-block'); if (row) row.remove(); DL._docRecalc(); };
  DL._addItem = function () {
    var box = document.getElementById('itemsBox'); if (!box) return;
    box.insertAdjacentHTML('beforeend', DL.itemRowHTML({}, DL._productsCache || []));
    DL._docRecalc();
  };
  DL.readItems = function () {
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
  DL._docRecalc = function () {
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
  function totalsBoxHTML(flat, vatP) {
    return '<div class="totbox">' +
      '<div class="r"><span>' + DL.L('সাবটোটাল', 'Subtotal') + '</span><b id="totSub">0.00</b></div>' +
      '<div class="r"><span>' + DL.L('মোট ছাড়', 'Total Discount') + '</span><b id="totLineDisc">− 0.00</b></div>' +
      '<div class="r"><span>VAT</span><b id="totVat">0.00</b></div>' +
      '<div class="r grand"><span>' + DL.L('সর্বমোট', 'GRAND TOTAL') + '</span><b id="totGrand">৳ 0.00</b></div>' +
      '<div class="r" id="rowAdvance" style="display:none"><span>' + DL.L('জমা (Advance)', 'Advance Paid') + '</span><b id="totAdvance" style="color:var(--ok)">৳ 0.00</b></div>' +
      '<div class="r" id="rowDue" style="display:none"><span><b>' + DL.L('বাকি (Due)', 'Due') + '</b></span><b id="totDue">৳ 0.00</b></div></div>';
  }
  function custOptions(customers, selectedId) {
    return customers.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === selectedId ? ' selected' : '') + '>' + DL.esc(c.name) + (c.mobile ? ' — ' + DL.esc(c.mobile) : '') + '</option>';
    }).join('');
  }
  DL._custAdded = function (id) {
    DL.refreshCusts().then(function (cs) {
      var sel = document.getElementById('f_customerId');
      if (sel) { sel.innerHTML = custOptions(cs, id); }
    });
  };

  /* ---------- Inline customer (auto-create on bill save) ---------- */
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
  DL.flatDiscountFieldHTML = function (preset) {
    preset = preset || {};
    var isPct = U.toNum(preset.flatDiscountPercent || 0) > 0;
    var val = isPct ? preset.flatDiscountPercent : (preset.flatDiscount || 0);
    return '<div class="field"><label>' + DL.L('সার্বিক ছাড়', 'Flat discount') + '</label><div class="rowflex" style="flex-wrap:nowrap;gap:6px"><input type="number" name="flatDiscount" id="f_flatDiscount" class="fin" step="any" min="0" value="' + DL.esc(val) + '" style="flex:1" oninput="DL._docRecalc()"><select name="flatDiscType" id="f_flatDiscType" style="width:92px;flex:none" onchange="DL._docRecalc()"><option value="amount"' + (isPct ? '' : ' selected') + '>৳ ' + DL.L('টাকা', 'Taka') + '</option><option value="percent"' + (isPct ? ' selected' : '') + '>%' + DL.L(' শতাংশ', ' Percent') + '</option></select></div></div>';
  };
  /* ---------- Invoice form (new / edit) ---------- */
  async function invoiceFormView(el, args) {
    var mode = args[0] || 'new';
    var editId = mode === 'edit' ? args[1] : null;
    var customers = await DL.refreshCusts();
    var products = await DL.db.all('products'); DL._productsCache = products;
    var preset = {};
    var editing = null;
    var existingPaidVal = 0;
    var fromQ = null;
    if (editId) {
      editing = await DL.db.get('invoices', editId);
      if (!editing) { el.innerHTML = '<div class="empty">Not found</div>'; return; }
      preset = editing;
      existingPaidVal = U.invoicePaid(await DL.db.all('payments'), editing.id);
    } else if (DL._fromQuotation) {
      fromQ = await DL.db.get('quotations', DL._fromQuotation);
      DL._fromQuotation = null;
      if (fromQ) preset = { customerId: fromQ.customerId, items: fromQ.items, flatDiscount: fromQ.flatDiscount, vatPercent: fromQ.vatPercent, notes: fromQ.notes };
    }
    if (DL._presetCustomerId) { preset.customerId = DL._presetCustomerId; DL._presetCustomerId = null; }
    var presetCustomer = { id: preset.customerId || '', name: preset.customerName || '', mobile: preset.customerMobile || '', address: preset.customerAddress || '' };
    var _pcFound = customers.filter(function (c) { return c.id === preset.customerId; })[0];
    if (_pcFound) presetCustomer = _pcFound;
    var items = preset.items && preset.items.length ? preset.items : [{}];
    el.innerHTML =
      '<div class="panel"><h3>' + (editId ? DL.L('ইনভয়েস সম্পাদনা', 'Edit Invoice') + ' — ' + DL.esc(editing.number) : DL.L('নতুন ইনভয়েস', 'New Invoice')) +
      (fromQ ? ' <span class="bdg info">' + DL.L('কোটেশন থেকে: ', 'From quotation: ') + DL.esc(fromQ.number) + '</span>' : '') + '</h3>' +
      '<form id="invForm"><input type="hidden" id="f_editId" value="' + DL.esc(editId || '') + '"><input type="hidden" id="f_quotationId" value="' + DL.esc(preset.quotationId || (fromQ ? fromQ.id : '')) + '">' +
      '<input type="hidden" id="f_existingPaid" value="' + existingPaidVal + '">' +
      '<div class="form-grid">' +
      '<div class="field full"><label class="req">' + DL.L('কাস্টমার (নাম লিখুন বা তালিকা থেকে বাছাই)', 'Customer (type name or pick from list)') + '</label>' + DL.customerFieldsHTML(presetCustomer) + '<div class="tiny muted mt8">' + DL.L('টিপ: নতুন নাম লিখলে বিল সেভ করার সময় কাস্টমার অটোমেটিক তৈরি হয়ে যাবে। তালিকা থেকে বাছাই করলে মোবাইল/ঠিকানা অটোমেটিক বসবে।', 'Tip: a typed new name auto-creates the customer when the bill is saved. Picking from the list auto-fills mobile/address.') + '</div></div>' +
      '<div class="field"><label>' + DL.L('কাস্টমারের মোবাইল', 'Customer mobile') + '</label><input name="customerMobile" id="f_customerMobile" class="fin" value="' + DL.esc(presetCustomer.mobile || '') + '" placeholder="01XXXXXXXXX"></div>' +
      '<div class="field"><label>' + DL.L('কাস্টমারের ঠিকানা', 'Customer address') + '</label><input name="customerAddress" id="f_customerAddress" class="fin" value="' + DL.esc(presetCustomer.address || '') + '"></div>' +
      DL.field(DL.L('তারিখ', 'Date'), 'date', { type: 'date', value: preset.date ? U.dateOnly(preset.date) : U.todayStr(), required: true }) +
      DL.field(DL.L('পরিশোধের শেষ তারিখ (ঐচ্ছিক)', 'Due date (optional)'), 'dueDate', { type: 'date', value: preset.dueDate ? U.dateOnly(preset.dueDate) : '' }) +
      DL.field(DL.L('জব নম্বর (ঐচ্ছিক, যুক্ত করতে)', 'Job # (optional link)'), 'jobRef', { value: preset.jobRef || '', placeholder: 'JOB-2026-0001' }) +
      DL.field(DL.L('ডেলিভারির ঠিকানা (ঐচ্ছিক)', 'Delivery address (optional)'), 'deliveryAddress', { value: preset.deliveryAddress || '', placeholder: DL.L('কাস্টমারের ঠিকানা থেকে আলাদা হলে লিখুন', 'If different from customer address') }) +
      '</div>' +
      '<h4 style="margin:18px 0 8px">' + DL.L('আইটেমসমূহ', 'Items') + '</h4><div id="itemsBox">' +
        items.map(function (it) { return DL.itemRowHTML(it, products); }).join('') +
      '</div>' +
      '<button type="button" class="btn sm mt8" onclick="DL._addItem()">+ ' + DL.L('আইটেম যোগ করুন', 'Add item') + '</button>' +
      '<div class="form-grid mt16" style="align-items:start">' +
        '<div>' + DL.flatDiscountFieldHTML(preset) +
        '<div class="mt8">' + DL.field('VAT (%)', 'vatPercent', { type: 'number', num: 1, oninput: 'DL._docRecalc()', value: preset.vatPercent != null ? preset.vatPercent : (DL.invCfg().vatPercent || 0) }) + '</div>' +
        '<div class="mt8">' + DL.areaField(DL.L('নোট', 'Notes'), 'notes', preset.notes || '', { placeholder: DL.L('শর্তাবলী / বিশেষ নোট...', 'Terms / special note...') }) + '</div></div>' +
        totalsBoxHTML() +
      '</div>' +
            '<h4 style="margin:18px 0 8px">' + DL.L('পেমেন্ট জমা (Advance)', 'Advance Payment') + '</h4>' +
      '<div class="form-grid">' +
      DL.field(DL.L('জমার টাকা (৳)', 'Advance amount ৳'), 'advanceAmount', { type: 'number', num: 1, placeholder: '0.00', oninput: 'DL._docRecalc()' }) +
      DL.selectField(DL.L('জমার মাধ্যম', 'Payment method'), 'advanceMethod', U.PAY_METHODS.map(function (m) { return { v: m, t: m }; }), U.PAY_METHODS[0]) +
      DL.field(DL.L('তারিখ', 'Date'), 'advanceDate', { type: 'date', value: preset.date ? U.dateOnly(preset.date) : U.todayStr() }) +
      DL.field(DL.L('রেফারেন্স / TxID', 'Reference / TxID'), 'advanceRef', { placeholder: 'bKash TxID...' }) +
      '</div>' +
      '<div class="rowflex mt8"><span class="small muted">' + DL.L('দ্রুত জমা:', 'Quick advance:') + '</span><button type="button" class="btn sm" onclick="DL._advanceQuick(\'full\')">' + DL.L('সম্পূর্ণ পরিশোধ', 'Full payment') + '</button><button type="button" class="btn sm" onclick="DL._advanceQuick(\'half\')">' + DL.L('অর্ধেক (৫০%)', 'Half (50%)') + '</button><span id="advanceHint" class="small"></span></div>' +
      (editing ? '<p class="tiny muted mt8">' + DL.L('ইতিমধ্যে জমা হয়েছে ', 'Already paid: ') + DL.money(existingPaidVal) + DL.L('। উপরে লিখলে সেটি অতিরিক্ত পেমেন্ট হিসেবে যোগ হবে (ঐচ্ছিক)।', '. Amount above will be added as an additional payment (optional).') + '</p>' : '<p class="tiny muted mt8">' + DL.L('জমার টাকা লিখলেই সর্বমোটের নিচে বাকি (Due) অটোমেটিক হিসাব হবে। জমা না দিলে খালি রাখুন।', 'Enter advance and the remaining due auto-calculates under the total. Leave blank if no advance.') + '</p>') +
'<div class="rowflex mt16" style="justify-content:flex-end"><a class="btn" href="#/invoices">' + DL.L('বাতিল', 'Cancel') + '</a>' +
      '<button type="button" class="btn primary" onclick="DL._saveInvoice()">' + (editId ? DL.L('আপডেট করুন', 'Update Invoice') : DL.L('ইনভয়েস তৈরি করুন', 'Create Invoice')) + '</button></div>' +
      '</form></div>';
    DL._docRecalc();
  }
  DL._saveInvoice = async function () {
    if (!DL.require(editIdOf() ? 'invoice.edit' : 'invoice.create')) return;
    var form = document.getElementById('invForm');
    var v = DL.formVals(form);
    var items = DL.readItems();
    if (!v.customerName || !String(v.customerName).trim()) return DL.toast(DL.L('কাস্টমারের নাম লিখুন।', 'Enter the customer name.'), 'err');
    if (!items.length) return DL.toast(DL.L('অন্তত একটি আইটেম দিন (নাম, পরিমাণ, দর)।', 'Add at least one item (name, qty, rate).'), 'err');
    var _t0 = U.calcTotals(items, 0, v.vatPercent);
    var _flatAmt = v.flatDiscType === 'percent' ? U.round2(_t0.subtotal * Math.min(Math.max(U.toNum(v.flatDiscount), 0), 100) / 100) : U.toNum(v.flatDiscount);
    var t = U.calcTotals(items, _flatAmt, v.vatPercent);
    var cust = await DL.resolveCustomer(v);
    if (!cust) return;
    if (cust.id) v.customerId = cust.id;
    var editId = document.getElementById('f_editId').value;
    var rec;
    if (editId) {
      rec = await DL.db.get('invoices', editId);
      var pays = await DL.db.all('payments');
      var paidSoFar = U.invoicePaid(pays, rec.id);
      if (paidSoFar > t.total) return DL.toast(DL.L('সতর্কতা: ইতিমধ্যে আদায় (', 'Warning: already collected (') + DL.money(paidSoFar) + DL.L(') নতুন মোটের চেয়ে বেশি। প্রথমে পেমেন্ট ঠিক করুন।', ') exceeds the new total. Fix payments first.'), 'err');
      rec.items = items; rec.flatDiscount = t.flatDiscount; rec.flatDiscountPercent = v.flatDiscType === 'percent' ? U.toNum(v.flatDiscount) : 0; rec.vatPercent = U.toNum(v.vatPercent);
      rec.subtotal = t.subtotal; rec.vat = t.vat; rec.total = t.total; rec.totals = t;
      rec.customerId = v.customerId; rec.customerName = cust.name; rec.customerMobile = cust.mobile || ''; rec.customerAddress = cust.address || '';
      rec.date = v.date; rec.dueDate = v.dueDate || ''; rec.notes = v.notes; rec.jobRef = v.jobRef || ''; rec.deliveryAddress = v.deliveryAddress || '';
    } else {
      var number = await DL.db.allocateNumber('invoice', DL.invCfg().prefix || 'INV', 'invoices', 'number');
      var verifyId = '';
      var existing = await DL.db.all('invoices');
      var tries = 0;
      do { verifyId = 'DLV-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 8).toUpperCase(); tries++; }
      while (existing.some(function (x) { return x.verifyId === verifyId; }) && tries < 20);
      rec = {
        number: number, verifyId: verifyId, customerId: v.customerId, customerName: cust.name || '',
        customerMobile: cust.mobile || '', customerAddress: cust.address || '',
        date: v.date, dueDate: v.dueDate || '', notes: v.notes, jobRef: v.jobRef || '',
        items: items, flatDiscount: t.flatDiscount, flatDiscountPercent: v.flatDiscType === 'percent' ? U.toNum(v.flatDiscount) : 0, deliveryAddress: v.deliveryAddress || '', vatPercent: U.toNum(v.vatPercent),
        subtotal: t.subtotal, vat: t.vat, total: t.total, totals: t,
        cancelled: false, quotationId: document.getElementById('f_quotationId').value || '',
        createdBy: DL.state.user.id, createdByName: DL.state.user.name
      };
    }
    await DL.saveRecord('invoices', rec, !editId);
    var advancePayId = null;
    var _advAmt = U.round2(U.toNum(v.advanceAmount || 0));
    if (_advAmt > 0) {
      var _payNum = await DL.db.allocateNumber('payment', (DL.invCfg().paymentPrefix || 'PAY'), 'payments', 'number');
      var _pay = { number: _payNum, type: 'receive', invoiceId: rec.id, customerId: rec.customerId, customerName: rec.customerName, customerMobile: rec.customerMobile, amount: _advAmt, method: v.advanceMethod || U.PAY_METHODS[0], date: v.advanceDate || v.date, ref: v.advanceRef || '', note: DL.L('বিল তৈরির সময় জমা', 'Advance at billing') + ' (' + rec.number + ')', createdBy: DL.state.user.id, createdByName: DL.state.user.name };
      await DL.saveRecord('payments', _pay, true);
      advancePayId = _pay.id;
      await DL.log('payment.receive', _payNum + ' • ' + DL.money(_advAmt) + ' • ' + rec.customerName + ' (advance)');
    }
    var qid = rec.quotationId;
    if (qid && !editId) {
      var q = await DL.db.get('quotations', qid);
      if (q) { q.status = 'invoiced'; q.invoicedId = rec.id; await DL.saveRecord('quotations', q, false); }
    }
    await DL.log(editId ? 'invoice.edit' : 'invoice.create', rec.number + ' • ' + DL.money(rec.total));
    DL.toast(editId ? DL.L('ইনভয়েস আপডেট হয়েছে।', 'Invoice updated.') : DL.L('ইনভয়েস তৈরি হয়েছে: ' + rec.number, 'Invoice created: ' + rec.number));
    if (cust && cust._justCreated) DL.toast(DL.L('নতুন কাস্টমার অটোমেটিক তৈরি হয়েছে: ' + cust.name, 'New customer auto-created: ' + cust.name));
    DL.navigate('#/invoices');
    var _hasMob = !!U.waNumber(rec.customerMobile);
    if (_hasMob || advancePayId) {
      var _ob = [];
      if (_hasMob) _ob.push({ text: DL.L('WhatsApp-এ বিল পাঠান', 'Send Bill on WhatsApp'), cls: 'primary', action: "DL._waInvoice('" + rec.id + "')" });
      if (advancePayId) _ob.push({ text: DL.L('জমার রিসিট প্রিন্ট', 'Print Advance Receipt'), action: "DL.printReceipt('" + advancePayId + "')" });
      _ob.push({ text: DL.L('বিল প্রিন্ট/PDF', 'Print Bill/PDF'), action: "DL.printInvoice('" + rec.id + "','invoice')" });
      _ob.push({ text: DL.L('বন্ধ করুন', 'Close'), action: 'DL.closeModal()' });
      DL.openModal({ title: (editId ? DL.L('বিল আপডেট হয়েছে: ', 'Bill updated: ') : DL.L('বিল তৈরি হয়েছে: ', 'Bill created: ')) + rec.number, body: '<p style="margin:0;font-size:15px">' + DL.L('কাস্টমারের WhatsApp নম্বরে এক ক্লিকে বিল পাঠাতে পারেন, অথবা এখনই প্রিন্ট/PDF করতে পারেন।', 'Send the bill to the customer WhatsApp number with one click, or print/PDF it now.') + '</p>', buttons: _ob });
    }
  };
  function editIdOf() { var e = document.getElementById('f_editId'); return e ? e.value : ''; }

  /* ---------- Invoice list & detail ---------- */
  DL._invFilter = { q: '', status: 'all' };
  DL.views.invoices = async function (el, args) {
    args = args || [];
    if (args[0] === 'new') return invoiceFormView(el, ['new']);
    if (args[0] === 'edit') {
      if (!DL.can('invoice.edit') && !DL.can('invoice.create')) { el.innerHTML = '<div class="empty">' + DL.L('অনুমতি নেই', 'No permission') + '</div>'; return; }
      return invoiceFormView(el, ['edit', args[1]]);
    }
    if (args[0] === 'view' && args[1]) { setTimeout(function () { DL.viewInvoice(args[1]); }, 10); }
    var invoices = (await DL.db.all('invoices')).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    var payments = await DL.db.all('payments');
    var f = DL._invFilter;
    var rows = invoices.filter(function (i) {
      var st = U.invoiceStatus(i, payments);
      if (f.status !== 'all' && st !== f.status) return false;
      if (f.q) {
        var hay = (i.number + ' ' + (i.customerName || '') + ' ' + (i.customerMobile || '') + ' ' + (i.verifyId || '')).toLowerCase();
        if (hay.indexOf(f.q.toLowerCase()) < 0) return false;
      }
      return true;
    });
    function chip(key, bn, en) { return '<button class="chip' + (f.status === key ? ' active' : '') + '" onclick="DL._invSetStatus(\'' + key + '\')">' + DL.L(bn, en) + '</button>'; }
    el.innerHTML =
      '<div class="rowflex mb16"><h2 style="margin:0" class="grow">' + DL.L('ইনভয়েসসমূহ', 'Invoices') + ' <span class="muted small">(' + rows.length + ')</span></h2>' +
      (DL.can('invoice.create') ? '<a class="btn primary" href="#/invoices/new">+ ' + DL.L('নতুন ইনভয়েস', 'New Invoice') + '</a>' : '') + '</div>' +
      '<div class="searchbar"><div class="grow"><label>' + DL.L('খুঁজুন (নম্বর / কাস্টমার / মোবাইল / ভেরিফিকেশন কোড)', 'Search (number / customer / mobile / verify code)') + '</label><input id="invSearch" placeholder="' + DL.L('যেমন: INV-2026...', 'e.g. INV-2026...') + '" value="' + DL.esc(f.q) + '" oninput="DL._invSearch(this.value)"></div></div>' +
      '<div class="filterbar">' + chip('all', 'সব', 'All') + chip('paid', 'পরিশোধিত', 'Paid') + chip('partial', 'আংশিক', 'Partial') + chip('due', 'বাকি', 'Due') + chip('cancelled', 'বাতিল', 'Cancelled') + '</div>' +
      (rows.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('ইনভয়েস নং', 'Invoice #') + '</th><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('কাস্টমার', 'Customer') + '</th><th class="right">' + DL.L('মোট', 'Total') + '</th><th class="right">' + DL.L('বাকি', 'Due') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' +
        rows.map(function (i) {
          var st = U.invoiceStatus(i, payments);
          var due = U.dueOf(i, payments);
          var badge = st === 'paid' ? '<span class="bdg ok">' + DL.L('পরিশোধিত', 'Paid') + '</span>' : st === 'partial' ? '<span class="bdg warn">' + DL.L('আংশিক', 'Partial') + '</span>' : st === 'cancelled' ? '<span class="bdg gray">' + DL.L('বাতিল', 'Cancelled') + '</span>' : '<span class="bdg danger">' + DL.L('বাকি', 'Due') + '</span>';
          return '<tr><td><b>' + DL.esc(i.number) + '</b><div class="tiny muted">' + DL.esc(i.verifyId || '') + '</div></td><td>' + DL.d(i.date) + '</td><td>' + DL.esc(i.customerName || '') + '</td>' +
            '<td class="right">' + DL.money(i.total) + '</td><td class="right">' + (i.cancelled ? '—' : DL.money(due)) + '</td><td>' + badge + '</td>' +
            '<td class="row-actions">' +
            '<button class="btn sm" onclick="DL.viewInvoice(\'' + i.id + '\')">' + DL.L('দেখুন', 'View') + '</button>' +
            '<button class="btn sm" onclick="DL.printInvoice(\'' + i.id + '\',\'invoice\')">' + DL.L('প্রিন্ট/PDF', 'Print/PDF') + '</button>' +
            '<button class="btn sm" onclick="DL._waInvoice(\'' + i.id + '\')">WhatsApp</button>' +
            (due > 0 && DL.can('payment.receive') ? '<button class="btn sm primary" onclick="DL.payPreset(\'' + i.id + '\')">' + DL.L('পেমেন্ট', 'Payment') + '</button>' : '') +
            (DL.can('invoice.edit') && !i.cancelled ? '<a class="btn sm" href="#/invoices/edit/' + i.id + '">' + DL.L('সম্পাদনা', 'Edit') + '</a>' : '') +
            (DL.can('invoice.cancel') && !i.cancelled ? '<button class="btn sm danger" onclick="DL.cancelInvoice(\'' + i.id + '\')">' + DL.L('বাতিল', 'Cancel') + '</button>' : '') +
            '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="panel"><div class="empty"><div class="big">' + DL.L('কোনো ইনভয়েস নেই', 'No invoices found') + '</div><p class="small">' + DL.L('খোঁজ / ফিল্টার বদলে দেখুন অথবা নতুন ইনভয়েস তৈরি করুন।', 'Try another search/filter or create a new invoice.') + '</p></div></div>');
  };
  DL._invSearch = function (v) { DL._invFilter.q = v; clearTimeout(DL._invT); DL._invT = setTimeout(function () { var el = document.getElementById('content'); DL.views.invoices(el, []); var s = document.getElementById('invSearch'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 250); };
  DL._invSetStatus = function (s) { DL._invFilter.status = s; DL.refresh(); };
  DL.payPreset = function (invoiceId) { DL._payPresetInvoice = invoiceId; DL.navigate('#/payments'); };
  DL.cancelInvoice = function (id) {
    if (!DL.require('invoice.cancel')) return;
    DL.confirmBox(DL.L('ইনভয়েস বাতিল করবেন?', 'Cancel this invoice?'), DL.L('ইনভয়েসটি বাতিল হিসেবে চিহ্নিত হবে এবং হিসাব থেকে বাদ যাবে। QR যাচাইয়ে "Cancelled" দেখাবে। এই কাজটি Audit Log-এ থাকবে।', 'The invoice will be marked cancelled and excluded from accounts. QR verification will show "Cancelled". This is recorded in the audit log.'), async function () {
      var inv = await DL.db.get('invoices', id);
      inv.cancelled = true; inv.cancelledAt = U.nowISO(); inv.cancelledBy = DL.state.user.id;
      await DL.saveRecord('invoices', inv, false);
      await DL.log('invoice.cancel', inv.number);
      DL.toast(DL.L('ইনভয়েস বাতিল করা হয়েছে।', 'Invoice cancelled.'), 'warn');
      DL.refresh();
    });
  };
  DL.viewInvoice = async function (id) {
    var inv = await DL.db.get('invoices', id);
    if (!inv) return;
    var payments = await DL.db.all('payments');
    DL._docPayments = payments;
    var pays = payments.filter(function (p) { return p.invoiceId === id && p.type === 'receive'; });
    var due = U.dueOf(inv, payments);
    var payRows = pays.length ? '<h4 style="margin:16px 0 8px">' + DL.L('পেমেন্ট ইতিহাস', 'Payment History') + '</h4><table><thead><tr><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('মাধ্যম', 'Method') + '</th><th class="right">' + DL.L('টাকা', 'Amount') + '</th><th>' + DL.L('নোট', 'Note') + '</th></tr></thead><tbody>' +
      pays.map(function (p) { return '<tr><td>' + DL.d(p.date) + '</td><td>' + DL.esc(p.method || '') + '</td><td class="right">' + DL.money(p.amount) + '</td><td>' + DL.esc(p.note || '') + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    DL.openModal({
      title: DL.L('ইনভয়েস ', 'Invoice ') + inv.number, wide: true,
      body: '<div style="background:#f4f7f9;border:1px solid var(--border);border-radius:12px;padding:10px">' + DL.docHTML(inv, 'invoice') + '</div>' + payRows +
        (due > 0 && !inv.cancelled ? '<div class="mt16"><span class="bdg danger">' + DL.L('বাকি: ', 'Due: ') + DL.money(due) + '</span></div>' : ''),
      buttons: [
        { text: DL.L('বন্ধ করুন', 'Close'), action: 'DL.closeModal()' },
        { text: 'WhatsApp', action: 'DL._waInvoice(\'' + id + '\')' },
        { text: DL.L('প্রিন্ট / PDF সেভ', 'Print / Save PDF'), cls: 'primary', action: 'DL.printInvoice(\'' + id + '\',\'invoice\')' }
      ]
    });
    var q = document.querySelector('#modalRoot #qrCodeBox');
    if (q) DL.makeQR(q, q.getAttribute('data-text'));
  };
  /* One-click WhatsApp bill: builds a message with the bill summary and (if saved in Settings) the
     business photo/video link, then opens wa.me/<880-number>?text=... for the customer.
     NOTE: wa.me click-to-chat cannot attach files; the photo/video is sent as a link. */
  DL._waInvoice = async function (id) {
    var pre = DL.preOpenWindow(); // must run synchronously inside the click (before any await)
    var inv = await DL.db.get('invoices', id);
    if (!inv) { if (pre) pre.close(); return; }
    var waNum = U.waNumber(inv.customerMobile);
    if (!waNum) {
      if (pre) pre.close();
      return DL.toast(DL.L('সঠিক মোবাইল নম্বর নেই। ফরম্যাট: 01XXXXXXXXX বা +8801XXXXXXXXX', 'No valid mobile number. Format: 01XXXXXXXXX or +8801XXXXXXXXX'), 'err');
    }
    var payments = await DL.db.all('payments');
    var due = U.dueOf(inv, payments);
    var biz = DL.biz();
    var mediaUrl = U.safeHttpUrl(biz.waMediaLink);
    var mediaLabel = String(biz.waMediaLabel || '').trim() || DL.L('ছবি/ভিডিও দেখুন', 'View photos/videos');
    var msg = DL.L('আসসালামু আলাইকুম, ', 'Hello, ') + (inv.customerName || '') + ',\n' + DL.L('আপনার ইনভয়েস ', 'Your invoice ') + inv.number + ' (' + DL.d(inv.date) + ') ' + DL.L('মোট: ', 'Total: ') + DL.money(inv.total) +
      (due > 0 ? DL.L('। বাকি আছে: ', '. Due amount: ') + DL.money(due) + (inv.dueDate ? DL.L(' (শেষ তারিখ: ', ' (due date: ') + DL.d(inv.dueDate) + ')' : '') + DL.L('। অনুগ্রহ করে পেমেন্ট করুন।', '. Please make the payment.') : DL.L('। সম্পূর্ণ পরিশোধিত। ধন্যবাদ!', '. Fully paid. Thank you!')) +
      (mediaUrl ? '\n' + mediaLabel + ': ' + mediaUrl : '') +
      '\n— ' + (biz.name || 'Design Lab');
    DL.openExternal(U.waLink(waNum, msg), pre);
  };

  /* ---------- Quotations ---------- */
  DL._qFilter = 'all';
  async function quotationFormView(el, args) {
    var editId = args[0] === 'edit' ? args[1] : null;
    var customers = await DL.refreshCusts();
    var products = await DL.db.all('products'); DL._productsCache = products;
    var preset = {};
    if (editId) {
      preset = (await DL.db.get('quotations', editId)) || {};
      if (preset.status === 'invoiced') { DL.toast(DL.L('এই কোটেশন ইতিমধ্যে ইনভয়েসে রূপান্তরিত।', 'This quotation is already converted to an invoice.'), 'warn'); }
    }
    var presetCustomer = { id: preset.customerId || '', name: preset.customerName || '', mobile: preset.customerMobile || '', address: preset.customerAddress || '' };
    var _pcFoundQ = customers.filter(function (c) { return c.id === preset.customerId; })[0];
    if (_pcFoundQ) presetCustomer = _pcFoundQ;
    var items = preset.items && preset.items.length ? preset.items : [{}];
    el.innerHTML = '<div class="panel"><h3>' + (editId ? DL.L('কোটেশন সম্পাদনা', 'Edit Quotation') : DL.L('নতুন কোটেশন', 'New Quotation')) + '</h3>' +
      '<form id="invForm"><input type="hidden" id="f_editId" value="' + DL.esc(editId || '') + '">' +
      '<div class="form-grid">' +
      '<div class="field full"><label class="req">' + DL.L('কাস্টমার (নাম লিখুন বা তালিকা থেকে বাছাই)', 'Customer (type name or pick from list)') + '</label>' + DL.customerFieldsHTML(presetCustomer) + '<div class="tiny muted mt8">' + DL.L('টিপ: নতুন নাম লিখলে বিল সেভ করার সময় কাস্টমার অটোমেটিক তৈরি হয়ে যাবে। তালিকা থেকে বাছাই করলে মোবাইল/ঠিকানা অটোমেটিক বসবে।', 'Tip: a typed new name auto-creates the customer when the bill is saved. Picking from the list auto-fills mobile/address.') + '</div></div>' +
      '<div class="field"><label>' + DL.L('কাস্টমারের মোবাইল', 'Customer mobile') + '</label><input name="customerMobile" id="f_customerMobile" class="fin" value="' + DL.esc(presetCustomer.mobile || '') + '" placeholder="01XXXXXXXXX"></div>' +
      '<div class="field"><label>' + DL.L('কাস্টমারের ঠিকানা', 'Customer address') + '</label><input name="customerAddress" id="f_customerAddress" class="fin" value="' + DL.esc(presetCustomer.address || '') + '"></div>' +
      DL.field(DL.L('তারিখ', 'Date'), 'date', { type: 'date', value: preset.date ? U.dateOnly(preset.date) : U.todayStr(), required: true }) +
      DL.field(DL.L('মেয়াদের শেষ তারিখ', 'Valid till'), 'validTill', { type: 'date', value: preset.validTill ? U.dateOnly(preset.validTill) : U.addDays(U.todayStr(), 15) }) +
      DL.selectField(DL.L('স্ট্যাটাস', 'Status'), 'status', [{ v: 'pending', t: DL.L('অপেক্ষমাণ', 'Pending') }, { v: 'approved', t: DL.L('অনুমোদিত', 'Approved') }, { v: 'rejected', t: DL.L('প্রত্যাখ্যাত', 'Rejected') }], preset.statuskey || preset.status || 'pending') +
      '</div><h4 style="margin:18px 0 8px">' + DL.L('আইটেমসমূহ', 'Items') + '</h4><div id="itemsBox">' + items.map(function (it) { return DL.itemRowHTML(it, products); }).join('') + '</div>' +
      '<button type="button" class="btn sm mt8" onclick="DL._addItem()">+ ' + DL.L('আইটেম যোগ করুন', 'Add item') + '</button>' +
      '<div class="form-grid mt16" style="align-items:start"><div>' +
      '<div>' + DL.flatDiscountFieldHTML(preset) + '</div>' +
      '<div class="mt8">' + DL.field('VAT (%)', 'vatPercent', { type: 'number', num: 1, oninput: 'DL._docRecalc()', value: preset.vatPercent != null ? preset.vatPercent : (DL.invCfg().vatPercent || 0) }) + '</div>' +
      '<div class="mt8">' + DL.areaField(DL.L('নোট', 'Notes'), 'notes', preset.notes || '') + '</div></div>' + totalsBoxHTML() + '</div>' +
      '<div class="rowflex mt16" style="justify-content:flex-end"><a class="btn" href="#/quotations">' + DL.L('বাতিল', 'Cancel') + '</a>' +
      '<button type="button" class="btn primary" onclick="DL._saveQuotation()">' + DL.L('কোটেশন সংরক্ষণ করুন', 'Save Quotation') + '</button></div></form></div>';
    DL._docRecalc();
  }
  DL._saveQuotation = async function () {
    if (!DL.require('quotation.create')) return;
    var v = DL.formVals(document.getElementById('invForm'));
    var items = DL.readItems();
    if (!items.length) return DL.toast(DL.L('অন্তত একটি আইটেম দিন।', 'Add at least one item.'), 'err');
    var _t0 = U.calcTotals(items, 0, v.vatPercent);
    var _flatAmt = v.flatDiscType === 'percent' ? U.round2(_t0.subtotal * Math.min(Math.max(U.toNum(v.flatDiscount), 0), 100) / 100) : U.toNum(v.flatDiscount);
    var t = U.calcTotals(items, _flatAmt, v.vatPercent);
    var cust = await DL.resolveCustomer(v);
    if (!cust) return;
    if (cust.id) v.customerId = cust.id;
    var editId = document.getElementById('f_editId').value;
    var rec;
    if (editId) {
      rec = await DL.db.get('quotations', editId);
      if (rec.status === 'invoiced') return DL.toast(DL.L('রূপান্তরিত কোটেশন সম্পাদনা করা যাবে না।', 'Converted quotation cannot be edited.'), 'err');
    } else {
      rec = { number: await DL.db.allocateNumber('quotation', DL.invCfg().quotationPrefix || 'QT', 'quotations', 'number'), createdBy: DL.state.user.id, createdByName: DL.state.user.name };
    }
    rec.customerId = v.customerId; rec.customerName = cust.name || ''; rec.customerMobile = cust.mobile || ''; rec.customerAddress = cust.address || '';
    rec.date = v.date; rec.validTill = v.validTill || ''; rec.status = v.status || 'pending'; rec.notes = v.notes;
    rec.items = items; rec.flatDiscount = t.flatDiscount; rec.flatDiscountPercent = v.flatDiscType === 'percent' ? U.toNum(v.flatDiscount) : 0; rec.vatPercent = U.toNum(v.vatPercent); rec.total = t.total; rec.totals = t;
    await DL.saveRecord('quotations', rec, !editId);
    await DL.log(editId ? 'quotation.edit' : 'quotation.create', rec.number);
    DL.toast(DL.L('কোটেশন সংরক্ষিত: ' + rec.number, 'Quotation saved: ' + rec.number));
    DL.navigate('#/quotations');
  };
  DL.views.quotations = async function (el, args) {
    args = args || [];
    if (args[0] === 'new') return quotationFormView(el, ['new']);
    if (args[0] === 'edit') return quotationFormView(el, ['edit', args[1]]);
    var qs = (await DL.db.all('quotations')).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    var f = DL._qFilter;
    var rows = qs.filter(function (q) { return f === 'all' || q.status === f; });
    function chip(k, bn, en) { return '<button class="chip' + (f === k ? ' active' : '') + '" onclick="DL._qFilter=\'' + k + '\';DL.refresh()">' + DL.L(bn, en) + '</button>'; }
    function stBadge(s) {
      var m = { pending: ['warn', 'অপেক্ষমাণ', 'Pending'], approved: ['ok', 'অনুমোদিত', 'Approved'], rejected: ['danger', 'প্রত্যাখ্যাত', 'Rejected'], invoiced: ['info', 'ইনভয়েস হয়েছে', 'Invoiced'] }[s] || ['gray', s, s];
      return '<span class="bdg ' + m[0] + '">' + DL.L(m[1], m[2]) + '</span>';
    }
    el.innerHTML = '<div class="rowflex mb16"><h2 style="margin:0" class="grow">' + DL.L('কোটেশনসমূহ', 'Quotations') + ' <span class="muted small">(' + rows.length + ')</span></h2>' +
      (DL.can('quotation.create') ? '<a class="btn primary" href="#/quotations/new">+ ' + DL.L('নতুন কোটেশন', 'New Quotation') + '</a>' : '') + '</div>' +
      '<div class="filterbar">' + chip('all', 'সব', 'All') + chip('pending', 'অপেক্ষমাণ', 'Pending') + chip('approved', 'অনুমোদিত', 'Approved') + chip('invoiced', 'ইনভয়েস হয়েছে', 'Invoiced') + chip('rejected', 'প্রত্যাখ্যাত', 'Rejected') + '</div>' +
      (rows.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('কোটেশন নং', 'Quotation #') + '</th><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('কাস্টমার', 'Customer') + '</th><th class="right">' + DL.L('মোট', 'Total') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' +
        rows.map(function (q) {
          return '<tr><td><b>' + DL.esc(q.number) + '</b></td><td>' + DL.d(q.date) + '</td><td>' + DL.esc(q.customerName || '') + '</td><td class="right">' + DL.money(q.total) + '</td><td>' + stBadge(q.status) + '</td>' +
            '<td class="row-actions"><button class="btn sm" onclick="DL.viewQuotation(\'' + q.id + '\')">' + DL.L('দেখুন', 'View') + '</button>' +
            '<button class="btn sm" onclick="DL.printInvoice(\'' + q.id + '\',\'quotation\')">' + DL.L('প্রিন্ট/PDF', 'Print/PDF') + '</button>' +
            (q.status !== 'invoiced' && DL.can('invoice.create') ? '<button class="btn sm primary" onclick="DL.convertQuotation(\'' + q.id + '\')">' + DL.L('ইনভয়েস করুন', 'Make Invoice') + '</button>' : '') +
            (DL.can('quotation.edit') && q.status !== 'invoiced' ? '<a class="btn sm" href="#/quotations/edit/' + q.id + '">' + DL.L('সম্পাদনা', 'Edit') + '</a>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="panel"><div class="empty"><div class="big">' + DL.L('কোনো কোটেশন নেই', 'No quotations') + '</div></div></div>');
  };
  DL.viewQuotation = async function (id) {
    var q = await DL.db.get('quotations', id); if (!q) return;
    DL.openModal({
      title: DL.L('কোটেশন ', 'Quotation ') + q.number, wide: true,
      body: '<div style="background:#f4f7f9;border:1px solid var(--border);border-radius:12px;padding:10px">' + DL.docHTML(q, 'quotation') + '</div>',
      buttons: [
        { text: DL.L('বন্ধ করুন', 'Close'), action: 'DL.closeModal()' },
        { text: DL.L('প্রিন্ট / PDF সেভ', 'Print / Save PDF'), cls: 'primary', action: 'DL.printInvoice(\'' + id + '\',\'quotation\')' }
      ]
    });
  };
  DL.convertQuotation = function (id) {
    DL._fromQuotation = id;
    DL.navigate('#/invoices/new');
  };

  /* ---------- QR Verification ---------- */
  async function verifyResult(vid) {
    vid = String(vid || '').trim();
    if (!vid) return '';
    var invoices = await DL.db.all('invoices');
    var inv = invoices.filter(function (i) { return i.verifyId === vid || i.number.toUpperCase() === vid.toUpperCase(); })[0];
    if (!inv) {
      return '<div class="panel" style="border-color:var(--danger)"><div class="center"><div style="font-size:19px;font-weight:800;color:var(--danger)">✕ ' + DL.L('অবৈধ / পাওয়া যায়নি', 'INVALID / NOT FOUND') + '</div>' +
        '<p class="small muted">' + DL.L('এই কোডের কোনো ইনভয়েস এই সিস্টেমে নেই। প্রতিষ্ঠানে যোগাযোগ করুন।', 'No invoice with this code exists in the system. Please contact the business.') + '</p>' +
        '<div class="mono small">' + DL.esc(vid) + '</div></div></div>';
    }
    var payments = await DL.db.all('payments');
    var st = U.invoiceStatus(inv, payments);
    var due = U.dueOf(inv, payments);
    var header, color;
    if (inv.cancelled) { header = '✕ ' + DL.L('বাতিলকৃত ইনভয়েস', 'CANCELLED INVOICE'); color = 'var(--danger)'; }
    else if (st === 'paid') { header = '✓ ' + DL.L('বৈধ — সম্পূর্ণ পরিশোধিত', 'VALID — Fully Paid'); color = 'var(--ok)'; }
    else { header = '✓ ' + DL.L('বৈধ ইনভয়েস', 'VALID INVOICE'); color = 'var(--ok)'; }
    return '<div class="panel" style="border-color:' + color + '"><div class="center mb16"><div style="font-size:19px;font-weight:800;color:' + color + '">' + header + '</div></div>' +
      '<dl class="kv">' +
      '<dt>' + DL.L('প্রতিষ্ঠান', 'Business') + '</dt><dd>' + DL.esc(DL.biz().name || 'Design Lab') + '</dd>' +
      '<dt>' + DL.L('ইনভয়েস নং', 'Invoice #') + '</dt><dd><b>' + DL.esc(inv.number) + '</b></dd>' +
      '<dt>' + DL.L('তারিখ', 'Date') + '</dt><dd>' + DL.d(inv.date) + '</dd>' +
      '<dt>' + DL.L('কাস্টমার', 'Customer') + '</dt><dd>' + DL.esc(inv.customerName || '—') + '</dd>' +
      '<dt>' + DL.L('মোট টাকা', 'Total Amount') + '</dt><dd><b>' + DL.money(inv.total) + '</b></dd>' +
      '<dt>' + DL.L('পরিশোধ', 'Payment') + '</dt><dd>' + (inv.cancelled ? DL.L('বাতিল', 'Cancelled') : DL.money(U.invoicePaid(payments, inv.id)) + ' (' + (st === 'paid' ? DL.L('সম্পূর্ণ', 'Full') : st === 'partial' ? DL.L('আংশিক — বাকি ', 'Partial — due ') + DL.money(due) : DL.L('বাকি ', 'Due ') + DL.money(due)) + ')') + '</dd>' +
      '<dt>' + DL.L('ভেরিফিকেশন কোড', 'Verification Code') + '</dt><dd style="font-family:monospace">' + DL.esc(inv.verifyId || '') + '</dd>' +
      '</dl><p class="tiny muted center mt16">' + DL.L('এই যাচাই Design Lab সফটওয়্যার দ্বারা সরবরাহকৃত। সন্দেহ হলে প্রতিষ্ঠানে কল করুন: ', 'Verified by Design Lab software. If in doubt, call the business: ') + DL.esc(DL.biz().phone || DL.biz().mobile || '') + '</p></div>';
  }
  DL.views.verifyPage = async function (el, vid) {
    if (!vid) {
      el.innerHTML = '<h2>' + DL.L('ইনভয়েস যাচাই', 'Verify Invoice') + '</h2><p class="small muted">' + DL.L('ইনভয়েসের QR কোড স্ক্যান করুন অথবা ভেরিফিকেশন কোড লিখুন।', 'Scan the invoice QR code or enter the verification code.') + '</p>' +
        '<form id="vForm"><div class="field"><label>' + DL.L('ভেরিফিকেশন কোড / ইনভয়েস নং', 'Verification code / Invoice #') + '</label><input id="vInput" placeholder="DLV-..."></div>' +
        '<button class="btn primary" style="width:100%;justify-content:center;margin-top:12px" type="submit">' + DL.L('যাচাই করুন', 'Verify') + '</button></form><div id="vResult" class="mt16"></div>';
      document.getElementById('vForm').onsubmit = async function (e) {
        e.preventDefault();
        var v = document.getElementById('vInput').value.trim();
        document.getElementById('vResult').innerHTML = await verifyResult(v);
      };
      return;
    }
    el.innerHTML = '<h2>' + DL.L('ইনভয়েস যাচাই', 'Verify Invoice') + '</h2><div class="mt16">' + (await verifyResult(vid)) + '</div>';
  };
  DL.views.verify = async function (el, args) {
    el.innerHTML = '<div class="panel" style="max-width:560px;margin:0 auto"><div id="verifyBox"></div></div>';
    await DL.views.verifyPage(document.getElementById('verifyBox'), args && args[0] ? decodeURIComponent(args[0]) : '');
  };
  DL.doVerify = function () {
    var v = (document.getElementById('vInput') || {}).value || '';
    if (v.trim()) DL.navigate('#/verify/' + encodeURIComponent(v.trim()));
  };
})(window);
