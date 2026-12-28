/* Design Lab - Reports & Analytics (+ CSV/Excel export) */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  DL._rpt = DL._rpt || { type: 'sales', range: 'month', from: '', to: '' };
  function rangeDates() {
    var r = DL._rpt.range, today = U.todayStr();
    if (r === 'today') return { from: today, to: today };
    if (r === 'week') return { from: U.addDays(today, -6), to: today };
    if (r === 'year') return { from: today.slice(0, 4) + '-01-01', to: today.slice(0, 4) + '-12-31' };
    if (r === 'custom' && DL._rpt.from && DL._rpt.to) return { from: DL._rpt.from, to: DL._rpt.to };
    return { from: today.slice(0, 7) + '-01', to: today };
  }
  function inRange(dateStr, rd) { var d = U.dateOnly(dateStr); return d >= rd.from && d <= rd.to; }

  async function buildReport(type, rd) {
    var invoices = (await DL.db.all('invoices')).filter(function (i) { return !i.cancelled; });
    var payments = await DL.db.all('payments');
    var txs = await DL.db.all('transactions');
    var jobs = await DL.db.all('jobs');
    var customers = await DL.db.all('customers');
    var inv = await DL.db.all('inventory');
    var emps = await DL.db.all('employees');
    var H = [], rows = [], total = 0;
    if (type === 'sales') {
      H = [DL.L('ইনভয়েস', 'Invoice'), DL.L('তারিখ', 'Date'), DL.L('কাস্টমার', 'Customer'), DL.L('মোট', 'Total'), DL.L('পরিশোধ', 'Paid'), DL.L('বাকি', 'Due'), DL.L('স্ট্যাটাস', 'Status')];
      invoices.filter(function (i) { return inRange(i.date, rd); }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).forEach(function (i) {
        var paid = U.invoicePaid(payments, i.id), due = U.dueOf(i, payments);
        total = U.round2(total + U.toNum(i.total));
        rows.push([i.number, U.dateOnly(i.date), i.customerName || '', U.fmtMoney2(i.total), U.fmtMoney2(paid), U.fmtMoney2(due), U.invoiceStatus(i, payments)]);
      });
      return { headers: H, rows: rows, totalLabel: DL.L('মোট বিক্রয়', 'Total Sales'), total: total };
    }
    if (type === 'payments') {
      H = [DL.L('রিসিট', 'Receipt'), DL.L('তারিখ', 'Date'), DL.L('কাস্টমার', 'Customer'), DL.L('ইনভয়েস', 'Invoice'), DL.L('মাধ্যম', 'Method'), DL.L('টাকা', 'Amount'), DL.L('স্ট্যাটাস', 'Status')];
      payments.filter(function (p) { return inRange(p.date, rd); }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).forEach(function (p) {
        var iv = invoices.filter(function (i) { return i.id === p.invoiceId; })[0];
        if (!p.cancelled) total = U.round2(total + U.toNum(p.amount));
        rows.push([p.number || '', U.dateOnly(p.date), p.customerName || '', iv ? iv.number : 'Advance', p.method || '', U.fmtMoney2(p.amount), p.cancelled ? 'VOID' : 'OK']);
      });
      return { headers: H, rows: rows, totalLabel: DL.L('মোট আদায়', 'Total Collected'), total: total };
    }
    if (type === 'expenses') {
      H = [DL.L('তারিখ', 'Date'), DL.L('ক্যাটাগরি', 'Category'), DL.L('বিবরণ', 'Note'), DL.L('মাধ্যম', 'Method'), DL.L('টাকা', 'Amount')];
      txs.filter(function (t) { return t.type === 'expense' && inRange(t.date, rd); }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).forEach(function (t) {
        total = U.round2(total + U.toNum(t.amount));
        rows.push([U.dateOnly(t.date), t.category, t.note || '', t.method || '', U.fmtMoney2(t.amount)]);
      });
      return { headers: H, rows: rows, totalLabel: DL.L('মোট ব্যয়', 'Total Expense'), total: total };
    }
    if (type === 'due') {
      H = [DL.L('ইনভয়েস', 'Invoice'), DL.L('তারিখ', 'Date'), DL.L('শেষ তারিখ', 'Due Date'), DL.L('কাস্টমার', 'Customer'), DL.L('মোবাইল', 'Mobile'), DL.L('বাকি', 'Due')];
      invoices.map(function (i) { return { i: i, due: U.dueOf(i, payments) }; }).filter(function (x) { return x.due > 0; })
        .sort(function (a, b) { return String(a.i.dueDate || '9999').localeCompare(String(b.i.dueDate || '9999')); }).forEach(function (x) {
          total = U.round2(total + x.due);
          rows.push([x.i.number, U.dateOnly(x.i.date), x.i.dueDate || '', x.i.customerName || '', x.i.customerMobile || '', U.fmtMoney2(x.due)]);
        });
      return { headers: H, rows: rows, totalLabel: DL.L('মোট বাকি (বর্তমান)', 'Total Due (current)'), total: total, note: DL.L('এটি বর্তমান স্ন্যাপশট — নির্বাচিত সময়কাল দ্বারা প্রভাবিত নয়।', 'This is a current snapshot — not affected by the selected period.') };
    }
    if (type === 'customers') {
      H = [DL.L('কাস্টমার', 'Customer'), DL.L('মোবাইল', 'Mobile'), DL.L('ক্রয় (সময়কালে)', 'Purchase (period)'), DL.L('পরিশোধ (মোট)', 'Paid (total)'), DL.L('বাকি (বর্তমান)', 'Due (now)')];
      customers.forEach(function (c) {
        var cinv = invoices.filter(function (i) { return i.customerId === c.id; });
        var purP = U.round2(cinv.filter(function (i) { return inRange(i.date, rd); }).reduce(function (s, i) { return s + U.toNum(i.total); }, 0));
        var paid = U.round2(payments.filter(function (p) { return p.customerId === c.id && p.type === 'receive' && !p.cancelled; }).reduce(function (s, p) { return s + U.toNum(p.amount); }, 0));
        var due = U.round2(cinv.reduce(function (s, i) { return s + U.dueOf(i, payments); }, 0));
        if (purP === 0 && paid === 0 && due === 0) return;
        total = U.round2(total + purP);
        rows.push([c.name, c.mobile || '', U.fmtMoney2(purP), U.fmtMoney2(paid), U.fmtMoney2(due)]);
      });
      return { headers: H, rows: rows, totalLabel: DL.L('সময়কালের ক্রয়', 'Period purchases'), total: total };
    }
    if (type === 'stock') {
      H = [DL.L('আইটেম', 'Item'), DL.L('ক্যাটাগরি', 'Category'), DL.L('পরিমাণ', 'Qty'), DL.L('একক খরচ', 'Unit Cost'), DL.L('মূল্য', 'Value'), DL.L('স্ট্যাটাস', 'Status')];
      inv.forEach(function (i) {
        var v = U.round2(U.toNum(i.qty) * U.toNum(i.cost || 0));
        total = U.round2(total + v);
        rows.push([i.name, i.category || '', i.qty + ' ' + (i.unit || ''), U.fmtMoney2(i.cost || 0), U.fmtMoney2(v), U.toNum(i.qty) <= U.toNum(i.lowLevel || 0) ? DL.L('কম', 'LOW') : 'OK']);
      });
      return { headers: H, rows: rows, totalLabel: DL.L('স্টক মূল্য', 'Stock Value'), total: total, note: DL.L('বর্তমান স্ন্যাপশট।', 'Current snapshot.') };
    }
    if (type === 'jobs') {
      H = [DL.L('জব নং', 'Job #'), DL.L('শিরোনাম', 'Title'), DL.L('কাস্টমার', 'Customer'), DL.L('স্ট্যাটাস', 'Status'), DL.L('ডেলিভারি', 'Delivery'), DL.L('খরচ', 'Cost'), DL.L('মূল্য', 'Price'), DL.L('লাভ', 'Profit')];
      var profit = 0;
      jobs.filter(function (j) { return inRange(j.createdAt, rd); }).sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); }).forEach(function (j) {
        var pr = U.round2(U.toNum(j.sellingPrice) - U.toNum(j.totalCost));
        profit = U.round2(profit + pr);
        rows.push([j.number, j.title || '', j.customerName || '', j.status, U.dateOnly(j.deliveryDate || ''), U.fmtMoney2(j.totalCost || 0), U.fmtMoney2(j.sellingPrice || 0), U.fmtMoney2(pr)]);
      });
      return { headers: H, rows: rows, totalLabel: DL.L('মোট জব লাভ', 'Total Job Profit'), total: profit };
    }
    if (type === 'employees') {
      H = [DL.L('নাম', 'Name'), DL.L('ভূমিকা', 'Role'), DL.L('মাসিক বেতন', 'Monthly Salary'), DL.L('পরিশোধ (সময়কালে)', 'Paid (period)')];
      emps.forEach(function (e) {
        var paidP = U.round2((e.payments || []).filter(function (p) { return inRange(p.date, rd); }).reduce(function (s, p) { return s + U.toNum(p.amount); }, 0));
        total = U.round2(total + paidP);
        rows.push([e.name, e.role || '', U.fmtMoney2(e.salary || 0), U.fmtMoney2(paidP)]);
      });
      return { headers: H, rows: rows, totalLabel: DL.L('মোট বেতন পরিশোধ', 'Total Salary Paid'), total: total };
    }
    // pl
    var sales = U.round2(invoices.filter(function (i) { return inRange(i.date, rd); }).reduce(function (s, i) { return s + U.toNum(i.total); }, 0));
    var soldCost = U.round2(invoices.filter(function (i) { return inRange(i.date, rd); }).reduce(function (s, i) { return s + (i.items || []).reduce(function (a, it) { return a + U.round2(U.toNum(it.qty) * U.toNum(it.cost || 0)); }, 0); }, 0));
    var otherIn = U.round2(txs.filter(function (t) { return t.type === 'income' && inRange(t.date, rd); }).reduce(function (s, t) { return s + U.toNum(t.amount); }, 0));
    var exp2 = U.round2(txs.filter(function (t) { return t.type === 'expense' && inRange(t.date, rd); }).reduce(function (s, t) { return s + U.toNum(t.amount); }, 0));
    var collected = U.round2(payments.filter(function (p) { return p.type === 'receive' && !p.cancelled && inRange(p.date, rd); }).reduce(function (s, p) { return s + U.toNum(p.amount); }, 0));
    H = [DL.L('বিবরণ', 'Description'), DL.L('টাকা', 'Amount')];
    rows = [
      [DL.L('বিক্রয় (ইনভয়েস মোট)', 'Sales (invoice total)'), U.fmtMoney2(sales)],
      [DL.L('বিক্রীত পণ্যের খরচ', 'Cost of items sold'), '− ' + U.fmtMoney2(soldCost)],
      [DL.L('গ্রস লাভ', 'Gross Profit'), U.fmtMoney2(U.round2(sales - soldCost))],
      [DL.L('অন্যান্য আয়', 'Other Income'), U.fmtMoney2(otherIn)],
      [DL.L('ব্যয়', 'Expenses'), '− ' + U.fmtMoney2(exp2)],
      [DL.L('নিট লাভ (আনুমানিক)', 'Net Profit (approx.)'), U.fmtMoney2(U.round2(sales - soldCost + otherIn - exp2))],
      ['—', '—'],
      [DL.L('ক্যাশ:', 'Cash:'), ''],
      [DL.L('আদায়', 'Collected'), U.fmtMoney2(collected)],
      [DL.L('ক্যাশ নিট (আদায় + অন্যান্য − ব্যয়)', 'Cash net (collected + other − expense)'), U.fmtMoney2(U.round2(collected + otherIn - exp2))]
    ];
    return { headers: H, rows: rows, totalLabel: DL.L('নিট লাভ', 'Net Profit'), total: U.round2(sales - soldCost + otherIn - exp2) };
  }

  var TYPE_LABEL = { sales: ['বিক্রয় রিপোর্ট', 'Sales Report'], payments: ['পেমেন্ট রিপোর্ট', 'Payment Report'], expenses: ['ব্যয় রিপোর্ট', 'Expense Report'], due: ['বাকি রিপোর্ট', 'Due Report'], customers: ['কাস্টমার রিপোর্ট', 'Customer Report'], stock: ['স্টক রিপোর্ট', 'Stock Report'], jobs: ['জব রিপোর্ট', 'Job Report'], employees: ['কর্মচারী রিপোর্ট', 'Employee Report'], pl: ['লাভ-লোকসান', 'Profit & Loss'] };

  DL.views.reports = async function (el) {
    if (!DL.can('report.view')) { el.innerHTML = '<div class="empty">' + DL.L('রিপোর্ট দেখার অনুমতি নেই', 'No permission to view reports') + '</div>'; return; }
    var r = DL._rpt, rd = rangeDates();
    var rep = await buildReport(r.type, rd);
    DL._rptRows = rep;
    var typeOpts = Object.keys(TYPE_LABEL).map(function (k) { return '<option value="' + k + '"' + (k === r.type ? ' selected' : '') + '>' + DL.L(TYPE_LABEL[k][0], TYPE_LABEL[k][1]) + '</option>'; }).join('');
    function rangeOpt(k, bn, en) { return '<option value="' + k + '"' + (r.range === k ? ' selected' : '') + '>' + DL.L(bn, en) + '</option>'; }
    var tableHtml = rep.rows.length ?
      '<div class="tbl-wrap"><table><thead><tr>' + rep.headers.map(function (h) { return '<th>' + DL.esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rep.rows.map(function (row) { return '<tr>' + row.map(function (c, ci) { return '<td' + (ci > 0 && /^\d|,|−|-/.test(String(c)) ? ' class="right"' : '') + '>' + DL.esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>' : '<div class="empty"><div class="big">' + DL.L('এই সময়কালে কোনো ডেটা নেই', 'No data in this period') + '</div></div>';
    el.innerHTML = '<h2 style="margin:0 0 14px">' + DL.L('রিপোর্ট ও বিশ্লেষণ', 'Reports & Analytics') + '</h2>' +
      '<div class="panel mb16"><div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));align-items:end">' +
      '<div class="field"><label>' + DL.L('রিপোর্টের ধরন', 'Report type') + '</label><select id="rType">' + typeOpts + '</select></div>' +
      '<div class="field"><label>' + DL.L('সময়কাল', 'Period') + '</label><select id="rRange">' +
        rangeOpt('today', 'আজ', 'Today') + rangeOpt('week', 'শেষ ৭ দিন', 'Last 7 days') + rangeOpt('month', 'এ মাস', 'This month') + rangeOpt('year', 'এ বছর', 'This year') + rangeOpt('custom', 'কাস্টম', 'Custom') + '</select></div>' +
      DL.field(DL.L('শুরু', 'From'), 'from', { type: 'date', value: r.from || rd.from }) +
      DL.field(DL.L('শেষ', 'To'), 'to', { type: 'date', value: r.to || rd.to }) +
      '<button class="btn primary" onclick="DL._genReport()">' + DL.L('রিপোর্ট তৈরি করুন', 'Generate') + '</button>' +
      '</div></div>' +
      '<div class="panel"><div class="rowflex mb16"><h3 style="margin:0" class="grow">' + DL.L(TYPE_LABEL[r.type][0], TYPE_LABEL[r.type][1]) + ' <span class="sub">(' + DL.d(rd.from) + ' — ' + DL.d(rd.to) + ')</span></h3>' +
      '<span class="bdg info">' + DL.esc(rep.totalLabel) + ': ' + DL.money(rep.total) + '</span>' +
      '<button class="btn sm" onclick="DL._exportReportCSV()">' + DL.L('Excel (CSV) ডাউনলোড', 'Download Excel (CSV)') + '</button>' +
      '<button class="btn sm" onclick="DL._printReport()">' + DL.L('প্রিন্ট / PDF', 'Print / PDF') + '</button></div>' +
      (rep.note ? '<p class="small muted">' + rep.note + '</p>' : '') + tableHtml + '</div>';
  };
  DL._genReport = function () {
    DL._rpt.type = document.getElementById('rType').value;
    DL._rpt.range = document.getElementById('rRange').value;
    DL._rpt.from = document.getElementById('f_from').value;
    DL._rpt.to = document.getElementById('f_to').value;
    DL.refresh();
  };
  DL._exportReportCSV = function () {
    var rep = DL._rptRows; if (!rep) return;
    var rows = [rep.headers].concat(rep.rows);
    rows.push([rep.totalLabel, U.fmtMoney2(rep.total)]);
    var name = 'DesignLab-' + DL._rpt.type + '-' + U.todayStr() + '.csv';
    U.downloadCSV(name, rows);
    DL.toast(DL.L('CSV ডাউনলোড হয়েছে (Excel-এ খুলবে)। PDF-এর জন্য Print → Save as PDF।', 'CSV downloaded (opens in Excel). For PDF use Print → Save as PDF.'));
  };
  DL._printReport = function () {
    var rep = DL._rptRows; if (!rep) return;
    var biz = DL.biz(), rd = rangeDates();
    var html = '<div class="doc"><div class="doc-head"><div><div class="cname">' + DL.esc(biz.name || 'Design Lab') + '</div><div class="meta">' + DL.esc(biz.address || '') + '</div></div>' +
      '<div style="text-align:right"><div style="font-size:19px;font-weight:800;color:#0f766e">' + DL.L(TYPE_LABEL[DL._rpt.type][0], TYPE_LABEL[DL._rpt.type][1]) + '</div><div class="meta">' + DL.d(rd.from) + ' — ' + DL.d(rd.to) + '</div></div></div>' +
      '<table><thead><tr>' + rep.headers.map(function (h) { return '<th>' + DL.esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rep.rows.map(function (row) { return '<tr>' + row.map(function (c) { return '<td>' + DL.esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table><div style="text-align:right;font-weight:800;margin-top:12px;font-size:16px">' + DL.esc(rep.totalLabel) + ': ৳ ' + U.fmtMoney2(rep.total) + '</div>' +
      '<div class="foot"><div>Generated by Design Lab Software • ' + DL.d(U.todayStr()) + '</div></div></div>';
    DL.printDoc(html);
  };
})(window);
