/* Design Lab - Printing Job & Order Management */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;
  var PAPER = ['A4 (210×297mm)', 'A3 (297×420mm)', 'Legal', 'Letter', 'Half Letter', '8×12 inch', '12×18 inch', 'Banner (Custom)', 'Custom Size'];
  var COLORS = ['Single Colour (1 Color)', 'CMYK (4 Color)', 'Black & White', 'Spot Colour'];
  var FINISH = ['None', 'Lamination (ম্যাট/গ্লসি)', 'Binding (স্পাইরাল/হার্ড)', 'Cutting (কাটিং)', 'Folding (ভাঁজ)', 'Die Cutting', 'Edge Colouring', 'Other'];

  function stMeta(key) { return U.JOB_STATUSES.filter(function (s) { return s.key === key; })[0] || U.JOB_STATUSES[0]; }
  function stBadge(s) {
    var m = stMeta(s);
    var cls = s === 'delivered' ? 'ok' : s === 'ready' ? 'info' : (s === 'pending' ? 'warn' : 'info');
    return '<span class="bdg ' + cls + '">' + DL.L(m.bn, m.en) + '</span>';
  }
  DL._jobFilter = 'all'; DL._jobQ = '';

  DL.views.jobs = async function (el, args) {
    args = args || [];
    if (args[0] === 'new') return jobForm(el, null);
    if (args[0] === 'edit') return jobForm(el, args[1]);
    if (args[0] === 'view' && args[1]) return jobDetail(el, args[1]);
    var jobs = (await DL.db.all('jobs')).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    var today = U.todayStr();
    var f = DL._jobFilter, q = (DL._jobQ || '').toLowerCase();
    var rows = jobs.filter(function (j) {
      if (f === 'active' && j.status === 'delivered') return false;
      else if (f !== 'all' && f !== 'active' && j.status !== f) return false;
      if (q && (j.number + ' ' + (j.title || '') + ' ' + (j.customerName || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    function chip(k, bn, en) { return '<button class="chip' + (f === k ? ' active' : '') + '" onclick="DL._jobFilter=\'' + k + '\';DL.refresh()">' + DL.L(bn, en) + '</button>'; }
    var chips = chip('all', 'সব', 'All') + chip('active', 'চলমান', 'Active') + U.JOB_STATUSES.map(function (s) { return chip(s.key, s.bn.split('(')[0].trim(), s.en); }).join('');
    el.innerHTML = '<div class="rowflex mb16"><h2 style="margin:0" class="grow">' + DL.L('প্রিন্টিং জব', 'Printing Jobs') + ' <span class="muted small">(' + rows.length + ')</span></h2>' +
      (DL.can('job.manage') ? '<a class="btn primary" href="#/jobs/new">+ ' + DL.L('নতুন জব', 'New Job') + '</a>' : '') + '</div>' +
      '<div class="searchbar"><div class="grow"><label>' + DL.L('খুঁজুন (জব নং / শিরোনাম / কাস্টমার)', 'Search (job # / title / customer)') + '</label><input id="jobSearch" value="' + DL.esc(DL._jobQ || '') + '" oninput="DL._jobQ=this.value;clearTimeout(DL._jqT);DL._jqT=setTimeout(function(){DL.refresh()},280)"></div></div>' +
      '<div class="filterbar">' + chips + '</div>' +
      (rows.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('জব নং', 'Job #') + '</th><th>' + DL.L('শিরোনাম', 'Title') + '</th><th>' + DL.L('কাস্টমার', 'Customer') + '</th><th>' + DL.L('পরিমাণ', 'Qty') + '</th><th>' + DL.L('ডেলিভারি', 'Delivery') + '</th><th class="right">' + DL.L('লাভ', 'Profit') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' +
        rows.map(function (j) {
          var od = j.deliveryDate && j.deliveryDate < today && j.status !== 'delivered';
          return '<tr><td><b>' + DL.esc(j.number) + '</b></td><td>' + DL.esc(j.title || '') + '<div class="tiny muted">' + DL.esc(j.paperSize || '') + ' • ' + DL.esc(j.color || '') + '</div></td>' +
            '<td>' + DL.esc(j.customerName || '') + '</td><td>' + DL.esc(j.qty || '') + '</td>' +
            '<td>' + DL.d(j.deliveryDate) + (od ? ' <span class="bdg danger">' + DL.L('মেয়াদোত্তীর্ণ', 'Overdue') + '</span>' : '') + '</td>' +
            '<td class="right">' + DL.money(U.round2(U.toNum(j.sellingPrice) - U.toNum(j.totalCost))) + '</td>' +
            '<td>' + stBadge(j.status) + '</td>' +
            '<td class="row-actions"><a class="btn sm" href="#/jobs/view/' + j.id + '">' + DL.L('দেখুন', 'View') + '</a>' +
            (DL.can('job.manage') ? '<a class="btn sm" href="#/jobs/edit/' + j.id + '">' + DL.L('সম্পাদনা', 'Edit') + '</a>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="panel"><div class="empty"><div class="big">' + DL.L('কোনো জব নেই', 'No jobs') + '</div></div></div>');
  };

  async function jobForm(el, editId) {
    var customers = await DL.refreshCusts();
    var invt = await DL.db.all('inventory');
    var j = editId ? await DL.db.get('jobs', editId) : null;
    if (editId && !j) { el.innerHTML = '<div class="empty">Not found</div>'; return; }
    j = j || {};
    if (!customers.length) { el.innerHTML = '<div class="panel"><div class="empty"><div class="big">' + DL.L('আগে কাস্টমার তৈরি করুন', 'Create a customer first') + '</div></div></div>'; return; }
    var custOpts = customers.map(function (c) { return '<option value="' + c.id + '"' + (c.id === j.customerId ? ' selected' : '') + '>' + DL.esc(c.name) + '</option>'; }).join('');
    var stockOpts = '<option value="">— ' + DL.L('স্টক থেকে কাটবেন না', 'No stock deduction') + ' —</option>' + invt.map(function (s2) { return '<option value="' + s2.id + '">' + DL.esc(s2.name) + ' (' + s2.qty + ' ' + DL.esc(s2.unit || '') + ')</option>'; }).join('');
    el.innerHTML = '<div class="panel"><h3>' + (editId ? DL.L('জব সম্পাদনা', 'Edit Job') + ' — ' + DL.esc(j.number) : DL.L('নতুন প্রিন্টিং জব', 'New Printing Job')) + '</h3>' +
      '<form id="jobForm"><input type="hidden" name="id" value="' + DL.esc(j.id || '') + '">' +
      '<div class="form-grid">' +
      '<div class="field"><label class="req">' + DL.L('কাস্টমার', 'Customer') + '</label><div class="rowflex" style="flex-wrap:nowrap"><select name="customerId" id="f_customerId" required style="flex:1">' + custOpts + '</select><button type="button" class="btn sm" onclick="DL.quickCustomer()">' + DL.L('+ নতুন', '+ New') + '</button></div></div>' +
      DL.field(DL.L('জবের শিরোনাম', 'Job title'), 'title', { value: j.title || '', required: true, placeholder: DL.L('যেমন: 1000টি বিজনেস কার্ড', 'e.g. 1000 Business Cards') }) +
      DL.selectField(DL.L('কাগজের সাইজ', 'Paper size'), 'paperSize', PAPER.map(function (p) { return { v: p, t: p }; }), j.paperSize || PAPER[0]) +
      DL.field(DL.L('পরিমাণ (Qty)', 'Quantity'), 'qty', { type: 'number', num: 1, value: j.qty == null ? '' : j.qty, required: true }) +
      DL.selectField(DL.L('রঙ', 'Colour'), 'color', COLORS.map(function (p) { return { v: p, t: p }; }), j.color || COLORS[0]) +
      DL.field(DL.L('ডিজাইন বিবরণ', 'Design details'), 'designDetails', { value: j.designDetails || '', placeholder: DL.L('যেমন: 300gsm, CMYK, সামনে-পেছনে', 'e.g. 300gsm, CMYK, front-back') }) +
      DL.selectField(DL.L('ফিনিশিং', 'Finishing'), 'finishing', FINISH.map(function (p) { return { v: p, t: p }; }), j.finishing || FINISH[0]) +
      DL.field(DL.L('ডেলিভারি তারিখ', 'Delivery date'), 'deliveryDate', { type: 'date', value: j.deliveryDate ? U.dateOnly(j.deliveryDate) : U.addDays(U.todayStr(), 2), required: true }) +
      DL.selectField(DL.L('অগ্রাধিকার', 'Priority'), 'priority', [{ v: 'normal', t: DL.L('স্বাভাবিক', 'Normal') }, { v: 'urgent', t: DL.L('জরুরি', 'Urgent') }], j.priority || 'normal') +
      '</div><h4 style="margin:18px 0 4px">' + DL.L('খরচ ও মূল্য (৳)', 'Cost & Price (৳)') + '</h4>' +
      '<div class="form-grid">' +
      DL.field(DL.L('ম্যাটেরিয়াল খরচ', 'Material cost'), 'materialCost', { type: 'number', num: 1, value: j.materialCost || 0 }) +
      DL.field(DL.L('প্রিন্টিং খরচ', 'Printing cost'), 'printCost', { type: 'number', num: 1, value: j.printCost || 0 }) +
      DL.field(DL.L('শ্রম খরচ', 'Labour cost'), 'labourCost', { type: 'number', num: 1, value: j.labourCost || 0 }) +
      DL.field(DL.L('অন্যান্য খরচ', 'Other cost'), 'otherCost', { type: 'number', num: 1, value: j.otherCost || 0 }) +
      DL.field(DL.L('বিক্রয় মূল্য (আনুমানিক)', 'Selling price (expected)'), 'sellingPrice', { type: 'number', num: 1, value: j.sellingPrice || 0 }) +
      (editId ? '' : '<div class="field"><label>' + DL.L('স্টক থেকে কাটুন (ঐচ্ছিক)', 'Deduct from stock (optional)') + '</label><select name="stockItemId" id="f_stockItemId">' + stockOpts + '</select></div>' +
        DL.field(DL.L('স্টক পরিমাণ কাটুন', 'Stock qty to deduct'), 'stockQty', { type: 'number', num: 1, value: 0 })) +
      DL.areaField(DL.L('জব নোট', 'Job notes'), 'notes', j.notes || '', { full: true }) +
      '</div>' +
      '<div class="rowflex mt16" style="justify-content:flex-end"><a class="btn" href="#/jobs">' + DL.L('বাতিল', 'Cancel') + '</a>' +
      '<button type="button" class="btn primary" onclick="DL._saveJob()">' + DL.L('জব সংরক্ষণ করুন', 'Save Job') + '</button></div></form></div>';
  }
  DL._saveJob = async function () {
    if (!DL.require('job.manage')) return;
    var v = DL.formVals(document.getElementById('jobForm'));
    if (!v.title) return DL.toast(DL.L('জবের শিরোনাম দিন।', 'Enter a job title.'), 'err');
    var cust = (DL._custCache || []).filter(function (c) { return c.id === v.customerId; })[0] || {};
    var isNew = !v.id;
    var rec = isNew ? { status: 'pending', history: [], createdBy: DL.state.user.id } : await DL.db.get('jobs', v.id);
    rec.customerId = v.customerId; rec.customerName = cust.name || ''; rec.customerMobile = cust.mobile || '';
    rec.title = v.title; rec.paperSize = v.paperSize; rec.qty = v.qty; rec.color = v.color;
    rec.designDetails = v.designDetails; rec.finishing = v.finishing; rec.deliveryDate = v.deliveryDate;
    rec.priority = v.priority; rec.notes = v.notes;
    rec.materialCost = U.toNum(v.materialCost); rec.printCost = U.toNum(v.printCost);
    rec.labourCost = U.toNum(v.labourCost); rec.otherCost = U.toNum(v.otherCost);
    rec.totalCost = U.round2(rec.materialCost + rec.printCost + rec.labourCost + rec.otherCost);
    rec.sellingPrice = U.toNum(v.sellingPrice);
    if (isNew) {
      rec.number = await DL.db.allocateNumber('job', DL.invCfg().jobPrefix || 'JOB', 'jobs', 'number');
      rec.history.push({ status: 'pending', at: U.nowISO(), by: DL.state.user.name, note: DL.L('জব তৈরি হয়েছে', 'Job created') });
      // stock deduction (create only), guarded
      var stockId = v.stockItemId, stockQty = U.toNum(v.stockQty);
      if (stockId && stockQty > 0) {
        var item = await DL.db.get('inventory', stockId);
        if (item) {
          if (U.toNum(item.qty) < stockQty) return DL.toast(DL.L('স্টকে পর্যাপ্ত নেই! আছে: ' + item.qty, 'Insufficient stock! Available: ' + item.qty), 'err');
          item.qty = U.stockApply(item.qty, 'out', stockQty);
          await DL.saveRecord('inventory', item, false);
          var mv = U.stampNew({ itemId: item.id, itemName: item.name, type: 'out', qty: stockQty, date: U.todayStr(), ref: rec.number, note: DL.L('জবের জন্য ব্যবহৃত', 'Used for job') + ': ' + rec.title, createdBy: DL.state.user.id });
          await DL.db.put('stockMoves', mv);
          await DL.db.enqueueSync('stockMoves', mv.id, 'create');
          rec.stockDeducted = { itemId: item.id, qty: stockQty };
        }
      }
    }
    await DL.saveRecord('jobs', rec, isNew);
    await DL.log(isNew ? 'job.create' : 'job.edit', rec.number + ' • ' + rec.title);
    DL.toast(DL.L('জব সংরক্ষিত: ' + rec.number, 'Job saved: ' + rec.number));
    DL.navigate('#/jobs/view/' + rec.id);
  };

  async function jobDetail(el, id) {
    var j = await DL.db.get('jobs', id);
    if (!j) { el.innerHTML = '<div class="empty">' + DL.L('জব পাওয়া যায়নি', 'Job not found') + '</div>'; return; }
    var today = U.todayStr();
    var od = j.deliveryDate && j.deliveryDate < today && j.status !== 'delivered';
    var profit = U.round2(U.toNum(j.sellingPrice) - U.toNum(j.totalCost));
    var idx = U.JOB_STATUSES.findIndex(function (s) { return s.key === j.status; });
    var pipe = '<div class="pipeline">' + U.JOB_STATUSES.map(function (s, i) {
      var cls = i < idx ? 'done' : i === idx ? 'now' : '';
      return '<div class="pipe-step ' + cls + '">' + (i < idx ? '✓ ' : '') + DL.L(s.bn.split('(')[0].trim(), s.en) + '</div>';
    }).join('') + '</div>';
    var hist = (j.history || []).slice().reverse().map(function (h) {
      var m = stMeta(h.status);
      return '<div class="mb8"><span class="bdg info">' + DL.L(m.bn, m.en) + '</span> <span class="small muted">' + DL.d(h.at) + ' • ' + DL.esc(h.by || '') + '</span><div class="small">' + DL.esc(h.note || '') + '</div></div>';
    }).join('');
    var statusOpts = U.JOB_STATUSES.map(function (s) { return '<option value="' + s.key + '"' + (s.key === j.status ? ' selected' : '') + '>' + DL.L(s.bn, s.en) + '</option>'; }).join('');
    el.innerHTML =
      '<div class="rowflex mb16"><a class="btn sm" href="#/jobs">← ' + DL.L('সব জব', 'All Jobs') + '</a><h2 style="margin:0" class="grow">' + DL.esc(j.number) + ' — ' + DL.esc(j.title || '') + '</h2>' + stBadge(j.status) +
      (DL.can('job.manage') ? '<a class="btn sm" href="#/jobs/edit/' + j.id + '">' + DL.L('সম্পাদনা', 'Edit') + '</a>' : '') +
      (DL.can('delivery.manage') && j.status !== 'delivered' ? '<button class="btn sm primary" onclick="DL.confirmDelivery(\'' + j.id + '\')">' + DL.L('ডেলিভারি নিশ্চিত করুন', 'Confirm Delivery') + '</button>' : '') + '</div>' +
      (od ? '<div class="panel mb16" style="border-color:var(--danger)"><b style="color:var(--danger)">⚠ ' + DL.L('মেয়াদোত্তীর্ণ জব!', 'Overdue job!') + '</b> ' + DL.L('ডেলিভারি তারিখ ছিল ', 'Delivery date was ') + DL.d(j.deliveryDate) + ' (' + U.diffDays(U.todayStr(), j.deliveryDate) * -1 + ' ' + DL.L('দিন আগে', 'days ago') + ')</div>' : '') +
      '<div class="panel mb16">' + pipe +
      (DL.can('job.manage') ? '<div class="rowflex mt8"><div style="min-width:220px;flex:0 1 300px"><label>' + DL.L('স্ট্যাটাস বদলান', 'Change status') + '</label><select id="jobStatusSel">' + statusOpts + '</select></div>' +
        '<button class="btn" onclick="DL.setJobStatus(\'' + j.id + '\')">' + DL.L('আপডেট করুন', 'Update') + '</button>' +
        (j.status !== 'delivered' ? '<button class="btn" onclick="DL.advanceJob(\'' + j.id + '\',\'' + j.status + '\')">' + DL.L('পরবর্তী ধাপ →', 'Next step →') + '</button>' : '') + '</div>' : '') +
      '</div>' +
      '<div class="grid2"><div class="panel"><h3>' + DL.L('জব বিবরণ', 'Job Details') + '</h3><dl class="kv">' +
        '<dt>' + DL.L('কাস্টমার', 'Customer') + '</dt><dd>' + DL.esc(j.customerName || '') + ' (' + DL.esc(j.customerMobile || '') + ')</dd>' +
        '<dt>' + DL.L('কাগজের সাইজ', 'Paper size') + '</dt><dd>' + DL.esc(j.paperSize || '—') + '</dd>' +
        '<dt>' + DL.L('পরিমাণ', 'Quantity') + '</dt><dd>' + DL.esc(j.qty || '—') + '</dd>' +
        '<dt>' + DL.L('রঙ', 'Colour') + '</dt><dd>' + DL.esc(j.color || '—') + '</dd>' +
        '<dt>' + DL.L('ডিজাইন', 'Design') + '</dt><dd>' + DL.esc(j.designDetails || '—') + '</dd>' +
        '<dt>Finishing</dt><dd>' + DL.esc(j.finishing || '—') + '</dd>' +
        '<dt>' + DL.L('ডেলিভারি তারিখ', 'Delivery date') + '</dt><dd>' + DL.d(j.deliveryDate) + '</dd>' +
        '<dt>' + DL.L('অগ্রাধিকার', 'Priority') + '</dt><dd>' + DL.esc(j.priority || 'normal') + '</dd>' +
        (j.notes ? '<dt>' + DL.L('নোট', 'Notes') + '</dt><dd>' + DL.esc(j.notes) + '</dd>' : '') +
        (j.delivery && j.delivery.confirmedAt ? '<dt>' + DL.L('ডেলিভারি', 'Delivered') + '</dt><dd>' + DL.d(j.delivery.at) + ' • ' + DL.esc(j.delivery.to || '') + '</dd>' : '') +
      '</dl></div>' +
      '<div class="panel"><h3>' + DL.L('খরচ ও লাভ', 'Cost & Profit') + '</h3><div class="totbox">' +
        '<div class="r"><span>' + DL.L('ম্যাটেরিয়াল', 'Material') + '</span><b>' + DL.money(j.materialCost) + '</b></div>' +
        '<div class="r"><span>' + DL.L('প্রিন্টিং', 'Printing') + '</span><b>' + DL.money(j.printCost) + '</b></div>' +
        '<div class="r"><span>' + DL.L('শ্রম', 'Labour') + '</span><b>' + DL.money(j.labourCost) + '</b></div>' +
        '<div class="r"><span>' + DL.L('অন্যান্য', 'Other') + '</span><b>' + DL.money(j.otherCost) + '</b></div>' +
        '<div class="r"><span>' + DL.L('মোট খরচ', 'Total Cost') + '</span><b>' + DL.money(j.totalCost) + '</b></div>' +
        '<div class="r"><span>' + DL.L('বিক্রয় মূল্য', 'Selling Price') + '</span><b>' + DL.money(j.sellingPrice) + '</b></div>' +
        '<div class="r grand"><span>' + DL.L('লাভ', 'Profit') + '</span><b style="color:' + (profit >= 0 ? 'var(--ok)' : 'var(--danger)') + '">' + DL.money(profit) + '</b></div></div>' +
        (DL.can('invoice.create') ? '<button class="btn primary mt16" onclick="DL._presetCustomerId=\'' + j.customerId + '\';DL.navigate(\'#/invoices/new\')">' + DL.L('এই জব থেকে ইনভয়েস করুন', 'Invoice from this job') + '</button>' : '') +
      '</div></div>' +
      '<div class="panel mt16"><h3>' + DL.L('জব ইতিহাস', 'Job History') + '</h3>' + (hist || '<div class="empty">' + DL.L('ইতিহাস নেই', 'No history') + '</div>') + '</div>';
  }
  DL.setJobStatus = async function (id) {
    if (!DL.require('job.manage')) return;
    var sel = document.getElementById('jobStatusSel');
    var j = await DL.db.get('jobs', id);
    var ns = sel.value;
    if (ns === j.status) return DL.toast(DL.L('স্ট্যাটাস একই আছে।', 'Status unchanged.'), 'warn');
    j.status = ns;
    j.history = j.history || [];
    j.history.push({ status: ns, at: U.nowISO(), by: DL.state.user.name, note: DL.L('স্ট্যাটাস পরিবর্তন', 'Status changed') });
    await DL.saveRecord('jobs', j, false);
    await DL.log('job.status', j.number + ' → ' + ns);
    DL.toast(DL.L('স্ট্যাটাস আপডেট: ' + stMeta(ns).en, 'Status updated: ' + stMeta(ns).en));
    DL.refresh();
  };
  DL.advanceJob = async function (id, cur) {
    var idx = U.JOB_STATUSES.findIndex(function (s) { return s.key === cur; });
    if (idx < 0 || idx >= U.JOB_STATUSES.length - 1) return;
    var ns = U.JOB_STATUSES[idx + 1].key;
    var sel = document.getElementById('jobStatusSel'); if (sel) sel.value = ns;
    DL.setJobStatus(id);
  };
  DL.deleteJob = function (id) {
    if (!DL.require('job.manage')) return;
    DL.confirmBox(DL.L('জব মুছবেন?', 'Delete job?'), DL.L('জবটি মুছে ফেলা হবে। স্টক কাটা থাকলে ফেরত দেওয়া হবে না — প্রয়োজনে ম্যানুয়ালি স্টক ইন করুন।', 'The job will be deleted. Any deducted stock is NOT auto-restored — re-add it manually if needed.'), async function () {
      await DL.deleteRecord('jobs', id);
      await DL.log('job.delete', id);
      DL.toast(DL.L('জব মোছা হয়েছে।', 'Job deleted.'), 'warn');
      DL.navigate('#/jobs');
    });
  };
})(window);
