/* Design Lab - Delivery Management (derived from jobs + confirmation records) */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  DL.confirmDelivery = function (jobId) {
    if (!DL.require('delivery.manage')) return;
    DL.db.get('jobs', jobId).then(function (j) {
      if (!j) return;
      DL.openModal({
        title: DL.L('ডেলিভারি নিশ্চিত করুন', 'Confirm Delivery') + ' — ' + DL.esc(j.number),
        body: '<form id="delForm"><div class="form-grid">' +
          DL.field(DL.L('কার কাছে ডেলিভারি দেওয়া হলো', 'Delivered to'), 'to', { value: j.customerName || '', required: true }) +
          DL.field(DL.L('তারিখ ও সময়', 'Date & time'), 'at', { type: 'datetime-local', value: new Date().toISOString().slice(0, 16), required: true }) +
          DL.field(DL.L('ডেলিভারিকারী', 'Delivered by'), 'by', { value: DL.state.user.name }) +
          DL.areaField(DL.L('নোট', 'Note'), 'note', '', { full: true, rows: 2 }) +
          '</div><input type="hidden" name="jobId" value="' + j.id + '"></form>',
        buttons: [
          { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
          { text: DL.L('ডেলিভারি নিশ্চিত করুন ✓', 'Confirm Delivery ✓'), cls: 'primary', action: 'DL._saveDelivery()' }
        ]
      });
    });
  };
  DL._saveDelivery = async function () {
    var v = DL.formVals(document.getElementById('delForm'));
    var j = await DL.db.get('jobs', v.jobId);
    if (!j) return;
    j.delivery = { to: v.to, at: v.at, by: v.by, note: v.note, confirmedAt: U.nowISO(), confirmedBy: DL.state.user.id };
    j.status = 'delivered';
    j.history = j.history || [];
    j.history.push({ status: 'delivered', at: U.nowISO(), by: DL.state.user.name, note: DL.L('ডেলিভারি নিশ্চিত: ', 'Delivered to ') + v.to });
    await DL.saveRecord('jobs', j, false);
    await DL.log('delivery.confirm', j.number + ' → ' + v.to);
    DL.closeModal();
    DL.toast(DL.L('ডেলিভারি সম্পন্ন: ' + j.number, 'Delivery completed: ' + j.number));
    DL.refresh();
  };

  DL.views.deliveries = async function (el) {
    var jobs = await DL.db.all('jobs');
    var today = U.todayStr();
    var pending = jobs.filter(function (j) { return j.status === 'ready' || (j.deliveryDate && j.deliveryDate <= today && j.status !== 'delivered'); })
      .sort(function (a, b) { return String(a.deliveryDate || '').localeCompare(String(b.deliveryDate || '')); });
    var upcoming = jobs.filter(function (j) { return j.status !== 'delivered' && j.deliveryDate && j.deliveryDate > today; })
      .sort(function (a, b) { return String(a.deliveryDate).localeCompare(String(b.deliveryDate)); });
    var done = jobs.filter(function (j) { return j.status === 'delivered'; })
      .sort(function (a, b) { return String((b.delivery || {}).confirmedAt || b.updatedAt).localeCompare(String((a.delivery || {}).confirmedAt || a.updatedAt)); });
    var thisMonth = done.filter(function (j) { return j.delivery && U.monthKey(j.delivery.at || j.delivery.confirmedAt) === U.monthKey(today); }).length;
    var ready = jobs.filter(function (j) { return j.status === 'ready'; }).length;

    function waReady(j) {
      var mob = String(j.customerMobile || '').replace(/\D/g, '');
      if (!mob) return '';
      var msg = DL.L('আসসালামু আলাইকুম, ', 'Hello, ') + (j.customerName || '') + ',\n' + DL.L('আপনার জব ', 'Your job ') + j.number + ' (' + (j.title || '') + ') ' + DL.L('প্রস্তুত আছে। অনুগ্রহ করে সংগ্রহ করুন / ডেলিভারির ব্যবস্থা করা হবে। — Design Lab', 'is ready. Please collect it / delivery will be arranged. — Design Lab');
      return 'https://wa.me/' + (mob.startsWith('880') ? mob : '88' + mob) + '?text=' + encodeURIComponent(msg);
    }
    function rowPending(j) {
      var od = j.deliveryDate && j.deliveryDate < today;
      var isToday = j.deliveryDate === today;
      var wa = waReady(j);
      return '<tr><td><b>' + DL.esc(j.number) + '</b><div class="tiny muted">' + DL.esc(j.title || '') + '</div></td>' +
        '<td>' + DL.esc(j.customerName || '') + '<div class="tiny muted">' + DL.esc(j.customerMobile || '') + '</div></td>' +
        '<td>' + DL.d(j.deliveryDate) + (od ? ' <span class="bdg danger">' + DL.L('মেয়াদোত্তীর্ণ', 'Overdue') + '</span>' : isToday ? ' <span class="bdg warn">' + DL.L('আজ', 'Today') + '</span>' : '') + '</td>' +
        '<td><span class="bdg info">' + DL.esc(j.status) + '</span></td>' +
        '<td class="row-actions">' +
        (wa ? '<a class="btn sm" target="_blank" href="' + wa + '">WhatsApp</a>' : '') +
        (DL.can('delivery.manage') ? '<button class="btn sm primary" onclick="DL.confirmDelivery(\'' + j.id + '\')">' + DL.L('ডেলিভারি নিশ্চিত', 'Confirm') + '</button>' : '') +
        '<a class="btn sm" href="#/jobs/view/' + j.id + '">' + DL.L('জব', 'Job') + '</a></td></tr>';
    }
    var tblPending = pending.length ? '<div class="tbl-wrap"><table><thead><tr><th>' + DL.L('জব', 'Job') + '</th><th>' + DL.L('কাস্টমার', 'Customer') + '</th><th>' + DL.L('ডেলিভারি তারিখ', 'Delivery Date') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th>' + DL.L('অ্যাকশন', 'Action') + '</th></tr></thead><tbody>' + pending.map(rowPending).join('') + '</tbody></table></div>' : '<div class="empty"><div class="big">' + DL.L('আজ/অতীতের কোনো পেন্ডিং ডেলিভারি নেই', 'No pending deliveries due today/past') + '</div></div>';

    el.innerHTML = '<h2 style="margin:0 0 14px">' + DL.L('ডেলিভারি ব্যবস্থাপনা', 'Delivery Management') + '</h2>' +
      '<div class="stat-grid">' +
        '<div class="stat"><div class="lbl">' + DL.L('আজ/মেয়াদোত্তীর্ণ পেন্ডিং', 'Pending (today/overdue)') + '</div><div class="val amber">' + pending.length + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('Ready (সংগ্রহ বাকি)', 'Ready for pickup') + '</div><div class="val">' + ready + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('এ মাসে ডেলিভারি সম্পন্ন', 'Delivered this month') + '</div><div class="val green">' + thisMonth + '</div></div>' +
        '<div class="stat"><div class="lbl">' + DL.L('আসন্ন ডেলিভারি', 'Upcoming') + '</div><div class="val">' + upcoming.length + '</div></div>' +
      '</div>' +
      '<div class="panel mb16"><h3>🚚 ' + DL.L('পেন্ডিং ডেলিভারি', 'Pending Deliveries') + '</h3>' + tblPending + '</div>' +
      (upcoming.length ? '<div class="panel mb16"><h3>' + DL.L('আসন্ন ডেলিভারি', 'Upcoming Deliveries') + '</h3><div class="tbl-wrap" style="border:none"><table><thead><tr><th>' + DL.L('জব', 'Job') + '</th><th>' + DL.L('কাস্টমার', 'Customer') + '</th><th>' + DL.L('তারিখ', 'Date') + '</th><th>' + DL.L('স্ট্যাটাস', 'Status') + '</th><th></th></tr></thead><tbody>' +
        upcoming.slice(0, 15).map(function (j) { return '<tr><td><b>' + DL.esc(j.number) + '</b></td><td>' + DL.esc(j.customerName || '') + '</td><td>' + DL.d(j.deliveryDate) + '</td><td>' + DL.esc(j.status) + '</td><td><a class="btn sm" href="#/jobs/view/' + j.id + '">' + DL.L('জব', 'Job') + '</a></td></tr>'; }).join('') + '</tbody></table></div></div>' : '') +
      '<div class="panel"><h3>✓ ' + DL.L('সম্পন্ন ডেলিভারি ইতিহাস', 'Completed Delivery History') + '</h3>' +
      (done.length ? '<div class="tbl-wrap" style="border:none"><table><thead><tr><th>' + DL.L('জব', 'Job') + '</th><th>' + DL.L('কাস্টমার', 'Customer') + '</th><th>' + DL.L('ডেলিভারির তারিখ', 'Delivered On') + '</th><th>' + DL.L('কার কাছে', 'Delivered To') + '</th><th>' + DL.L('দ্বারা', 'By') + '</th></tr></thead><tbody>' +
        done.slice(0, 30).map(function (j) {
          var dv = j.delivery || {};
          return '<tr><td><b>' + DL.esc(j.number) + '</b></td><td>' + DL.esc(j.customerName || '') + '</td><td>' + DL.d(dv.at || dv.confirmedAt) + '</td><td>' + DL.esc(dv.to || '—') + '</td><td>' + DL.esc(dv.by || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty"><div class="big">' + DL.L('এখনো ডেলিভারি সম্পন্ন হয়নি', 'No completed deliveries yet') + '</div></div>') + '</div>';
  };
})(window);
