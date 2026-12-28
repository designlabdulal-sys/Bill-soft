/* Design Lab - Advertising & Customer Communication
   WhatsApp integration uses official wa.me click-to-chat links (needs only the customer's
   mobile number — no API key). Fully automated WhatsApp Business API sending requires
   Meta Business approval + credentials; the software structure supports it via
   Settings > Business (see docs). SMS links use the device tel/sms handler. */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  function waLink(mobile, msg) {
    var m = String(mobile || '').replace(/\D/g, '');
    if (!m) return '';
    if (m.startsWith('880')) { /* already includes BD country code */ }
    else if (m.startsWith('0')) m = '88' + m;
    else m = '880' + m;
    return 'https://wa.me/' + m + '?text=' + encodeURIComponent(msg);
  }
  function smsLink(mobile, msg) {
    var m = String(mobile || '').replace(/\s/g, '');
    return m ? 'sms:' + m + '?body=' + encodeURIComponent(msg) : '';
  }
  DL._waLink = waLink;

  var TEMPLATES = {
    due: {
      bn: 'আসসালামু আলাইকুম {name},\nআপনার ইনভয়েস {invoice} এর বাকি {amount} টাকা। অনুগ্রহ করে শীঘ্রই পেমেন্ট করুন।\n— {business}',
      en: 'Hello {name},\nYour invoice {invoice} has a due amount of {amount}. Please pay soon.\n— {business}'
    },
    ready: {
      bn: 'আসসালামু আলাইকুম {name},\nআপনার জব {invoice} প্রস্তুত আছে। অনুগ্রহ করে সংগ্রহ করুন।\n— {business}',
      en: 'Hello {name},\nYour job {invoice} is ready. Please collect it.\n— {business}'
    },
    promo: {
      bn: 'আসসালামু আলাইকুম {name}!\nDesign Lab থেকে বিশেষ অফার: এখন সব প্রিন্টিং অর্ডারে বিশেষ ছাড়! অফার সীমিত সময়ের জন্য। যোগাযোগ: {phone}\n— {business}',
      en: 'Hello {name}!\nSpecial offer from Design Lab: special discount on all printing orders! Limited time. Contact: {phone}\n— {business}'
    }
  };
  DL._tplKey = 'due';
  DL._tplFill = function (tpl, ctx) {
    return tpl.replace('{name}', ctx.name || '').replace('{invoice}', ctx.invoice || '')
      .replace('{amount}', ctx.amount || '').replace('{business}', ctx.business || '')
      .replace('{phone}', ctx.phone || '').replace('{date}', ctx.date || '');
  };

  DL.views.comms = async function (el) {
    var customers = await DL.refreshCusts();
    var invoices = (await DL.db.all('invoices')).filter(function (i) { return !i.cancelled; });
    var payments = await DL.db.all('payments');
    var jobs = await DL.db.all('jobs');
    var today = U.todayStr();
    var dueRows = invoices.map(function (i) { return { inv: i, due: U.dueOf(i, payments) }; }).filter(function (x) { return x.due > 0; });
    var todayJobs = jobs.filter(function (j) { return (j.deliveryDate === today && j.status !== 'delivered') || ((j.deliveryDate || '') < today && j.status !== 'delivered'); });
    var biz = DL.biz();

    var custOpts = customers.map(function (c) { return '<option value="' + c.id + '">' + DL.esc(c.name) + (c.mobile ? ' — ' + DL.esc(c.mobile) : '') + '</option>'; }).join('');
    var dueOpts = dueRows.map(function (x) { return '<option value="' + x.inv.id + '">' + DL.esc(x.inv.number) + ' — ' + DL.esc(x.inv.customerName || '') + ' (' + DL.money(x.due) + ')</option>'; }).join('');

    el.innerHTML = '<h2 style="margin:0 0 14px">' + DL.L('বিজ্ঞাপন ও কাস্টমার যোগাযোগ', 'Advertising & Customer Communication') + '</h2>' +
      '<div class="panel mb16"><h3>' + DL.L('মেসেজ পাঠান (WhatsApp / SMS)', 'Send Message (WhatsApp / SMS)') + '</h3>' +
      '<div class="form-grid">' +
      '<div class="field"><label>' + DL.L('টেমপ্লেট', 'Template') + '</label><select id="tplSel" onchange="DL._setTpl(this.value)">' +
        '<option value="due">' + DL.L('পেমেন্ট রিমাইন্ডার', 'Payment Reminder') + '</option>' +
        '<option value="ready">' + DL.L('ডেলিভারি রেডি', 'Delivery Ready') + '</option>' +
        '<option value="promo">' + DL.L('প্রমোশনাল অফার', 'Promotional Offer') + '</option>' +
        '<option value="custom">' + DL.L('কাস্টম মেসেজ', 'Custom Message') + '</option></select></div>' +
      '<div class="field"><label>' + DL.L('কাস্টমার নির্বাচন করুন', 'Select customer') + '</label><select id="msgCust" onchange="DL._previewMsg()">' + custOpts + '</select></div>' +
      '<div class="field"><label>' + DL.L('বাকি ইনভয়েস নির্বাচন (যদি থাকে)', 'Due invoice (if any)') + '</label><select id="msgInv" onchange="DL._previewMsg()"><option value="">—</option>' + dueOpts + '</select></div>' +
      '<div class="field"><label>' + DL.L('মোবাইল নম্বর', 'Mobile number') + '</label><input id="msgMobile" placeholder="01XXXXXXXXX"></div>' +
      '</div>' +
      '<div class="field mt16"><label>' + DL.L('মেসেজ', 'Message') + '</label><textarea id="msgText" rows="5"></textarea></div>' +
      '<div class="rowflex mt16">' +
        '<a class="btn primary" href="#" id="waBtn" target="_blank" rel="noopener">WhatsApp-এ পাঠান</a>' +
        '<a class="btn" href="#" id="smsBtn">SMS পাঠান</a>' +
        '<button class="btn" onclick="DL._copyMsg()">' + DL.L('কপি করুন', 'Copy') + '</button>' +
      '</div>' +
      '<p class="tiny muted mt16">' + DL.L('WhatsApp বাটনটি কাস্টমারের নম্বরে wa.me লিংকে মেসেজ খুলবে (API Key লাগে না)। সম্পূর্ণ অটোমেটেড WhatsApp Business API-এর জন্য Meta Business অনুমোদন ও Credentials প্রয়োজন — গাইড দেখুন docs/02-User-Manual।', 'The WhatsApp button opens the message via wa.me link to the customer number (no API key needed). Fully automated WhatsApp Business API requires Meta Business approval & credentials — see docs/02-User-Manual.') + '</p></div>' +
      '<div class="grid2">' +
      '<div class="panel"><h3>' + DL.L('পেমেন্ট রিমাইন্ডার প্রয়োজন (', 'Payment Reminders Needed (') + dueRows.length + ')</h3>' +
        (dueRows.length ? dueRows.slice(0, 12).map(function (x) {
          var msg = DL._tplFill(DL.state.lang === 'en' ? TEMPLATES.due.en : TEMPLATES.due.bn, { name: x.inv.customerName, invoice: x.inv.number, amount: DL.money(x.due), business: biz.name || 'Design Lab', phone: biz.phone || biz.mobile || '' });
          var wa = waLink(x.inv.customerMobile, msg);
          return '<div class="rowflex mb8" style="justify-content:space-between"><span><b>' + DL.esc(x.inv.number) + '</b> — ' + DL.esc(x.inv.customerName || '') + ' (' + DL.money(x.due) + ')</span>' +
            (wa ? '<a class="btn sm" target="_blank" href="' + wa + '">WhatsApp</a>' : '<span class="tiny muted">' + DL.L('মোবাইল নেই', 'No mobile') + '</span>') + '</div>';
        }).join('') : '<div class="empty">' + DL.L('বাকি নেই!', 'No dues!') + '</div>') + '</div>' +
      '<div class="panel"><h3>' + DL.L('ডেলিভারি রিমাইন্ডার প্রয়োজন (', 'Delivery Reminders Needed (') + todayJobs.length + ')</h3>' +
        (todayJobs.length ? todayJobs.slice(0, 12).map(function (j) {
          var msg = DL._tplFill(DL.state.lang === 'en' ? TEMPLATES.ready.en : TEMPLATES.ready.bn, { name: j.customerName, invoice: j.number, business: biz.name || 'Design Lab', date: DL.d(j.deliveryDate) });
          var wa = waLink(j.customerMobile, msg);
          return '<div class="rowflex mb8" style="justify-content:space-between"><span><b>' + DL.esc(j.number) + '</b> — ' + DL.esc(j.customerName || '') + ' • ' + DL.d(j.deliveryDate) + '</span>' +
            (wa ? '<a class="btn sm" target="_blank" href="' + wa + '">WhatsApp</a>' : '') + '</div>';
        }).join('') : '<div class="empty">' + DL.L('আজ কোনো ডেলিভারি রিমাইন্ডার নেই', 'No delivery reminders today') + '</div>') +
        '<h4 class="mt16">' + DL.L('টিপস', 'Tips') + '</h4><p class="small muted">' + DL.L('প্রমোশনাল মেসেজ পাঠানোর আগে কাস্টমারের সম্মতি নিশ্চিত করুন। বাল্ক মেসেজের জন্য কাস্টমার তালিকা থেকে একে একে পাঠান — স্প্যাম এড়িয়ে চলুন।', 'Make sure you have customer consent before promotional messaging. For bulk messages send one by one from the customer list — avoid spam.') + '</p>' +
      '</div></div>';
    DL._previewMsg();
  };
  DL._setTpl = function (k) { DL._tplKey = k; DL._previewMsg(); };
  DL._previewMsg = async function () {
    var custSel = document.getElementById('msgCust'); if (!custSel) return;
    var invSel = document.getElementById('msgInv');
    var mobEl = document.getElementById('msgMobile');
    var txtEl = document.getElementById('msgText');
    var customers = DL._custCache || await DL.refreshCusts();
    var cust = customers.filter(function (c) { return c.id === custSel.value; })[0] || {};
    if (!mobEl.dataset.touched) mobEl.value = cust.mobile || '';
    var ctx = { name: cust.name || '', business: (DL.biz().name || 'Design Lab'), phone: DL.biz().phone || DL.biz().mobile || '' };
    if (invSel && invSel.value) {
      var invs = await DL.db.all('invoices');
      var payments = await DL.db.all('payments');
      var inv = invs.filter(function (i) { return i.id === invSel.value; })[0];
      if (inv) { ctx.invoice = inv.number; ctx.amount = DL.money(U.dueOf(inv, payments)); ctx.name = inv.customerName || ctx.name; if (!mobEl.dataset.touched) mobEl.value = inv.customerMobile || mobEl.value; }
    }
    var key = DL._tplKey || 'due';
    if (key !== 'custom') {
      var tpl = DL.state.lang === 'en' ? TEMPLATES[key].en : TEMPLATES[key].bn;
      txtEl.value = DL._tplFill(tpl, ctx);
    }
    var wa = waLink(mobEl.value, txtEl.value);
    var waBtn = document.getElementById('waBtn');
    waBtn.href = wa || '#';
    waBtn.style.opacity = wa ? '1' : '.5';
    var smsBtn = document.getElementById('smsBtn');
    smsBtn.href = smsLink(mobEl.value, txtEl.value) || '#';
    mobEl.oninput = function () { mobEl.dataset.touched = '1'; var w = waLink(mobEl.value, txtEl.value); document.getElementById('waBtn').href = w || '#'; document.getElementById('smsBtn').href = smsLink(mobEl.value, txtEl.value) || '#'; };
  };
  DL._copyMsg = function () {
    var t = document.getElementById('msgText');
    t.select();
    try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); }
    DL.toast(DL.L('মেসেজ কপি হয়েছে।', 'Message copied.'));
  };
})(window);
