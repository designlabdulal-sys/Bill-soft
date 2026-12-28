/* Design Lab - Customer Management + Ledger */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  DL.customerForm = function (cust, onSave) {
    cust = cust || {};
    DL._custSaveCb = onSave;
    DL.openModal({
      title: cust.id ? DL.L('কাস্টমার সম্পাদনা', 'Edit Customer') : DL.L('নতুন কাস্টমার', 'New Customer'),
      body: '<form id="custForm"><div class="form-grid">' +
        DL.field(DL.L('নাম', 'Name'), 'name', { value: cust.name || '', required: true }) +
        DL.field(DL.L('মোবাইল নম্বর', 'Mobile'), 'mobile', { value: cust.mobile || '', placeholder: '01XXXXXXXXX' }) +
        DL.field(DL.L('ইমেইল', 'Email'), 'email', { type: 'email', value: cust.email || '' }) +
        DL.field(DL.L('প্রতিষ্ঠান (ঐচ্ছিক)', 'Company (optional)'), 'company', { value: cust.company || '' }) +
        DL.areaField(DL.L('ঠিকানা', 'Address'), 'address', cust.address || '', { full: true }) +
        DL.areaField(DL.L('নোট', 'Notes'), 'notes', cust.notes || '', { full: true, rows: 2 }) +
        '</div><input type="hidden" name="id" value="' + DL.esc(cust.id || '') + '"></form>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('সংরক্ষণ করুন', 'Save'), cls: 'primary', action: 'DL._saveCustomer()' }
      ]
    });
    setTimeout(function () { var f = document.getElementById('f_name'); if (f) f.focus(); }, 50);
  };
  DL._saveCustomer = async function () {
    var v = DL.formVals(document.getElementById('custForm'));
    if (!v.name) return DL.toast(DL.L('নামের ঘরটি আবশ্যক।', 'Name is required.'), 'err');
    var isNew = !v.id;
    var rec = isNew ? { createdBy: DL.state.user.id } : await DL.db.get('customers', v.id);
    Object.assign(rec, { name: v.name, mobile: v.mobile, email: v.email, company: v.company, address: v.address, notes: v.notes });
    await DL.saveRecord('customers', rec, isNew);
    await DL.refreshCusts();
    await DL.log(isNew ? 'customer.create' : 'customer.edit', rec.name);
    DL.closeModal();
    DL.toast(DL.L('কাস্টমার সংরক্ষিত: ' + rec.name, 'Customer saved: ' + rec.name));
    if (DL._custSaveCb) { var cb = DL._custSaveCb; DL._custSaveCb = null; cb(rec); }
    DL.refresh();
  };
  DL.newCustomer = function () { if (DL.require('customer.manage')) DL.customerForm(null); };
  DL.quickCustomer = function () {
    DL.customerForm(null, function (rec) {
      DL._custAdded(rec.id);
      DL.toast(DL.L('নতুন কাস্টমার যোগ হয়েছে: ' + rec.name, 'New customer added: ' + rec.name));
    });
  };
  DL.editCustomer = function (id) {
    if (!DL.require('customer.manage')) return;
    DL.db.get('customers', id).then(function (c) { DL.customerForm(c); });
  };
  DL.deleteCustomer = async function (id) {
    if (!DL.require('customer.manage')) return;
    var invs = await DL.db.all('invoices');
    if (invs.some(function (i) { return i.customerId === id; })) return DL.toast(DL.L('এই কাস্টমারের ইনভয়েস আছে — মুছে ফেলা যাবে না।', 'This customer has invoices and cannot be deleted.'), 'err');
    DL.confirmBox(DL.L('কাস্টমার মুছবেন?', 'Delete customer?'), DL.L('কাস্টমার মুছে ফেলা হবে।', 'The customer will be deleted.'), async function () {
      await DL.deleteRecord('customers', id);
      await DL.refreshCusts();
      DL.toast(DL.L('কাস্টমার মোছা হয়েছে।', 'Customer deleted.'), 'warn');
      DL.refresh();
    });
  };

  async function customerDetail(el, id) {
    var cust = await DL.db.get('customers', id);
    if (!cust) { el.innerHTML = '<div class="empty">' + DL.L('কাস্টমার পাওয়া যায়নি', 'Customer not found') + '</div>'; return; }
    var invoices = (await DL.db.all('invoices')).filter(function (i) { return i.customerId === id; });
    var payments = (await DL.db.all('payments')).filter(function (p) { return p.customerId === id; });
    var jobs = (await DL.db.all('jobs')).filter(function (j) { return j.customerId === id; });
    var allPayments = await DL.db.all('payments');
    var purchase = U.round2(invoices.filter(function (i) { return !i.cancelled; }).reduce(function (s, i) { return s + U.toNum(i.total); }, 0));
    var paid = U.round2(payments.filter(function (p) { return p.type === 'receive' && !p.cancelled; }).reduce(function (s, p) { return s + U.toNum(p.amount); }, 0));
    var due = U.round2(invoices.filter(function (i) { return !i.cancelled; }).reduce(function (s, i) { return s + U.dueOf(i, allPayments); }, 0));
    // Ledger: invoices (+), payments (-), chronological with running balance
    var entries = [];
    invoices.forEach(function (i) { if (!i.cancelled) entries.push({ date: U.dateOnly(i.date), label: DL.L('ইনভয়েস ', 'Invoice ') + i.number, debit: U.toNum(i.total), credit: 0, ref: '#/invoices' }); });
    payments.forEach(function (p) { if (p.type === 'receive' && !p.cancelled) entries.push({ date: U.dateOnly(p.date), label: DL.L('পেমেন্ট (', 'Payment (') + (p.method || '') + ')', debit: 0, credit: U.toNum(p.amount), ref: '#/payments' }); });
    entries.sort(function (a, b) { return a.date.localeCompare(b.date); });
    var bal = 0;
    var ledgerRows = entries.map(function (e) {
      bal = U.round2(bal + e.debit - e.credit);
      return '<tr><td>' + DL.d(e.date) + '</td><td>' + DL.esc(e.label) + '</td><td class="right">' + (e.debit ? DL.money(e.debit) : '—') + '</td><td class="right">' + (e.credit ? DL.money(e.credit) : '—') + '</td><td class="right"><b>' + DL.money(bal) + '</b></td></tr>';
    }).join('');

    el.innerHTML =
      '<div class="rowflex mb16"><a class="btn sm" href="#/customers">← ' + DL.L('কাস্টমার তালিকা', 'All Customers') + '</a><h2 style="margin:0" class="grow">' + DL.esc(cust.name) + '</h2>' +
      (DL.can('invoice.create') ? '<button class="btn sm primary" onclick="DL._presetCustomerId=\'' + cust.id + '\';DL.navigate(\'#/invoices/new\')">' + DL.L('+ ইনভয়েস', '+ Invoice') + '</button>' : '') +
      (DL.can('payment.receive') ? '<button class="btn sm" onclick="DL._payPresetCustomer=\'' + cust.id + '\';DL.navigate(\'#/payments\')">' + DL.L('পেমেন্ট নিন', 'Receive Payment') + '</button>' : '') +
      (DL.can('customer.manage') ? '<button class="btn sm" onclick="DL.editCustomer(\'' + cust.id + '\')">' + DL.L('সম্পাদনা', 'Edit') + '</button>' : '') + '</div>' +
      '<div class="panel mb16"><div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">' +
        '<div><label>' + DL.L('মোবাইল', 'Mobile') + '</label><div>' + DL.esc(cust.mobile || '—') + '</div></div>' +
        '<div><label>' + DL.L('ইমেইল', 'Email') + '</label><div>' + DL.esc(cust.email || '—') + '</div></div>' +
        '<div><label>' + DL.L('প্রতিষ্ঠান', 'Company') + '</label><div>' + DL.esc(cust.company || '—') + '</div></div>' +
        '<div><label>' + DL.L('ঠিকানা', 'Address') + '</label><div>' + DL.esc(cust.address || '—') + '</div></div>' +
      '</div>' +
      '<div class="stat-grid mt16" style="margin-bottom:0">' +
        '<div class="stat"><div class="lbl">' + DL.L('মোট ক্রয়', 'Total Purchase') + '</div><div class="val">' + DL.money(purchase) + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('মোট পরিশোধ', 'Total Paid') + '</div><div class="val green">' + DL.money(paid) + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('মোট বাকি', 'Total Due') + '</div><div class="val amber">' + DL.money(due) + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('অর্ডার সংখ্যা', 'Orders') + '</div><div class="val">' + invoices.filter(function (i) { return !i.cancelled; }).length + ' / ' + jobs.length + ' জব</div></div>' +
      '</div></div>' +
      '<div class="grid2"><div class="panel"><h3>' + DL.L('কাস্টমার লেজার (চলতি হিসাব)', 'Customer Ledger') + '</h3>' +
        (entries.length ? '<div class="tbl-wrap" style="border:none"><table><thead><tr><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('বিবরণ', 'Description') + '</th><th class="right">' + DL.L('ডেবিট', 'Debit') + '</th><th class="right">' + DL.L('ক্রেডিট', 'Credit') + '</th><th class="right">' + DL.L('ব্যালান্স', 'Balance') + '</th></tr></thead><tbody>' + ledgerRows + '</tbody></table></div>' : '<div class="empty"><div class="big">' + DL.L('লেনদেন নেই', 'No transactions') + '</div></div>') +
      '</div><div class="panel"><h3>' + DL.L('পূর্ববর্তী অর্ডার / ইনভয়েস', 'Previous Orders / Invoices') + '</h3>' +
        (invoices.length ? '<table><thead><tr><th>' + DL.L('নং', '#') + '</th><th>' + DL.L('তারিখ', 'Date') + '</th><th class="right">' + DL.L('টাকা', 'Amount') + '</th><th></th></tr></thead><tbody>' +
          invoices.map(function (i) { return '<tr><td>' + DL.esc(i.number) + '</td><td>' + DL.d(i.date) + '</td><td class="right">' + DL.money(i.total) + '</td><td><button class="btn sm" onclick="DL.viewInvoice(\'' + i.id + '\')">' + DL.L('দেখুন', 'View') + '</button></td></tr>'; }).join('') + '</tbody></table>'
          : '<div class="empty"><div class="big">' + DL.L('কোনো অর্ডার নেই', 'No orders yet') + '</div></div>') +
        (jobs.length ? '<h4 class="mt16">' + DL.L('প্রিন্টিং জবসমূহ', 'Printing Jobs') + '</h4>' + jobs.map(function (j) {
          return '<div class="rowflex mb8" style="justify-content:space-between"><span><b>' + DL.esc(j.number) + '</b> — ' + DL.esc(j.title || '') + '</span><a class="btn sm" href="#/jobs/view/' + j.id + '">' + DL.L('দেখুন', 'View') + '</a></div>';
        }).join('') : '') +
      '</div></div>';
  }

  DL._custSearch = '';
  DL.views.customers = async function (el, args) {
    args = args || [];
    if (args[0]) return customerDetail(el, args[0]);
    var list = (await DL.refreshCusts()).slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    var payments = await DL.db.all('payments');
    var invoices = await DL.db.all('invoices');
    var q = (DL._custSearch || '').toLowerCase();
    var rows = list.filter(function (c) {
      if (!q) return true;
      return (c.name + ' ' + (c.mobile || '') + ' ' + (c.email || '')).toLowerCase().indexOf(q) >= 0;
    });
    el.innerHTML = '<div class="rowflex mb16"><h2 style="margin:0" class="grow">' + DL.L('কাস্টমারসমূহ', 'Customers') + ' <span class="muted small">(' + rows.length + ')</span></h2>' +
      (DL.can('customer.manage') ? '<button class="btn primary" onclick="DL.newCustomer()">+ ' + DL.L('নতুন কাস্টমার', 'New Customer') + '</button>' : '') + '</div>' +
      '<div class="searchbar"><div class="grow"><label>' + DL.L('খুঁজুন (নাম / মোবাইল / ইমেইল)', 'Search (name / mobile / email)') + '</label><input id="custSearch" value="' + DL.esc(DL._custSearch || '') + '" placeholder="01..." oninput="DL._custSearch=this.value;clearTimeout(DL._csT);DL._csT=setTimeout(function(){DL.refresh()},280)"></div></div>' +
      (rows.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('নাম', 'Name') + '</th><th>' + DL.L('মোবাইল', 'Mobile') + '</th><th class="right">' + DL.L('মোট ক্রয়', 'Purchases') + '</th><th class="right">' + DL.L('বাকি', 'Due') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' +
        rows.map(function (c) {
          var cinv = invoices.filter(function (i) { return i.customerId === c.id && !i.cancelled; });
          var pur = U.round2(cinv.reduce(function (s, i) { return s + U.toNum(i.total); }, 0));
          var due = U.round2(cinv.reduce(function (s, i) { return s + U.dueOf(i, payments); }, 0));
          return '<tr><td><b><a href="#/customers/' + c.id + '">' + DL.esc(c.name) + '</a></b>' + (c.company ? '<div class="tiny muted">' + DL.esc(c.company) + '</div>' : '') + '</td><td>' + DL.esc(c.mobile || '—') + '</td>' +
            '<td class="right">' + DL.money(pur) + '</td><td class="right">' + (due > 0 ? '<span class="bdg warn">' + DL.money(due) + '</span>' : DL.money(0)) + '</td>' +
            '<td class="row-actions"><a class="btn sm" href="#/customers/' + c.id + '">' + DL.L('বিস্তারিত', 'Details') + '</a>' +
            (DL.can('customer.manage') ? '<button class="btn sm" onclick="DL.editCustomer(\'' + c.id + '\')">' + DL.L('সম্পাদনা', 'Edit') + '</button>' : '') +
            (DL.can('customer.manage') ? '<button class="btn sm danger" onclick="DL.deleteCustomer(\'' + c.id + '\')">' + DL.L('মুছুন', 'Delete') + '</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="panel"><div class="empty"><div class="big">' + DL.L('কোনো কাস্টমার পাওয়া যায়নি', 'No customers found') + '</div></div></div>');
    var si = document.getElementById('custSearch');
    if (si && document.activeElement !== si) { /* keep focus naturally on typing */ }
  };
})(window);
