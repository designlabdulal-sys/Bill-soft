/* Design Lab - Dashboard */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  function drawBars(id, labels, series) {
    var cv = document.getElementById(id); if (!cv) return;
    var dpr = g.devicePixelRatio || 1;
    var W = cv.clientWidth || 600, H = 230;
    cv.width = W * dpr; cv.height = H * dpr;
    var ctx = cv.getContext ? cv.getContext('2d') : null; if (!ctx) return; // no canvas support: skip chart
    ctx.scale(dpr, dpr);
    var max = 0;
    series.forEach(function (s) { s.data.forEach(function (v) { if (v > max) max = v; }); });
    max = max <= 0 ? 1 : max * 1.08;
    var padL = 8, padB = 30, padT = 14, chartW = W - padL * 2, chartH = H - padB - padT;
    ctx.strokeStyle = 'rgba(128,150,165,.25)'; ctx.fillStyle = '#7d94a6'; ctx.font = '11px sans-serif';
    for (var gi = 0; gi <= 4; gi++) {
      var y = padT + chartH - (chartH * gi / 4);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padL, y); ctx.stroke();
    }
    var n = labels.length, groupW = chartW / Math.max(n, 1);
    var bw = Math.min(34, (groupW * 0.72) / series.length);
    labels.forEach(function (lab, i) {
      var gx = padL + i * groupW + (groupW - bw * series.length - (series.length - 1) * 4) / 2;
      series.forEach(function (s, si) {
        var v = s.data[i] || 0, bh = chartH * (v / max);
        ctx.fillStyle = s.color;
        var x = gx + si * (bw + 4), y = padT + chartH - bh;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, bw, Math.max(bh, v > 0 ? 3 : 0), 4); else ctx.rect(x, y, bw, bh);
        ctx.fill();
      });
      ctx.fillStyle = '#7d94a6'; ctx.textAlign = 'center';
      ctx.fillText(lab, padL + i * groupW + groupW / 2, H - 9);
    });
    ctx.textAlign = 'left';
  }

  DL.views.dashboard = async function (el) {
    var invoices = (await DL.db.all('invoices')).filter(function (i) { return !i.cancelled; });
    var payments = await DL.db.all('payments');
    var txs = await DL.db.all('transactions');
    var jobs = await DL.db.all('jobs');
    var inv = await DL.db.all('inventory');
    var today = U.todayStr(), mk = U.monthKey(today);
    function sum(arr, f) { return U.round2(arr.reduce(function (s, x) { return s + U.toNum(f(x)); }, 0)); }
    var totalSales = sum(invoices, function (i) { return i.total; });
    var todaySales = sum(invoices.filter(function (i) { return U.dateOnly(i.date) === today; }), function (i) { return i.total; });
    var monthSales = sum(invoices.filter(function (i) { return U.monthKey(i.date) === mk; }), function (i) { return i.total; });
    var collected = sum(payments, function (p) { return p.type === 'receive' && !p.cancelled ? p.amount : 0; });
    var due = U.round2(invoices.reduce(function (s, i) { return s + U.dueOf(i, payments); }, 0));
    var expense = sum(txs.filter(function (t) { return t.type === 'expense'; }), function (t) { return t.amount; });
    var otherIn = sum(txs.filter(function (t) { return t.type === 'income'; }), function (t) { return t.amount; });
    var cashProfit = U.round2(collected + otherIn - expense);
    var soldCost = U.round2(invoices.reduce(function (s, i) {
      return s + (i.items || []).reduce(function (a, it) { return a + U.round2(U.toNum(it.qty) * U.toNum(it.cost || 0)); }, 0);
    }, 0));
    var salesProfit = U.round2(totalSales - soldCost);
    var running = jobs.filter(function (j) { return ['pending', 'processing', 'printing', 'finishing'].indexOf(j.status) >= 0; });
    var readyJobs = jobs.filter(function (j) { return j.status === 'ready'; });
    var delivered = jobs.filter(function (j) { return j.status === 'delivered'; });
    var todayDel = jobs.filter(function (j) { return j.status === 'ready' || (U.dateOnly(j.deliveryDate) === today && j.status !== 'delivered'); });
    var overdue = running.filter(function (j) { return j.deliveryDate && j.deliveryDate < today; });
    var dueList = invoices.map(function (i) { return { inv: i, due: U.dueOf(i, payments) }; }).filter(function (x) { return x.due > 0; }).sort(function (a, b) { return a.due - b.due; });
    var low = inv.filter(function (s2) { return U.toNum(s2.qty) <= U.toNum(s2.lowLevel || 0); });

    // 7-day sales series
    var labels7 = [], sales7 = [];
    for (var i = 6; i >= 0; i--) {
      var ds = U.addDays(today, -i);
      labels7.push(ds.slice(5));
      sales7.push(sum(invoices.filter(function (x) { return U.dateOnly(x.date) === ds; }), function (x) { return x.total; }));
    }
    // 6-month income vs expense
    var labelsM = [], inM = [], exM = [];
    for (var m = 5; m >= 0; m--) {
      var d = new Date(); d.setMonth(d.getMonth() - m);
      var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      labelsM.push(key.slice(2));
      inM.push(U.round2(payments.filter(function (p) { return U.monthKey(p.date) === key && p.type === 'receive' && !p.cancelled; }).reduce(function (s, p) { return s + U.toNum(p.amount); }, 0) +
        txs.filter(function (t) { return U.monthKey(t.date) === key && t.type === 'income'; }).reduce(function (s, t) { return s + U.toNum(t.amount); }, 0)));
      exM.push(sum(txs.filter(function (t) { return U.monthKey(t.date) === key && t.type === 'expense'; }), function (t) { return t.amount; }));
    }

    function stat(lbl, val, cls, sub) {
      return '<div class="stat"><div class="lbl">' + lbl + '</div><div class="val ' + (cls || '') + '">' + val + '</div>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>';
    }
    function noteRow(text, cls) { return '<div class="rowflex mb8" style="justify-content:space-between"><div>' + text + '</div><span class="bdg ' + cls + '">' + DL.L('খেয়াল করুন', 'Notice') + '</span></div>'; }

    var recentInv = invoices.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).slice(0, 6);
    var recentJobs = jobs.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).slice(0, 6);

    el.innerHTML =
      '<div class="rowflex mb16"><div class="grow"><div style="font-size:17px;font-weight:700">' + DL.L('স্বাগতম, ', 'Welcome, ') + DL.esc(DL.state.user.name) + '</div><div class="small muted">' + DL.d(today) + ' • ' + DL.esc(DL.biz().name || 'Design Lab') + '</div></div>' +
      (DL.can('invoice.create') ? '<a class="btn primary" href="#/invoices/new">' + DL.L('+ নতুন ইনভয়েস', '+ New Invoice') + '</a>' : '') +
      (DL.can('job.manage') ? '<a class="btn" href="#/jobs/new">' + DL.L('+ নতুন জব', '+ New Job') + '</a>' : '') +
      (DL.can('payment.receive') ? '<a class="btn" href="#/payments">' + DL.L('পেমেন্ট নিন', 'Receive Payment') + '</a>' : '') + '</div>' +
      '<div class="stat-grid">' +
        stat(DL.L('মোট বিক্রয়', 'Total Sales'), DL.money(totalSales), '', DL.L('সব ইনভয়েস (বাতিল বাদে)', 'All invoices excl. cancelled')) +
        stat(DL.L('আজকের বিক্রয়', "Today's Sales"), DL.money(todaySales), 'green') +
        stat(DL.L('মাসিক বিক্রয়', 'Monthly Sales'), DL.money(monthSales), '') +
        stat(DL.L('মোট আদায়', 'Total Collected'), DL.money(collected), 'green', DL.L('কাস্টমার পেমেন্ট', 'Customer payments')) +
        stat(DL.L('মোট পাওনা (বাকি)', 'Total Receivable'), DL.money(due), 'amber', dueList.length + ' ' + DL.L('টি ইনভয়েসে বাকি', 'invoices with due')) +
        stat(DL.L('মোট ব্যয়', 'Total Expense'), DL.money(expense), 'red', DL.L('অন্যান্য আয়: ', 'Other income: ') + DL.money(otherIn)) +
        stat(DL.L('আনুমানিক লাভ (ক্যাশ)', 'Est. Profit (Cash)'), DL.money(cashProfit), cashProfit >= 0 ? 'green' : 'red', DL.L('আদায় + অন্যান্য আয় − ব্যয়', 'Collected + other income − expense')) +
        stat(DL.L('বিক্রয় মার্জিন লাভ', 'Sales Margin Profit'), DL.money(salesProfit), '', DL.L('বিক্রয় − বিক্রীত পণ্যের খরচ', 'Sales − cost of items sold')) +
        stat(DL.L('চলমান জব', 'Running Jobs'), running.length, '', DL.L('Pending/Printing/Finishing', 'Pending/Printing/Finishing')) +
        stat(DL.L('আজকের ডেলিভারি', "Today's Delivery"), todayDel.length, '', readyJobs.length + ' ' + DL.L('টি Ready', 'ready')) +
        stat(DL.L('সম্পন্ন অর্ডার', 'Completed Orders'), delivered.length, 'green') +
        stat(DL.L('স্টক কম', 'Low Stock Items'), low.length, low.length ? 'amber' : '') +
      '</div>' +
      '<div class="grid2 mb16">' +
        '<div class="panel"><h3>' + DL.L('শেষ ৭ দিনের বিক্রয়', 'Last 7 Days Sales') + '</h3><canvas class="chart" id="ch7"></canvas></div>' +
        '<div class="panel"><h3>' + DL.L('মাসিক আয় বনাম ব্যয়', 'Monthly Income vs Expense') + ' <span class="sub">(৬ মাস)</span></h3><canvas class="chart" id="chM"></canvas><div class="tiny muted mt8"><span style="color:#0f766e">■</span> ' + DL.L('আয় (আদায়+অন্যান্য)', 'Income') + ' &nbsp; <span style="color:#e11d48">■</span> ' + DL.L('ব্যয়', 'Expense') + '</div></div>' +
      '</div>' +
      '<div class="grid2">' +
        '<div class="panel"><h3>' + DL.L('গুরুত্বপূর্ণ নোটিফিকেশন ও রিমাইন্ডার', 'Important Notifications & Reminders') + '</h3>' +
          (overdue.length ? overdue.slice(0, 5).map(function (j) { return noteRow('⏰ <b>' + DL.esc(j.number) + '</b> — ' + DL.esc(j.title || '') + ' • ' + DL.L('ডেলিভারির তারিখ পার হয়েছে: ', 'Overdue since ') + DL.d(j.deliveryDate), 'danger'); }).join('') : '') +
          (dueList.length ? dueList.slice(0, 5).map(function (x) { return noteRow(DL.L('বাকি: ', 'Due: ') + '<b>' + DL.esc(x.inv.number) + '</b> (' + DL.esc(x.inv.customerName || '') + ') — ' + DL.money(x.due), 'warn'); }).join('') : '') +
          (low.length ? low.slice(0, 5).map(function (s2) { return noteRow(DL.L('স্টক কম: ', 'Low stock: ') + '<b>' + DL.esc(s2.name) + '</b> — ' + s2.qty + ' ' + DL.esc(s2.unit || ''), 'warn'); }).join('') : '') +
          (todayDel.length ? todayDel.slice(0, 5).map(function (j) { return noteRow(DL.L('আজ ডেলিভারি: ', 'Delivery today: ') + '<b>' + DL.esc(j.number) + '</b> — ' + DL.esc(j.title || ''), 'info'); }).join('') : '') +
          (!overdue.length && !dueList.length && !low.length && !todayDel.length ? '<div class="empty" style="padding:26px"><div>' + DL.L('সবকিছু আপ টু ডেট! কোনো জরুরি নোটিফিকেশন নেই।', 'All up to date! No urgent notifications.') + '</div></div>' : '') +
        '</div>' +
        '<div class="panel"><h3>' + DL.L('সাম্প্রতিক ইনভয়েস', 'Recent Invoices') + '</h3>' +
          (recentInv.length ? '<table><thead><tr><th>' + DL.L('নম্বর', 'Number') + '</th><th>' + DL.L('কাস্টমার', 'Customer') + '</th><th class="right">' + DL.L('টাকা', 'Amount') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th></tr></thead><tbody>' +
            recentInv.map(function (i) {
              var st = U.invoiceStatus(i, payments);
              var bdg = st === 'paid' ? 'ok' : st === 'partial' ? 'warn' : 'danger';
              return '<tr><td><a href="#/invoices/view/' + i.id + '">' + DL.esc(i.number) + '</a></td><td>' + DL.esc(i.customerName || '') + '</td><td class="right">' + DL.money(i.total) + '</td><td><span class="bdg ' + bdg + '">' + DL.L({ paid: 'পরিশোধিত', partial: 'আংশিক', due: 'বাকি' }[st] || st, st) + '</span></td></tr>';
            }).join('') + '</tbody></table>' : '<div class="empty"><div class="big">' + DL.L('এখনো কোনো ইনভয়েস নেই', 'No invoices yet') + '</div></div>') +
        '</div>' +
      '</div>' +
      '<div class="panel mt16"><h3>' + DL.L('সাম্প্রতিক প্রিন্টিং জব', 'Recent Printing Jobs') + '</h3>' +
      (recentJobs.length ? '<div class="tbl-wrap" style="border:none"><table><thead><tr><th>' + DL.L('জব নং', 'Job #') + '</th><th>' + DL.L('শিরোনাম', 'Title') + '</th><th>' + DL.L('কাস্টমার', 'Customer') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th>' + DL.L('ডেলিভারি তারিখ', 'Delivery') + '</th></tr></thead><tbody>' +
        recentJobs.map(function (j) {
          var st = U.JOB_STATUSES.filter(function (x) { return x.key === j.status; })[0];
          return '<tr><td><a href="#/jobs/view/' + j.id + '">' + DL.esc(j.number) + '</a></td><td>' + DL.esc(j.title || '') + '</td><td>' + DL.esc(j.customerName || '') + '</td><td><span class="bdg info">' + (st ? DL.L(st.bn, st.en) : DL.esc(j.status)) + '</span></td><td>' + DL.d(j.deliveryDate) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty"><div class="big">' + DL.L('এখনো কোনো জব নেই', 'No jobs yet') + '</div></div>') + '</div>';

    setTimeout(function () {
      drawBars('ch7', labels7, [{ color: '#0f766e', data: sales7 }]);
      drawBars('chM', labelsM, [{ color: '#0f766e', data: inM }, { color: '#e11d48', data: exM }]);
    }, 30);
  };
})(window);
