/* Design Lab - Products & Services */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;
  var CATS = ['Printing (ছাপা)', 'Design (ডিজাইন)', 'Paper (কাগজ)', 'Card (কার্ড)', 'Banner & Flex', 'Packaging', 'Other (অন্যান্য)'];
  var UNITS = ['pc (পিস)', 'set (সেট)', 'hour (ঘণ্টা)', 'sqft (বর্গফুট)', 'ream (রিম)', 'kg (কেজি)', 'dozen (ডজন)'];

  DL.productForm = function (p) {
    p = p || {};
    DL.openModal({
      title: p.id ? DL.L('পণ্য/সার্ভিস সম্পাদনা', 'Edit Product/Service') : DL.L('নতুন পণ্য/সার্ভিস', 'New Product/Service'),
      body: '<form id="prodForm"><div class="form-grid">' +
        DL.field(DL.L('নাম', 'Name'), 'name', { value: p.name || '', required: true, full: true, hint: DL.L('যেমন: বিজনেস কার্ড (300gsm)', 'e.g. Business Card (300gsm)') }) +
        DL.selectField(DL.L('ধরন', 'Type'), 'type', [{ v: 'product', t: DL.L('পণ্য (Product)', 'Product') }, { v: 'service', t: DL.L('সার্ভিস (Service)', 'Service') }], p.type || 'product', { required: true }) +
        DL.selectField(DL.L('ক্যাটাগরি', 'Category'), 'category', CATS.map(function (c) { return { v: c, t: c }; }), p.category || CATS[0]) +
        DL.selectField(DL.L('একক', 'Unit'), 'unit', UNITS.map(function (c) { return { v: c, t: c }; }), p.unit || UNITS[0]) +
        DL.field(DL.L('বিক্রয় দর (৳)', 'Selling rate ৳'), 'rate', { type: 'number', value: p.rate == null ? '' : p.rate, required: true }) +
        DL.field(DL.L('খরচ (৳)', 'Cost ৳'), 'cost', { type: 'number', value: p.cost == null ? 0 : p.cost }) +
        DL.areaField(DL.L('বিবরণ', 'Description'), 'desc', p.desc || '', { full: true, rows: 2 }) +
        '<div class="field full"><label><input type="checkbox" name="active" id="f_active" style="width:auto;margin-right:8px" ' + (p.active === false ? '' : 'checked') + '>' + DL.L('সক্রিয় (ইনভয়েসে দেখাবে)', 'Active (show in invoices)') + '</label></div>' +
        '</div><input type="hidden" name="id" value="' + DL.esc(p.id || '') + '"></form>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('সংরক্ষণ করুন', 'Save'), cls: 'primary', action: 'DL._saveProduct()' }
      ]
    });
  };
  DL._saveProduct = async function () {
    var v = DL.formVals(document.getElementById('prodForm'));
    if (!v.name) return DL.toast(DL.L('নাম আবশ্যক।', 'Name is required.'), 'err');
    var isNew = !v.id;
    var rec = isNew ? {} : await DL.db.get('products', v.id);
    rec.name = v.name; rec.type = v.type; rec.category = v.category; rec.unit = v.unit;
    rec.rate = U.toNum(v.rate); rec.cost = U.toNum(v.cost); rec.desc = v.desc;
    var chk = document.getElementById('f_active');
    rec.active = chk ? chk.checked : true;
    await DL.saveRecord('products', rec, isNew);
    await DL.log(isNew ? 'product.create' : 'product.edit', rec.name);
    DL.closeModal();
    DL.toast(DL.L('সংরক্ষিত হয়েছে: ' + rec.name, 'Saved: ' + rec.name));
    DL.refresh();
  };
  DL.toggleProduct = async function (id) {
    var p = await DL.db.get('products', id);
    p.active = p.active === false ? true : false;
    await DL.saveRecord('products', p, false);
    DL.toast(DL.L(p.active ? 'সক্রিয় করা হয়েছে' : 'নিষ্ক্রিয় করা হয়েছে', p.active ? 'Activated' : 'Deactivated') + ': ' + p.name);
    DL.refresh();
  };
  DL.deleteProduct = function (id) {
    if (!DL.require('product.manage')) return;
    DL.confirmBox(DL.L('পণ্য মুছবেন?', 'Delete product?'), DL.L('পণ্যটি মুছে ফেলা হবে (আগের ইনভয়েসে নাম সংরক্ষিত থাকবে)।', 'The item will be deleted (past invoices keep their snapshot names).'), async function () {
      await DL.deleteRecord('products', id);
      DL.toast(DL.L('মোছা হয়েছে।', 'Deleted.'), 'warn');
      DL.refresh();
    });
  };
  DL._prodFilter = 'all'; DL._prodQ = '';
  DL.views.products = async function (el) {
    var list = (await DL.db.all('products')).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var f = DL._prodFilter, q = (DL._prodQ || '').toLowerCase();
    var rows = list.filter(function (p) {
      if (f !== 'all' && p.type !== f) return false;
      if (q && (p.name + ' ' + (p.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    function chip(k, bn, en) { return '<button class="chip' + (f === k ? ' active' : '') + '" onclick="DL._prodFilter=\'' + k + '\';DL.refresh()">' + DL.L(bn, en) + '</button>'; }
    el.innerHTML = '<div class="rowflex mb16"><h2 style="margin:0" class="grow">' + DL.L('পণ্য ও সার্ভিস', 'Products & Services') + ' <span class="muted small">(' + rows.length + ')</span></h2>' +
      (DL.can('product.manage') ? '<button class="btn primary" onclick="DL.productForm(null)">+ ' + DL.L('নতুন পণ্য/সার্ভিস', 'New Product/Service') + '</button>' : '') + '</div>' +
      '<div class="searchbar"><div class="grow"><label>' + DL.L('খুঁজুন', 'Search') + '</label><input id="prodSearch" value="' + DL.esc(DL._prodQ || '') + '" oninput="DL._prodQ=this.value;clearTimeout(DL._pqT);DL._pqT=setTimeout(function(){DL.refresh()},280)"></div></div>' +
      '<div class="filterbar">' + chip('all', 'সব', 'All') + chip('product', 'পণ্য', 'Products') + chip('service', 'সার্ভিস', 'Services') + '</div>' +
      (rows.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('নাম', 'Name') + '</th><th>' + DL.L('ধরন/ক্যাটাগরি', 'Type/Category') + '</th><th>' + DL.L('একক', 'Unit') + '</th><th class="right">' + DL.L('দর', 'Rate') + '</th><th class="right">' + DL.L('খরচ', 'Cost') + '</th><th class="right">' + DL.L('লাভ', 'Profit') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' +
        rows.map(function (p) {
          var profit = U.round2(U.toNum(p.rate) - U.toNum(p.cost || 0));
          var pct = U.toNum(p.rate) > 0 ? Math.round(profit / U.toNum(p.rate) * 100) : 0;
          return '<tr' + (p.active === false ? ' style="opacity:.55"' : '') + '><td><b>' + DL.esc(p.name) + '</b>' + (p.desc ? '<div class="tiny muted">' + DL.esc(p.desc) + '</div>' : '') + '</td>' +
            '<td><span class="bdg ' + (p.type === 'service' ? 'info' : 'gray') + '">' + DL.esc(p.type === 'service' ? 'Service' : 'Product') + '</span> <span class="small">' + DL.esc(p.category || '') + '</span></td>' +
            '<td>' + DL.esc(p.unit || '') + '</td><td class="right">' + DL.money(p.rate) + '</td><td class="right">' + DL.money(p.cost || 0) + '</td>' +
            '<td class="right"><span style="color:' + (profit >= 0 ? 'var(--ok)' : 'var(--danger)') + '">' + DL.money(profit) + ' (' + pct + '%)</span></td>' +
            '<td>' + (p.active === false ? '<span class="bdg gray">' + DL.L('নিষ্ক্রিয়', 'Inactive') + '</span>' : '<span class="bdg ok">' + DL.L('সক্রিয়', 'Active') + '</span>') + '</td>' +
            '<td class="row-actions">' + (DL.can('product.manage') ?
              '<button class="btn sm" onclick="DL.productFormById(\'' + p.id + '\')">' + DL.L('সম্পাদনা', 'Edit') + '</button>' +
              '<button class="btn sm" onclick="DL.toggleProduct(\'' + p.id + '\')">' + DL.L(p.active === false ? 'সক্রিয় করুন' : 'নিষ্ক্রিয় করুন', p.active === false ? 'Activate' : 'Deactivate') + '</button>' +
              '<button class="btn sm danger" onclick="DL.deleteProduct(\'' + p.id + '\')">' + DL.L('মুছুন', 'Delete') + '</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="panel"><div class="empty"><div class="big">' + DL.L('কোনো পণ্য/সার্ভিস নেই', 'No products/services yet') + '</div><p class="small">' + DL.L('প্রিন্টিং পণ্য ও ডিজাইন সার্ভিস যোগ করুন — ইনভয়েসে দ্রুত ব্যবহার হবে।', 'Add printing products and design services — they will appear quickly in invoices.') + '</p></div></div>');
  };
  DL.productFormById = async function (id) { if (DL.require('product.manage')) DL.productForm(await DL.db.get('products', id)); };
})(window);
