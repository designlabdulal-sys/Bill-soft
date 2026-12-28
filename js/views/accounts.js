/* Design Lab - Income, Expense & Accounts (Cash Book, Daily Closing, P&L) */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;
  var TAB = 'cash';

  DL.txForm = function (tx, forcedType) {
    tx = tx || {};
    DL.openModal({
      title: tx.id ? DL.L('লেনদেন সম্পাদনা', 'Edit Transaction') : DL.L('নতুন লেনদেন', 'New Transaction'),
      body: '<form id="txForm"><div class="form-grid">' +
        DL.selectField(DL.L('ধরন', 'Type'), 'type', [{ v: 'income', t: DL.L('আয় (Income)', 'Income') }, { v: 'expense', t: DL.L('ব্যয় (Expense)', 'Expense') }], tx.type || forcedType || 'expense', { required: true }) +
        DL.field(DL.L('তারিখ', 'Date'), 'date', { type: 'date', value: tx.date ? U.dateOnly(tx.date) : U.todayStr(), required: true }) +
        '<div class="field"><label>' + DL.L('ক্যাটাগরি', 'Category') + '</label><input name="category" id="f_category" list="catList" value="' + DL.esc(tx.category || '') + '" placeholder="' + DL.L('নির্বাচন বা লিখুন', 'Select or type') + '"><datalist id="catList">' + U.EXPENSE_CATS.concat(U.INCOME_CATS).map(function (c) { return '<option value="' + DL.esc(c) + '">'; }).join('') + '</datalist></div>' +
        DL.field(DL.L('টাকার পরিমাণ (৳)', 'Amount ৳'), 'amount', { type: 'number', num: 1, value: tx.amount == null ? '' : tx.amount, required: true }) +
        DL.selectField(DL.L('মাধ্যম', 'Method'), 'method', U.PAY_METHODS.map(function (m) { return { v: m, t: m }; }), tx.method || U.PAY_METHODS[0]) +
        DL.field(DL.L('বিবরণ / নোট', 'Description / note'), 'note', { value: tx.note || '' }) +
        '</div><input type="hidden" name="id" value="' + DL.esc(tx.id || '') + '"></form>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('সংরক্ষণ করুন', 'Save'), cls: 'primary', action: 'DL._saveTx()' }
      ]
    });
  };
  DL._saveTx = async function () {
    if (!DL.require('accounts.manage') && !(DL.state.user.role === 'manager' && DL.can('expense.manage'))) { DL.toast(DL.L('অনুমতি নেই', 'No permission'), 'err'); return; }
    var v = DL.formVals(document.getElementById('txForm'));
    if (!(U.toNum(v.amount) > 0)) return DL.toast(DL.L('সঠিক টাকা দিন।', 'Enter a valid amount.'), 'err');
    if (!v.category) return DL.toast(DL.L('ক্যাটাগরি দিন।', 'Enter a category.'), 'err');
    var isNew = !v.id;
    var rec = isNew ? { createdBy: DL.state.user.id, createdByName: DL.state.user.name } : await DL.db.get('transactions', v.id);
    rec.type = v.type; rec.date = v.date; rec.category = v.category; rec.amount = U.round2(v.amount); rec.method = v.method; rec.note = v.note;
    await DL.saveRecord('transactions', rec, isNew);
    await DL.log('tx.' + rec.type, rec.category + ' • ' + DL.money(rec.amount));
    DL.closeModal();
    DL.toast(DL.L('লেনদেন সংরক্ষিত।', 'Transaction saved.'));
    DL.refresh();
  };
  DL.deleteTx = function (id) {
    if (!DL.require('accounts.manage')) return;
    DL.confirmBox(DL.L('লেনদেন মুছবেন?', 'Delete transaction?'), DL.L('ক্যাশ বই থেকে লেনদেনটি মুছে ফেলা হবে।', 'The entry will be removed from the cash book.'), async function () {
      await DL.deleteRecord('transactions', id);
      DL.toast(DL.L('মোছা হয়েছে।', 'Deleted.'), 'warn');
      DL.refresh();
    });
  };

  DL.views.accounts = async function (el) {
    var txs = (await DL.db.all('transactions')).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)); });
    var payments = await DL.db.all('payments');
    var invoices = (await DL.db.all('invoices')).filter(function (i) { return !i.cancelled; });
    var today = U.todayStr(), mk = U.monthKey(today);
    function sum(arr, f) { return U.round2(arr.reduce(function (s, x) { return s + U.toNum(f(x)); }, 0)); }
    var custIn = sum(payments.filter(function (p) { return p.type === 'receive' && !p.cancelled; }), function (p) { return p.amount; });
    var otherIn = sum(txs.filter(function (t) { return t.type === 'income'; }), function (t) { return t.amount; });
    var exp = sum(txs.filter(function (t) { return t.type === 'expense'; }), function (t) { return t.amount; });
    var balance = U.round2(custIn + otherIn - exp);
    var todayIn = sum(payments.filter(function (p) { return p.type === 'receive' && !p.cancelled && U.dateOnly(p.date) === today; }), function (p) { return p.amount; }) +
      sum(txs.filter(function (t) { return t.type === 'income' && U.dateOnly(t.date) === today; }), function (t) { return t.amount; });
    var todayExp = sum(txs.filter(function (t) { return t.type === 'expense' && U.dateOnly(t.date) === today; }), function (t) { return t.amount; });
    var monthIn = sum(payments.filter(function (p) { return p.type === 'receive' && !p.cancelled && U.monthKey(p.date) === mk; }), function (p) { return p.amount; }) +
      sum(txs.filter(function (t) { return t.type === 'income' && U.monthKey(t.date) === mk; }), function (t) { return t.amount; });
    var monthExp = sum(txs.filter(function (t) { return t.type === 'expense' && U.monthKey(t.date) === mk; }), function (t) { return t.amount; });
    var soldCost = U.round2(invoices.reduce(function (s, i) { return s + (i.items || []).reduce(function (a, it) { return a + U.round2(U.toNum(it.qty) * U.toNum(it.cost || 0)); }, 0); }, 0));
    var salesTotal = sum(invoices, function (i) { return i.total; });
    var dueTotal = U.round2(invoices.reduce(function (s, i) { return s + U.dueOf(i, payments); }, 0));

    function cashRows() {
      var rows = [];
      payments.filter(function (p) { return p.type === 'receive' && !p.cancelled; }).forEach(function (p) {
        rows.push({ date: U.dateOnly(p.date), desc: DL.L('কাস্টমার পেমেন্ট — ', 'Customer payment — ') + (p.customerName || '') + ' (' + (p.number || '') + ')', inAmt: U.toNum(p.amount), outAmt: 0, method: p.method || '' });
      });
      txs.forEach(function (t) {
        rows.push({ date: U.dateOnly(t.date), desc: (t.type === 'income' ? DL.L('অন্যান্য আয় — ', 'Other income — ') : DL.L('ব্যয় — ', 'Expense — ')) + t.category + (t.note ? ' • ' + t.note : ''), inAmt: t.type === 'income' ? U.toNum(t.amount) : 0, outAmt: t.type === 'expense' ? U.toNum(t.amount) : 0, method: t.method || '', txId: t.id });
      });
      rows.sort(function (a, b) { return a.date.localeCompare(b.date); });
      var bal = 0;
      return rows.map(function (r) {
        bal = U.round2(bal + r.inAmt - r.outAmt);
        return '<tr><td>' + DL.d(r.date) + '</td><td>' + DL.esc(r.desc) + '</td><td>' + DL.esc(r.method) + '</td><td class="right">' + (r.inAmt ? DL.money(r.inAmt) : '—') + '</td><td class="right">' + (r.outAmt ? DL.money(r.outAmt) : '—') + '</td><td class="right"><b>' + DL.money(bal) + '</b></td></tr>';
      }).join('');
    }
    function expByCat() {
      var m = {};
      txs.filter(function (t) { return t.type === 'expense'; }).forEach(function (t) { m[t.category] = U.round2((m[t.category] || 0) + U.toNum(t.amount)); });
      return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).map(function (c) {
        return '<div class="rowflex mb8" style="justify-content:space-between"><span>' + DL.esc(c) + '</span><b>' + DL.money(m[c]) + '</b></div>';
      }).join('') || '<div class="empty">' + DL.L('ব্যয় নেই', 'No expenses') + '</div>';
    }

    var tab = DL._accTab || 'cash';
    function tabBtn(k, bn, en) { return '<button class="tab' + (tab === k ? ' active' : '') + '" onclick="DL._accTab=\'' + k + '\';DL.refresh()">' + DL.L(bn, en) + '</button>'; }

    var body = '';
    if (tab === 'cash') {
      body = '<div class="panel"><h3>' + DL.L('ক্যাশ বই (Cash Book)', 'Cash Book') + '</h3>' +
        '<div class="tbl-wrap" style="border:none"><table><thead><tr><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('বিবরণ', 'Description') + '</th><th>' + DL.L('মাধ্যম', 'Method') + '</th><th class="right">' + DL.L('আয়', 'In') + '</th><th class="right">' + DL.L('ব্যয়', 'Out') + '</th><th class="right">' + DL.L('ব্যালান্স', 'Balance') + '</th></tr></thead><tbody>' +
        (cashRows() || '<tr><td colspan="6"><div class="empty">' + DL.L('কোনো লেনদেন নেই', 'No entries') + '</div></td></tr>') + '</tbody></table></div></div>';
    } else if (tab === 'daily') {
      var todayTxs = txs.filter(function (t) { return U.dateOnly(t.date) === today; });
      body = '<div class="panel"><h3>' + DL.L('দৈনিক ক্লোজিং — ', 'Daily Closing — ') + DL.d(today) + '</h3>' +
        '<div class="totbox mb16"><div class="r"><span>' + DL.L('আজকের কাস্টমার আদায়', "Today's customer collection") + '</span><b>' + DL.money(sum(payments.filter(function (p) { return p.type === 'receive' && !p.cancelled && U.dateOnly(p.date) === today; }), function (p) { return p.amount; })) + '</b></div>' +
        '<div class="r"><span>' + DL.L('আজকের অন্যান্য আয়', "Today's other income") + '</span><b>' + DL.money(sum(txs.filter(function (t) { return t.type === 'income' && U.dateOnly(t.date) === today; }), function (t) { return t.amount; })) + '</b></div>' +
        '<div class="r"><span>' + DL.L('আজকের ব্যয়', "Today's expense") + '</span><b>− ' + DL.money(todayExp) + '</b></div>' +
        '<div class="r grand"><span>' + DL.L('আজকের নিট ক্যাশ', "Today's net cash") + '</span><b>' + DL.money(U.round2(todayIn - todayExp)) + '</b></div></div>' +
        (todayTxs.length ? '<table><thead><tr><th>' + DL.L('ক্যাটাগরি', 'Category') + '</th><th>' + DL.L('নোট', 'Note') + '</th><th class="right">' + DL.L('টাকা', 'Amount') + '</th></tr></thead><tbody>' +
          todayTxs.map(function (t) { return '<tr><td>' + DL.esc(t.category) + '</td><td>' + DL.esc(t.note || '') + '</td><td class="right">' + (t.type === 'expense' ? '− ' : '+ ') + DL.money(t.amount) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">' + DL.L('আজ কোনো লেনদেন নেই', 'No entries today') + '</div>') +
        '</div>';
    } else if (tab === 'pl') {
      var gross = U.round2(salesTotal - soldCost);
      body = '<div class="grid2"><div class="panel"><h3>' + DL.L('Profit & Loss (সারসংক্ষেপ)', 'Profit & Loss Summary') + '</h3><div class="totbox">' +
        '<div class="r"><span>' + DL.L('মোট বিক্রয় (ইনভয়েস)', 'Total Sales (invoices)') + '</span><b>' + DL.money(salesTotal) + '</b></div>' +
        '<div class="r"><span>' + DL.L('বিক্রীত পণ্যের খরচ', 'Cost of items sold') + '</span><b>− ' + DL.money(soldCost) + '</b></div>' +
        '<div class="r"><span>' + DL.L('গ্রস লাভ', 'Gross Profit') + '</span><b>' + DL.money(gross) + '</b></div>' +
        '<div class="r"><span>' + DL.L('ক্যাশ ব্যয় (খরচ)', 'Cash expenses') + '</span><b>− ' + DL.money(exp) + '</b></div>' +
        '<div class="r"><span>' + DL.L('অন্যান্য আয়', 'Other income') + '</span><b>+ ' + DL.money(otherIn) + '</b></div>' +
        '<div class="r grand"><span>' + DL.L('নিট (আনুমানিক)', 'Net (approx.)') + '</span><b>' + DL.money(U.round2(gross - exp + otherIn)) + '</b></div></div>' +
        '<p class="tiny muted mt16">' + DL.L('নোট: এটি সফটওয়্যারের আনুমানিক হিসাব। প্রকৃত মুনাফার জন্য বাকি আদায় ও স্টক মূল্যায়ন বিবেচনা করুন। ক্যাশ লাভ = আদায় + অন্যান্য আয় − ব্যয়।', 'Note: This is an approximate software estimate. For true profit consider receivables collection and stock valuation. Cash profit = collected + other income − expenses.') + '</p></div>' +
        '<div class="panel"><h3>' + DL.L('ক্যাটাগরি অনুযায়ী ব্যয়', 'Expense by Category') + '</h3>' + expByCat() + '</div></div>';
    } else { // transactions list
      body = '<div class="panel"><h3>' + DL.L('লেনদেন তালিকা (আয়/ব্যয়)', 'Transactions (Income/Expense)') + '</h3>' +
        (txs.length ? '<div class="tbl-wrap" style="border:none"><table><thead><tr><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('ধরন', 'Type') + '</th><th>' + DL.L('ক্যাটাগরি', 'Category') + '</th><th>' + DL.L('মাধ্যম', 'Method') + '</th><th class="right">' + DL.L('টাকা', 'Amount') + '</th><th></th></tr></thead><tbody>' +
          txs.map(function (t) {
            return '<tr><td>' + DL.d(t.date) + '</td><td><span class="bdg ' + (t.type === 'income' ? 'ok' : 'danger') + '">' + (t.type === 'income' ? DL.L('আয়', 'Income') : DL.L('ব্যয়', 'Expense')) + '</span></td><td>' + DL.esc(t.category) + (t.note ? '<div class="tiny muted">' + DL.esc(t.note) + '</div>' : '') + '</td><td>' + DL.esc(t.method || '') + '</td><td class="right">' + DL.money(t.amount) + '</td>' +
              '<td class="row-actions" style="text-align:right">' + (DL.can('accounts.manage') ? '<button class="btn sm" onclick="DL.txFormById(\'' + t.id + '\')">' + DL.L('সম্পাদনা', 'Edit') + '</button><button class="btn sm danger" onclick="DL.deleteTx(\'' + t.id + '\')">' + DL.L('মুছুন', 'Delete') + '</button>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="empty"><div class="big">' + DL.L('কোনো আয়/ব্যয় লেনদেন নেই', 'No income/expense entries') + '</div></div>') + '</div>';
    }

    el.innerHTML = '<div class="rowflex mb16"><h2 style="margin:0" class="grow">' + DL.L('আয়, ব্যয় ও হিসাব', 'Income, Expense & Accounts') + '</h2>' +
      (DL.can('expense.manage') || DL.can('accounts.manage') ? '<button class="btn" onclick="DL.txForm(null,\'income\')">+ ' + DL.L('আয় যোগ', 'Add Income') + '</button><button class="btn primary" onclick="DL.txForm(null,\'expense\')">+ ' + DL.L('ব্যয় যোগ', 'Add Expense') + '</button>' : '') + '</div>' +
      '<div class="stat-grid">' +
        '<div class="stat"><div class="lbl">' + DL.L('ক্যাশ ব্যালান্স', 'Cash Balance') + '</div><div class="val ' + (balance >= 0 ? 'green' : 'red') + '">' + DL.money(balance) + '</div><div class="sub">' + DL.L('আদায় + আয় − ব্যয়', 'Collected + income − expense') + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('মোট আদায়', 'Collected') + '</div><div class="val green">' + DL.money(custIn) + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('মোট ব্যয়', 'Total Expense') + '</div><div class="val red">' + DL.money(exp) + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('আজকের নিট ক্যাশ', "Today's Net Cash") + '</div><div class="val">' + DL.money(U.round2(todayIn - todayExp)) + '</div><div class="sub">' + DL.L('আয় ', 'In ') + DL.money(todayIn) + ' • ' + DL.L('ব্যয় ', 'Out ') + DL.money(todayExp) + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('এ মাসের আয়/ব্যয়', 'This Month In/Out') + '</div><div class="val">' + DL.money(monthIn) + ' <span class="muted" style="font-size:15px">/ ' + DL.money(monthExp) + '</span></div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('বাকি (পাওনা)', 'Receivable') + '</div><div class="val amber">' + DL.money(dueTotal) + '</div></div>' +
      '</div>' +
      '<div class="tabs">' + tabBtn('cash', 'ক্যাশ বই', 'Cash Book') + tabBtn('daily', 'ডেইলি ক্লোজিং', 'Daily Closing') + tabBtn('pl', 'লাভ-লোকসান', 'Profit & Loss') + tabBtn('list', 'লেনদেন তালিকা', 'Transactions') + '</div>' +
      body;
  };
  DL.txFormById = async function (id) { if (DL.require('accounts.manage')) DL.txForm(await DL.db.get('transactions', id)); };
})(window);
