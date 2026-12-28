/* Design Lab - Employee Management (info, salary payment, attendance) */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;
  var ROLES = ['Designer (ডিজাইনার)', 'Pressman (প্রেসম্যান)', 'Helper (হেলপার)', 'Finishing (ফিনিশিং)', 'Manager (ম্যানেজার)', 'Sales (বিক্রয়)', 'Other (অন্যান্য)'];

  DL.empForm = function (e2) {
    e2 = e2 || {};
    DL.openModal({
      title: e2.id ? DL.L('কর্মচারী সম্পাদনা', 'Edit Employee') : DL.L('নতুন কর্মচারী', 'New Employee'),
      body: '<form id="empForm"><div class="form-grid">' +
        DL.field(DL.L('নাম', 'Name'), 'name', { value: e2.name || '', required: true }) +
        DL.selectField(DL.L('ভূমিকা', 'Role'), 'role', ROLES.map(function (r) { return { v: r, t: r }; }), e2.role || ROLES[2]) +
        DL.field(DL.L('মোবাইল', 'Mobile'), 'mobile', { value: e2.mobile || '' }) +
        DL.field(DL.L('মাসিক বেতন (৳)', 'Monthly salary ৳'), 'salary', { type: 'number', num: 1, value: e2.salary || 0 }) +
        DL.field(DL.L('যোগদানের তারিখ', 'Join date'), 'joinDate', { type: 'date', value: e2.joinDate ? U.dateOnly(e2.joinDate) : U.todayStr() }) +
        DL.field(DL.L('NID (ঐচ্ছিক)', 'NID (optional)'), 'nid', { value: e2.nid || '' }) +
        DL.areaField(DL.L('ঠিকানা', 'Address'), 'address', e2.address || '', { full: true, rows: 2 }) +
        '<div class="field full"><label><input type="checkbox" name="active" id="f_active" style="width:auto;margin-right:8px" ' + (e2.active === false ? '' : 'checked') + '>' + DL.L('সক্রিয়', 'Active') + '</label></div>' +
        '</div><input type="hidden" name="id" value="' + DL.esc(e2.id || '') + '"></form>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: DL.L('সংরক্ষণ করুন', 'Save'), cls: 'primary', action: 'DL._saveEmp()' }
      ]
    });
  };
  DL._saveEmp = async function () {
    if (!DL.require('employee.manage')) return;
    var v = DL.formVals(document.getElementById('empForm'));
    if (!v.name) return DL.toast(DL.L('নাম আবশ্যক।', 'Name is required.'), 'err');
    var isNew = !v.id;
    var rec = isNew ? { payments: [], attendance: {} } : await DL.db.get('employees', v.id);
    rec.name = v.name; rec.role = v.role; rec.mobile = v.mobile; rec.salary = U.toNum(v.salary);
    rec.joinDate = v.joinDate; rec.nid = v.nid; rec.address = v.address;
    var chk = document.getElementById('f_active'); rec.active = chk ? chk.checked : true;
    await DL.saveRecord('employees', rec, isNew);
    await DL.log(isNew ? 'employee.create' : 'employee.edit', rec.name);
    DL.closeModal(); DL.toast(DL.L('কর্মচারী সংরক্ষিত।', 'Employee saved.')); DL.refresh();
  };
  DL.deleteEmp = function (id) {
    if (!DL.require('employee.manage')) return;
    DL.confirmBox(DL.L('কর্মচারী মুছবেন?', 'Delete employee?'), DL.L('রেকর্ড মুছে ফেলা হবে। ইতিমধ্যে দেওয়া বেতনের হিসাব ক্যাশ বইয়ে থাকবে।', 'The record will be deleted. Past salary entries remain in the cash book.'), async function () {
      await DL.deleteRecord('employees', id);
      DL.toast(DL.L('মোছা হয়েছে।', 'Deleted.'), 'warn'); DL.refresh();
    });
  };
  DL.paySalaryForm = function (id) {
    if (!DL.require('employee.manage')) return;
    DL.db.get('employees', id).then(function (e2) {
      DL.openModal({
        title: DL.L('বেতন পরিশোধ', 'Pay Salary') + ' — ' + DL.esc(e2.name),
        body: '<form id="salForm"><div class="form-grid">' +
          DL.field(DL.L('মাসিক বেতন', 'Monthly salary'), 'suggested', { value: DL.money(e2.salary || 0), readonly: true }) +
          DL.field(DL.L('পরিশোধের পরিমাণ (৳)', 'Amount ৳'), 'amount', { type: 'number', num: 1, value: e2.salary || 0, required: true }) +
          DL.field(DL.L('তারিখ', 'Date'), 'date', { type: 'date', value: U.todayStr(), required: true }) +
          DL.selectField(DL.L('মাধ্যম', 'Method'), 'method', U.PAY_METHODS.map(function (m) { return { v: m, t: m }; }), U.PAY_METHODS[0]) +
          DL.field(DL.L('মাস (যেমন 2026-12)', 'For month'), 'forMonth', { value: U.monthKey(U.todayStr()) }) +
          '</div><input type="hidden" name="id" value="' + e2.id + '"></form>',
        buttons: [
          { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
          { text: DL.L('বেতন পরিশোধ করুন', 'Pay Salary'), cls: 'primary', action: 'DL._saveSalary()' }
        ]
      });
    });
  };
  DL._saveSalary = async function () {
    var v = DL.formVals(document.getElementById('salForm'));
    var amt = U.round2(v.amount);
    if (!(amt > 0)) return DL.toast(DL.L('সঠিক টাকা দিন।', 'Enter a valid amount.'), 'err');
    var e2 = await DL.db.get('employees', v.id);
    e2.payments = e2.payments || [];
    var pay = { date: v.date, amount: amt, method: v.method, forMonth: v.forMonth || U.monthKey(v.date), by: DL.state.user.id, at: U.nowISO() };
    e2.payments.push(pay);
    await DL.saveRecord('employees', e2, false);
    var tx = U.stampNew({ type: 'expense', category: 'Salary (বেতন)', amount: amt, date: v.date, method: v.method, note: DL.L('বেতন: ', 'Salary: ') + e2.name + ' (' + pay.forMonth + ')', createdBy: DL.state.user.id, createdByName: DL.state.user.name });
    await DL.saveRecord('transactions', tx, true);
    await DL.log('employee.salary', e2.name + ' • ' + DL.money(amt));
    DL.closeModal();
    DL.toast(DL.L('বেতন পরিশোধ সম্পন্ন ও ক্যাশ বইয়ে যোগ হয়েছে।', 'Salary paid and added to cash book.'));
    DL.refresh();
  };
  DL.markAttendance = async function (id, status) {
    if (!DL.can('employee.manage')) return DL.toast(DL.L('অনুমতি নেই', 'No permission'), 'err');
    var dateEl = document.getElementById('attDate');
    var date = dateEl ? dateEl.value : U.todayStr();
    var e2 = await DL.db.get('employees', id);
    e2.attendance = e2.attendance || {};
    e2.attendance[date] = status;
    await DL.saveRecord('employees', e2, false);
    DL.refresh();
  };
  DL.empDetail = async function (id) {
    var e2 = await DL.db.get('employees', id);
    if (!e2) return;
    var pays = (e2.payments || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var totalPaid = U.round2((e2.payments || []).reduce(function (s, p) { return s + U.toNum(p.amount); }, 0));
    var mk = U.monthKey(U.todayStr());
    var att = e2.attendance || {};
    var monthAtt = Object.keys(att).filter(function (d) { return U.monthKey(d) === mk; });
    var present = monthAtt.filter(function (d) { return att[d] === 'P'; }).length;
    DL.openModal({
      title: DL.esc(e2.name) + ' — ' + DL.esc(e2.role || ''),
      body: '<dl class="kv">' +
        '<dt>' + DL.L('মোবাইল', 'Mobile') + '</dt><dd>' + DL.esc(e2.mobile || '—') + '</dd>' +
        '<dt>' + DL.L('মাসিক বেতন', 'Monthly salary') + '</dt><dd>' + DL.money(e2.salary || 0) + '</dd>' +
        '<dt>' + DL.L('মোট বেতন পরিশোধিত', 'Total salary paid') + '</dt><dd>' + DL.money(totalPaid) + '</dd>' +
        '<dt>' + DL.L('এ মাসে উপস্থিতি', 'Attendance this month') + '</dt><dd>' + present + ' / ' + monthAtt.length + ' ' + DL.L('দিন চিহ্নিত', 'marked days') + ' (P=' + present + ', A=' + monthAtt.filter(function (d) { return att[d] === 'A'; }).length + ', L=' + monthAtt.filter(function (d) { return att[d] === 'L'; }).length + ')</dd>' +
        '<dt>' + DL.L('যোগদান', 'Joined') + '</dt><dd>' + DL.d(e2.joinDate) + '</dd></dl>' +
        '<h4 style="margin:16px 0 8px">' + DL.L('বেতন পরিশোধের ইতিহাস', 'Salary Payment History') + '</h4>' +
        (pays.length ? '<table><thead><tr><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('মাস', 'Month') + '</th><th>' + DL.L('মাধ্যম', 'Method') + '</th><th class="right">' + DL.L('টাকা', 'Amount') + '</th></tr></thead><tbody>' +
          pays.map(function (p) { return '<tr><td>' + DL.d(p.date) + '</td><td>' + DL.esc(p.forMonth || '') + '</td><td>' + DL.esc(p.method || '') + '</td><td class="right">' + DL.money(p.amount) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">' + DL.L('এখনো বেতন পরিশোধ হয়নি', 'No salary payments yet') + '</div>'),
      wide: true,
      buttons: [
        { text: DL.L('বন্ধ করুন', 'Close'), action: 'DL.closeModal()' },
        { text: DL.L('বেতন পরিশোধ', 'Pay Salary'), cls: 'primary', action: 'DL.paySalaryForm(\'' + e2.id + '\')' }
      ]
    });
  };

  DL.views.employees = async function (el) {
    var list = (await DL.db.all('employees')).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var today = U.todayStr();
    var totalSalary = U.round2(list.filter(function (e2) { return e2.active !== false; }).reduce(function (s, e2) { return s + U.toNum(e2.salary || 0); }, 0));
    var attDate = DL._attDate || today;
    el.innerHTML = '<div class="rowflex mb16"><h2 style="margin:0" class="grow">' + DL.L('কর্মচারী', 'Employees') + ' <span class="muted small">(' + list.length + ')</span></h2>' +
      (DL.can('employee.manage') ? '<button class="btn primary" onclick="DL.empForm(null)">+ ' + DL.L('নতুন কর্মচারী', 'New Employee') + '</button>' : '') + '</div>' +
      '<div class="stat-grid"><div class="stat"><div class="lbl">' + DL.L('মোট কর্মচারী', 'Total Employees') + '</div><div class="val">' + list.filter(function (e) { return e.active !== false; }).length + '</div></div>' +
      '<div class="stat"><div class="lbl">' + DL.L('মাসিক বেতন দায়', 'Monthly Salary Liability') + '</div><div class="val">' + DL.money(totalSalary) + '</div></div></div>' +
      '<div class="panel mb16"><div class="rowflex"><div style="min-width:180px"><label>' + DL.L('উপস্থিতির তারিখ', 'Attendance date') + '</label><input type="date" id="attDate" value="' + attDate + '" onchange="DL._attDate=this.value;DL.refresh()"></div>' +
      '<div class="small muted">' + DL.L('প্রতিটি কর্মচারীর জন্য P (Present) / A (Absent) / L (Leave) / H (Half) চিহ্নিত করুন।', 'Mark P (Present) / A (Absent) / L (Leave) / H (Half) per employee.') + '</div></div></div>' +
      (list.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('নাম', 'Name') + '</th><th>' + DL.L('ভূমিকা', 'Role') + '</th><th class="right">' + DL.L('বেতন', 'Salary') + '</th><th>' + DL.L('উপস্থিতি', 'Attendance') + ' (' + attDate + ')</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' +
        list.map(function (e2) {
          var st = (e2.attendance || {})[attDate] || '';
          function abtn(code, lbl) { return '<button class="btn sm' + (st === code ? ' primary' : '') + '" onclick="DL.markAttendance(\'' + e2.id + '\',\'' + code + '\')">' + lbl + '</button>'; }
          return '<tr' + (e2.active === false ? ' style="opacity:.55"' : '') + '><td><b>' + DL.esc(e2.name) + '</b><div class="tiny muted">' + DL.esc(e2.mobile || '') + (e2.active === false ? ' • ' + DL.L('নিষ্ক্রিয়', 'Inactive') : '') + '</div></td>' +
            '<td>' + DL.esc(e2.role || '') + '</td><td class="right">' + DL.money(e2.salary || 0) + '</td>' +
            '<td>' + (DL.can('employee.manage') ? abtn('P', 'P') + ' ' + abtn('A', 'A') + ' ' + abtn('L', 'L') + ' ' + abtn('H', 'H') : (st || '—')) + '</td>' +
            '<td class="row-actions"><button class="btn sm" onclick="DL.empDetail(\'' + e2.id + '\')">' + DL.L('বিস্তারিত', 'Details') + '</button>' +
            (DL.can('employee.manage') ? '<button class="btn sm primary" onclick="DL.paySalaryForm(\'' + e2.id + '\')">' + DL.L('বেতন দিন', 'Pay') + '</button><button class="btn sm" onclick="DL.empFormById(\'' + e2.id + '\')">' + DL.L('সম্পাদনা', 'Edit') + '</button><button class="btn sm danger" onclick="DL.deleteEmp(\'' + e2.id + '\')">✕</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="panel"><div class="empty"><div class="big">' + DL.L('কোনো কর্মচারী নেই', 'No employees yet') + '</div></div></div>');
  };
  DL.empFormById = async function (id) { if (DL.require('employee.manage')) DL.empForm(await DL.db.get('employees', id)); };
})(window);
