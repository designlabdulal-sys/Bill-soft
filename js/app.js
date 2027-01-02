/* Design Lab - App Shell: auth, layout, router, shared UI helpers */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;
  DL.views = DL.views || {};
  DL.money = U.fmtMoney; DL.money2 = U.fmtMoney2; DL.d = U.fmtDate; DL.esc = U.esc; DL.LL = DL.L;

  var ICONS = {
    dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>',
    invoice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg>',
    quote: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z"/></svg>',
    customer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    product: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/></svg>',
    payment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>',
    job: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    delivery: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
    accounts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    inventory: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    employee: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>',
    comms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>'
  };
  DL.ICONS = ICONS;

  /* ---------------- Settings ---------------- */
  function defaultSettings() {
    return {
      business: { name: 'Design Lab', tagline: 'Printing Press & Design Business', phone: '', mobile: '', email: '', address: 'Dhaka, Bangladesh', logo: '' },
      invoice: { prefix: 'INV', quotationPrefix: 'QT', jobPrefix: 'JOB', paymentPrefix: 'PAY', vatPercent: 0, footer: 'ধন্যবাদ! Thank you for your business. / পেমেন্টের প্রমাণ হিসেবে এই ইনভয়েস সংরক্ষণ করুন।', showCost: false },
      lang: DL.state.lang || 'bn', theme: DL.state.theme || 'light', currency: 'BDT',
      drive: { clientId: '', autoBackup: false },
      security: { sessionTimeoutMin: 0 }
    };
  }
  DL.defaultSettings = defaultSettings;
  async function loadSettings() {
    var stored = await DL.db.metaGet('settings');
    var s = defaultSettings();
    if (stored) {
      s = Object.assign(s, stored);
      s.business = Object.assign(defaultSettings().business, stored.business || {});
      s.invoice = Object.assign(defaultSettings().invoice, stored.invoice || {});
      s.drive = Object.assign(defaultSettings().drive, stored.drive || {});
    }
    DL.state.settings = s;
    DL.setLang(s.lang || 'bn');
    DL.setTheme(s.theme || 'light');
    return s;
  }
  async function saveSettings(s) {
    DL.state.settings = s;
    await DL.db.metaSet('settings', s);
    DL.setLang(s.lang || 'bn');
    DL.setTheme(s.theme || 'light');
  }
  DL.loadSettings = loadSettings; DL.saveSettings = saveSettings;
  DL.biz = function () { return (DL.state.settings && DL.state.settings.business) || { name: 'Design Lab' }; };
  DL.invCfg = function () { return (DL.state.settings && DL.state.settings.invoice) || {}; };

  /* ---------------- Toast / modal / confirm ---------------- */
  DL.toast = function (msg, type) {
    var root = document.getElementById('toastRoot');
    var t = document.createElement('div');
    t.className = 'toast' + (type === 'err' ? ' err' : type === 'warn' ? ' warn' : '');
    t.textContent = msg;
    root.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 320); }, 3600);
  };
  DL.confirmCb = null;
  DL.confirmBox = function (title, msg, cb, okText) {
    DL.confirmCb = cb;
    DL.openModal({
      title: title, body: '<p style="margin:0;font-size:15px">' + DL.esc(msg) + '</p>',
      buttons: [
        { text: DL.L('বাতিল', 'Cancel'), action: 'DL.closeModal()' },
        { text: okText || DL.L('নিশ্চিত করুন', 'Confirm'), cls: 'danger', action: 'DL._doConfirm()' }
      ]
    });
  };
  DL._doConfirm = function () { var cb = DL.confirmCb; DL.closeModal(); if (cb) cb(); };
  DL.openModal = function (opts) {
    var root = document.getElementById('modalRoot');
    var buttons = (opts.buttons || []).map(function (b) {
      return '<button type="button" class="btn ' + (b.cls || '') + '" onclick="' + b.action.replace(/"/g, '&quot;') + '">' + DL.esc(b.text) + '</button>';
    }).join('');
    root.innerHTML =
      '<div class="modal-back" onclick="if(event.target===this)DL.closeModal()">' +
      '<div class="modal' + (opts.wide ? ' wide' : '') + '">' +
      '<div class="modal-head"><h3>' + DL.esc(opts.title) + '</h3><button type="button" class="btn iconbtn" onclick="DL.closeModal()">✕</button></div>' +
      '<form id="modalForm" onsubmit="return false"><div class="modal-body">' + opts.body + '</div>' +
      (buttons ? '<div class="modal-foot">' + buttons + '</div>' : '') + '</form></div></div>';
  };
  DL.closeModal = function () { document.getElementById('modalRoot').innerHTML = ''; DL.confirmCb = null; };

  /* ---------------- Form helpers ---------------- */
  DL.field = function (label, name, o) {
    o = o || {};
    var type = o.type || 'text';
    var attrs = 'name="' + name + '" id="f_' + name + '" class="fin"';
    if (o.value != null) attrs += ' value="' + DL.esc(o.value) + '"';
    if (o.required) attrs += ' required';
    if (o.num) attrs += ' data-num="1"';
    if (o.step) attrs += ' step="' + o.step + '"';
    if (o.min != null) attrs += ' min="' + o.min + '"';
    if (o.placeholder) attrs += ' placeholder="' + DL.esc(o.placeholder) + '"';
    if (o.list) attrs += ' list="' + o.list + '"';
    if (o.readonly) attrs += ' readonly';
    if (o.disabled) attrs += ' disabled';
    if (o.oninput) attrs += ' oninput="' + o.oninput + '"';
    if (o.onchange) attrs += ' onchange="' + o.onchange + '"';
    if (type === 'number') attrs += ' inputmode="decimal"';
    var inp = '<input type="' + type + '" ' + attrs + '>';
    if (type === 'password') inp = '<span class="pw-wrap">' + inp + '<button type="button" class="pw-eye" onclick="DL.togglePw(this)" title="' + DL.L('পাসওয়ার্ড দেখান', 'Show password') + '" aria-label="' + DL.L('পাসওয়ার্ড দেখান / লুকান', 'Show/hide password') + '">👁</button></span>';
    if (o.hint) return '<div class="field' + (o.full ? ' full' : '') + '"><label class="' + (o.required ? 'req' : '') + '">' + DL.esc(label) + '</label>' + inp + (o.hint ? '<div class="tiny muted mt8">' + o.hint + '</div>' : '') + '</div>';
    return '<div class="field' + (o.full ? ' full' : '') + '"><label class="' + (o.required ? 'req' : '') + '">' + DL.esc(label) + '</label>' + inp + '</div>';
  };
  DL.togglePw = function (btn) {
    var wrap = btn.closest ? btn.closest('.pw-wrap') : null;
    var inp = wrap ? wrap.querySelector('input') : null;
    if (!inp) return;
    var show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    btn.textContent = show ? '🙈' : '👁';
    btn.title = show ? DL.L('পাসওয়ার্ড লুকান', 'Hide password') : DL.L('পাসওয়ার্ড দেখান', 'Show password');
    try { inp.focus(); } catch (e) {}
  };
  DL.selectField = function (label, name, options, value, o) {
    o = o || {};
    var opts = options.map(function (op) {
      var v = typeof op === 'object' ? op.v : op, t = typeof op === 'object' ? op.t : op;
      return '<option value="' + DL.esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + DL.esc(t) + '</option>';
    }).join('');
    return '<div class="field' + (o.full ? ' full' : '') + '"><label class="' + (o.required ? 'req' : '') + '">' + DL.esc(label) + '</label><select name="' + name + '" id="f_' + name + '" class="fin">' + opts + '</select></div>';
  };
  DL.areaField = function (label, name, value, o) {
    o = o || {};
    return '<div class="field' + (o.full ? ' full' : '') + '"><label>' + DL.esc(label) + '</label><textarea name="' + name + '" id="f_' + name + '" class="fin" rows="' + (o.rows || 3) + '" placeholder="' + DL.esc(o.placeholder || '') + '">' + DL.esc(value || '') + '</textarea></div>';
  };
  DL.formVals = function (formEl) {
    var f = formEl || document.getElementById('modalForm');
    var out = {};
    if (!f) return out;
    Array.prototype.forEach.call(f.querySelectorAll('[name]'), function (el) {
      var v = el.value;
      if (el.getAttribute('data-num') === '1' || el.type === 'number') v = U.toNum(v);
      else v = String(v).trim();
      out[el.name] = v;
    });
    return out;
  };
  DL.modalSave = function (saveHandler) { DL._saveHandler = saveHandler; };

  /* ---------------- Persistence helpers (used by every module) ---------------- */
  DL.saveRecord = async function (store, rec, isNew) {
    if (isNew) U.stampNew(rec); else U.touch(rec);
    await DL.db.put(store, rec);
    await DL.db.enqueueSync(store, rec.id, isNew ? 'create' : 'update');
    return rec;
  };
  DL.deleteRecord = async function (store, id) {
    await DL.db.remove(store, id);
    await DL.db.enqueueSync(store, id, 'delete');
  };
  DL.log = async function (action, details) {
    try {
      var u = DL.state.user;
      await DL.db.put('logs', U.stampNew({
        userId: u ? u.id : '', userName: u ? u.name : '', userRole: u ? u.role : '',
        action: action, details: details || '', time: U.nowISO(), date: U.todayStr()
      }));
    } catch (e) {}
  };
  DL.can = function (action) { return DL.state.user ? U.can(DL.state.user.role, action) : false; };
  DL.require = function (action) {
    if (DL.can(action)) return true;
    DL.toast(DL.L('এই কাজের অনুমতি আপনার নেই।', 'You do not have permission for this action.'), 'err');
    return false;
  };
  DL.userName = function (id) {
    var users = DL._usersCache || [];
    var u = users.filter(function (x) { return x.id === id; })[0];
    return u ? u.name : (id === (DL.state.user || {}).id ? DL.state.user.name : '—');
  };
  DL.refreshUsers = async function () { DL._usersCache = await DL.db.all('users'); return DL._usersCache; };
  DL.custName = function (id) {
    var cs = DL._custCache || [];
    var c = cs.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : '—';
  };
  DL.refreshCusts = async function () { DL._custCache = await DL.db.all('customers'); return DL._custCache; };

  /* ---------------- Print / QR ---------------- */
  DL.makeQR = function (el, text) {
    if (!el) return;
    el.innerHTML = '';
    if (g.QRCode) {
      try { new g.QRCode(el, { text: text, width: 96, height: 96, correctLevel: g.QRCode.CorrectLevel.M }); return; }
      catch (e) {}
    }
    el.innerHTML = '<div style="font-size:10px;text-align:center;padding:8px" class="mono">' + DL.esc(text) + '</div>';
  };
  DL.printDoc = function (html) {
    var pa = document.getElementById('printArea');
    pa.innerHTML = html;
    var qrEl = pa.querySelector('#qrCodeBox');
    if (qrEl) DL.makeQR(qrEl, qrEl.getAttribute('data-text') || '');
    setTimeout(function () { g.print(); }, 120);
  };
  /* Open an external link (WhatsApp etc.) safely on every platform.
     - Native Android (Capacitor): Browser plugin (opens WhatsApp / system browser).
     - Web: a tab is opened synchronously on the click (DL.preOpenWindow) so pop-up blockers allow it,
       then its address is set to the link. If that still fails, a clickable link is shown.
     - Electron: main process routes http(s) to the system browser; no extra window is opened here. */
  DL.isNativeApp = function () {
    var cap = g.Capacitor;
    return !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  };
  DL.isElectron = function () { return /Electron\//.test(navigator.userAgent); };
  DL.preOpenWindow = function () {
    if (DL.isNativeApp() || DL.isElectron()) return null;
    try {
      var w = g.open('', '_blank');
      if (w) {
        try { w.opener = null; } catch (e) {}
        try { w.document.title = 'Design Lab'; w.document.body.innerHTML = '<p style="font-family:sans-serif;padding:20px">' + DL.L('WhatsApp খোলা হচ্ছে…', 'Opening WhatsApp…') + '</p>'; } catch (e) {}
      }
      return w;
    } catch (e) { return null; }
  };
  /* Opens WhatsApp (or any external link) with NO extra confirmation popup.
     Order:
       1. Native Android (Capacitor): Browser plugin opens WhatsApp / system browser.
       2. Pre-opened tab (opened synchronously on the click) is navigated to the link.
       3. window.open on the click.
       4. If the browser still blocks new tabs: redirect the current page to the link
          (top-level page; when the app runs inside a frame, the top page is used if allowed).
       5. Last resort inside a restricted preview frame: a short notice to open the app in its own tab. */
  DL.openExternal = async function (url, preWin) {
    if (!url) return false;
    if (DL.isNativeApp()) {
      if (preWin && !preWin.closed) { try { preWin.close(); } catch (e) {} }
      var cap = g.Capacitor;
      try { if (cap.Plugins && cap.Plugins.Browser) { await cap.Plugins.Browser.open({ url: url }); return true; } } catch (e) { /* fall through */ }
    }
    if (DL.isElectron()) { try { g.open(url, '_blank'); } catch (e) {} return true; }
    if (preWin && !preWin.closed) {
      try { preWin.location.href = url; return true; } catch (e) { try { preWin.close(); } catch (_) {} }
    }
    var w = null;
    try { w = g.open(url, '_blank'); } catch (e) { w = null; }
    if (w) { try { w.opener = null; } catch (e) {} return true; }
    // Blocked: redirect instead of asking the user to click a popup button
    var isFramed = g.top && g.top !== g.self;
    if (!isFramed) { g.location.href = url; return true; }
    try { g.top.location.href = url; return true; } catch (e) { /* framed page without top-navigation permission */ }
    DL.toast(DL.L('এই প্রিভিউ থেকে WhatsApp খোলা যাচ্ছে না। অ্যাপটি আলাদা ব্রাউজার ট্যাবে খুলে আবার চেষ্টা করুন।',
      'WhatsApp cannot be opened from this embedded preview. Open the app in its own browser tab and try again.'), 'warn');
    return false;
  };
  DL.verifyUrl = function (verifyId) {
    var base = location.href.split('#')[0];
    return base + '#/verify/' + encodeURIComponent(verifyId);
  };

  /* ---------------- Auth screens ---------------- */
  function authShell(inner) {
    return '<div class="auth-wrap"><div class="auth-card">' +
      '<div class="auth-logo"><div class="logo-mark"><span class="dl">DL</span><span class="sub">DESIGN LAB</span></div>' +
      '<div><h1>Design Lab</h1><div class="small muted">' + DL.L('প্রিন্টিং ও ডিজাইন ব্যবসা ব্যবস্থাপনা', 'Printing & Design Business Management') + '</div></div></div>' +
      inner + '</div></div>';
  }
  DL.showSetup = async function (force) {
    var app = document.getElementById('app');
    var users = await DL.db.all('users');
    if (users.length && !force) return DL.showLogin();
    app.innerHTML = authShell(
      '<h2>' + DL.L('স্বাগতম! প্রথম সেটআপ', 'Welcome! First-time setup') + '</h2>' +
      '<p class="small muted">' + DL.L('আপনার প্রতিষ্ঠানের মালিক অ্যাকাউন্ট তৈরি করুন। এটি একবারই করতে হয়।', 'Create the owner account for your business. This is a one-time step.') + '</p>' +
      '<form id="setupForm"><div class="form-grid" style="grid-template-columns:1fr">' +
      DL.field(DL.L('প্রতিষ্ঠানের নাম', 'Business name'), 'bizName', { value: 'Design Lab', required: true }) +
      DL.field(DL.L('মালিকের নাম', 'Owner name'), 'name', { required: true }) +
      DL.field(DL.L('ইমেইল', 'Email'), 'email', { type: 'email', required: true }) +
      DL.field(DL.L('পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (min 6 chars)'), 'password', { type: 'password', required: true }) +
      DL.field(DL.L('পাসওয়ার্ড নিশ্চিত করুন', 'Confirm password'), 'password2', { type: 'password', required: true }) +
      DL.field(DL.L('নিরাপত্তা প্রশ্ন (পাসওয়ার্ড রিকভারির জন্য)', 'Security question (for password recovery)'), 'secQ', { placeholder: DL.L('যেমন: আপনার জন্মস্থান?', 'e.g. Your birthplace?'), required: true }) +
      DL.field(DL.L('নিরাপত্তা উত্তরের উত্তর', 'Security answer'), 'secA', { required: true }) +
      '</div><button class="btn primary" style="width:100%;justify-content:center;margin-top:16px;padding:12px" type="submit">' + DL.L('অ্যাকাউন্ট তৈরি ও প্রবেশ করুন', 'Create account & sign in') + '</button></form>'
    );
    document.getElementById('setupForm').onsubmit = async function (ev) {
      ev.preventDefault();
      var v = DL.formVals(ev.target);
      if (v.password.length < 6) return DL.toast(DL.L('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.'), 'err');
      if (v.password !== v.password2) return DL.toast(DL.L('পাসওয়ার্ড মিলছে না।', 'Passwords do not match.'), 'err');
      var existing = await DL.db.all('users');
      if (existing.length) return DL.toast(DL.L('সেটআপ ইতিমধ্যে সম্পন্ন।', 'Setup already completed.'), 'warn');
      var h = await U.hashPassword(v.password);
      var user = U.stampNew({
        name: v.name, email: v.email.toLowerCase(), role: 'owner', active: true,
        passHash: U.packHash(h), secQ: v.secQ, secAHash: U.packHash(await U.hashPassword(v.secA.toLowerCase().trim()))
      });
      await DL.db.put('users', user);
      var s = DL.state.settings || defaultSettings();
      s.business.name = v.bizName || 'Design Lab';
      await saveSettings(s);
      await setSession(user);
      DL.toast(DL.L('স্বাগতম, ' + v.name + '! অ্যাকাউন্ট তৈরি সম্পন্ন।', 'Welcome, ' + v.name + '! Account created.'));
      renderShell();
      DL.log('setup', 'Owner account created');
    };
  };
  DL.showLogin = async function () {
    var app = document.getElementById('app');
    app.innerHTML = authShell(
      '<h2>' + DL.L('লগইন করুন', 'Sign in') + '</h2>' +
      '<p class="small muted">' + DL.L('আপনার অ্যাকাউন্টে প্রবেশ করুন।', 'Access your business workspace.') + '</p>' +
      '<form id="loginForm"><div class="form-grid" style="grid-template-columns:1fr">' +
      DL.field(DL.L('ইমেইল', 'Email'), 'email', { type: 'email', required: true }) +
      DL.field(DL.L('পাসওয়ার্ড', 'Password'), 'password', { type: 'password', required: true }) +
      '</div><button class="btn primary" style="width:100%;justify-content:center;margin-top:16px;padding:12px" type="submit">' + DL.L('লগইন', 'Login') + '</button></form>' +
      '<div class="center mt16"><a href="#" id="forgotLink">' + DL.L('পাসওয়ার্ড ভুলে গেছেন?', 'Forgot password?') + '</a></div>' +
      '<div id="recoverBox" class="hidden mt16"><form id="recoverForm"><div class="form-grid" style="grid-template-columns:1fr">' +
      DL.field(DL.L('ইমেইল', 'Email'), 'email', { type: 'email', required: true }) +
      DL.field(DL.L('নিরাপত্তা প্রশ্নের উত্তর', 'Security answer'), 'secA', { required: true }) +
      DL.field(DL.L('নতুন পাসওয়ার্ড', 'New password'), 'password', { type: 'password', required: true }) +
      '</div><button class="btn" style="width:100%;justify-content:center;margin-top:12px" type="submit">' + DL.L('পাসওয়ার্ড রিসেট করুন', 'Reset password') + '</button></form></div>'
    );
    document.getElementById('loginForm').onsubmit = async function (ev) {
      ev.preventDefault();
      var v = DL.formVals(ev.target);
      var users = await DL.db.all('users');
      var u = users.filter(function (x) { return x.email === v.email.toLowerCase(); })[0];
      if (!u || !u.active) return DL.toast(DL.L('ইমেইল পাওয়া যায়নি বা অ্যাকাউন্ট নিষ্ক্রিয়।', 'Email not found or account disabled.'), 'err');
      if (!(await U.verifyPassword(v.password, { passHash: u.passHash }))) return DL.toast(DL.L('পাসওয়ার্ড ভুল।', 'Incorrect password.'), 'err');
      await setSession(u);
      DL.toast(DL.L('স্বাগতম, ' + u.name + '!', 'Welcome, ' + u.name + '!'));
      renderShell();
      DL.log('login', 'Signed in from ' + DL.deviceId);
    };
    document.getElementById('forgotLink').onclick = function (e) {
      e.preventDefault();
      document.getElementById('recoverBox').classList.toggle('hidden');
    };
    document.getElementById('recoverForm').onsubmit = async function (ev) {
      ev.preventDefault();
      var v = DL.formVals(ev.target);
      if (v.password.length < 6) return DL.toast(DL.L('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.'), 'err');
      var users = await DL.db.all('users');
      var u = users.filter(function (x) { return x.email === v.email.toLowerCase(); })[0];
      if (!u) return DL.toast(DL.L('ইমেইল পাওয়া যায়নি।', 'Email not found.'), 'err');
      if (!(await U.verifyPassword(v.secA.toLowerCase().trim(), { passHash: u.secAHash }))) return DL.toast(DL.L('নিরাপত্তা উত্তর ভুল।', 'Wrong security answer.'), 'err');
      u.passHash = U.packHash(await U.hashPassword(v.password));
      U.touch(u);
      await DL.db.put('users', u);
      await DL.db.enqueueSync('users', u.id, 'update');
      DL.toast(DL.L('পাসওয়ার্ড রিসেট সম্পন্ন। এখন লগইন করুন।', 'Password reset done. Please sign in now.'));
    };
  };
  async function setSession(u) {
    DL.state.user = u;
    try { localStorage.setItem('dl_session', u.id); } catch (e) {}
  }
  DL.logout = async function () {
    await DL.log('logout', 'Signed out');
    DL.state.user = null;
    try { localStorage.removeItem('dl_session'); } catch (e) {}
    if (DL.drive) DL.drive.onStatus();
    DL.showLogin();
  };

  /* ---------------- Shell layout ---------------- */
  var NAV = [
    { route: 'dashboard', icon: 'dash', bn: 'ড্যাশবোর্ড', en: 'Dashboard', perm: 'dashboard' },
    { route: 'invoices', icon: 'invoice', bn: 'বিলিং / ইনভয়েস', en: 'Billing / Invoice', perm: 'invoice.print' },
    { route: 'quotations', icon: 'quote', bn: 'কোটেশন', en: 'Quotations', perm: 'quotation.create' },
    { route: 'customers', icon: 'customer', bn: 'কাস্টমার', en: 'Customers', perm: 'customer.view' },
    { route: 'products', icon: 'product', bn: 'পণ্য ও সার্ভিস', en: 'Products & Services', perm: 'product.manage' },
    { route: 'payments', icon: 'payment', bn: 'পেমেন্ট ও বাকি', en: 'Payments & Due', perm: 'payment.receive' },
    { route: 'jobs', icon: 'job', bn: 'প্রিন্টিং জব', en: 'Printing Jobs', perm: 'job.manage', badge: 'jobs' },
    { route: 'deliveries', icon: 'delivery', bn: 'ডেলিভারি', en: 'Deliveries', perm: 'delivery.manage', badge: 'deliveries' },
    { route: 'accounts', icon: 'accounts', bn: 'আয়-ব্যয় ও হিসাব', en: 'Income, Expense & Accounts', perm: 'accounts.manage' },
    { route: 'inventory', icon: 'inventory', bn: 'ইনভেন্টরি / স্টক', en: 'Inventory & Stock', perm: 'inventory.manage' },
    { route: 'employees', icon: 'employee', bn: 'কর্মচারী', en: 'Employees', perm: 'employee.manage' },
    { route: 'reports', icon: 'report', bn: 'রিপোর্ট', en: 'Reports', perm: 'report.view' },
    { route: 'comms', icon: 'comms', bn: 'যোগাযোগ ও রিমাইন্ডার', en: 'Communication', perm: 'payment.receive' },
    { route: 'verify', icon: 'dash', bn: 'QR যাচাই', en: 'QR Verification', perm: 'verify.view' },
    { route: 'settings', icon: 'settings', bn: 'সেটিংস ও নিরাপত্তা', en: 'Settings & Security', perm: 'settings.business' }
  ];
  var ROUTE_TITLES = {};
  NAV.forEach(function (n) { ROUTE_TITLES[n.route] = n; });

  DL._repairLinks = async function () {
    try {
      var customers = await DL.db.all('customers');
      if (!customers.length) return;
      var byMobile = {};
      customers.forEach(function (c) { var m = String(c.mobile || '').replace(/\D/g, ''); if (m) byMobile[m] = c; });
      var stores = ['invoices', 'quotations', 'payments', 'jobs'];
      for (var si = 0; si < stores.length; si++) {
        var rows = await DL.db.all(stores[si]);
        for (var ri = 0; ri < rows.length; ri++) {
          var r = rows[ri];
          if (r.customerId) continue;
          var m2 = String(r.customerMobile || '').replace(/\D/g, '');
          var cust = m2 ? byMobile[m2] : null;
          if (!cust && r.customerName) {
            var nm = String(r.customerName).trim().toLowerCase();
            cust = customers.filter(function (c) { return String(c.name || '').trim().toLowerCase() === nm; })[0] || null;
          }
          if (cust) { r.customerId = cust.id; await DL.db.put(stores[si], r); }
        }
      }
    } catch (e) {}
  };

  async function renderShell() {
    var u = DL.state.user;
    if (!u) return;
    await DL.refreshUsers().catch(function () {});
    await DL.refreshCusts().catch(function () {});
    if (!DL._repairDone) { DL._repairDone = true; DL._repairLinks(); }
    var biz = DL.biz();
    var navHtml = NAV.filter(function (n) { return DL.can(n.perm) || (n.route === 'settings' && (DL.can('user.manage') || DL.can('backup.manage'))); })
      .map(function (n) {
        return '<a href="#/' + n.route + '" data-route="' + n.route + '" onclick="DL.closeSide()">' + ICONS[n.icon] + '<span>' + DL.L(n.bn, n.en) + '</span>' +
          (n.badge ? '<span class="badge-n hidden" id="badge_' + n.badge + '"></span>' : '') + '</a>';
      }).join('');
    document.getElementById('app').innerHTML =
      '<div class="shell">' +
      '<div class="side-scrim" id="sideScrim" onclick="DL.closeSide()"></div>' +
      '<aside class="sidebar" id="sidebar">' +
        '<div class="side-brand"><div class="logo-mark"><span class="dl">DL</span><span class="sub">DESIGN LAB</span></div>' +
        '<div><b>' + DL.esc(biz.name || 'Design Lab') + '</b><span>' + DL.L('প্রিন্টিং ও ডিজাইন ব্যবসা', 'Printing & Design Business') + '</span></div></div>' +
        '<nav class="nav">' + navHtml + '</nav>' +
        '<div class="side-foot">' + DL.L('ডিভাইস', 'Device') + ': ' + DL.esc(DL.deviceId || '') + '<br>' + DL.L('অফলাইন-ফার্স্ট • ৳ BDT', 'Offline-first • ৳ BDT') + '</div>' +
      '</aside>' +
      '<div class="main">' +
        '<div class="topbar">' +
          '<button class="btn sm hamb" onclick="DL.toggleSide()">' + ICONS.menu + '<span>' + DL.L('মেনু', 'Menu') + '</span></button>' +
          '<h1 id="pageTitle">' + DL.L('ড্যাশবোর্ড', 'Dashboard') + '</h1><div class="grow"></div>' +
          '<span class="pill hide-m" id="driveStatusPill"><span class="dot"></span>' + DL.L('Drive', 'Drive') + '</span>' +
          '<button class="btn sm" id="langBtn" onclick="DL.toggleLang()">' + (DL.state.lang === 'en' ? 'বাংলা' : 'English') + '</button>' +
          '<button class="btn sm iconbtn" onclick="DL.toggleTheme()" title="Theme">' + (DL.state.theme === 'dark' ? '☀' : '☾') + '</button>' +
          '<div class="userchip"><div class="avatar">' + DL.esc((u.name || 'U').trim().charAt(0).toUpperCase()) + '</div>' +
          '<div class="hide-m"><div style="font-weight:700;font-size:14px;line-height:1.1">' + DL.esc(u.name) + '</div><div class="tiny muted">' + DL.esc(U.ROLE_LABEL[u.role] || u.role) + '</div></div></div>' +
          '<button class="btn sm" onclick="DL.logout()">' + ICONS.logout + '<span class="hide-m">' + DL.L('লগআউট', 'Logout') + '</span></button>' +
        '</div>' +
        '<div class="content" id="content"><div class="empty"><span class="spin"></span></div></div>' +
      '</div></div>';
    DL.drive.onStatus();
    route();
    updateBadges();
  }
  DL.toggleSide = function () {
    var s = document.getElementById('sidebar'), sc = document.getElementById('sideScrim');
    if (s) s.classList.toggle('open'); if (sc) sc.classList.toggle('show');
  };
  DL.closeSide = function () {
    var s = document.getElementById('sidebar'), sc = document.getElementById('sideScrim');
    if (s) s.classList.remove('open'); if (sc) sc.classList.remove('show');
  };
  DL.toggleLang = async function () {
    var l = DL.state.lang === 'en' ? 'bn' : 'en';
    DL.state.lang = l;
    var s = DL.state.settings || defaultSettings(); s.lang = l;
    await saveSettings(s);
    renderShell();
  };
  DL.toggleTheme = async function () {
    var t = DL.state.theme === 'dark' ? 'light' : 'dark';
    var s = DL.state.settings || defaultSettings(); s.theme = t;
    await saveSettings(s);
    renderShell();
  };
  async function updateBadges() {
    try {
      var jobs = await DL.db.all('jobs');
      var today = U.todayStr();
      var overdueJobs = jobs.filter(function (j) { return ['pending', 'processing', 'printing', 'finishing'].indexOf(j.status) >= 0 && j.deliveryDate && j.deliveryDate < today; }).length;
      var dueToday = jobs.filter(function (j) { return j.status === 'ready' || j.deliveryDate === today; }).length;
      var bj = document.getElementById('badge_jobs'), bd = document.getElementById('badge_deliveries');
      if (bj) { bj.textContent = overdueJobs; bj.classList.toggle('hidden', !overdueJobs); }
      if (bd) { bd.textContent = dueToday; bd.classList.toggle('hidden', !dueToday); }
    } catch (e) {}
  }
  DL.updateBadges = updateBadges;

  /* ---------------- Router ---------------- */
  function parseRoute() {
    var h = (location.hash || '#/dashboard').replace(/^#\//, '');
    var parts = h.split('/').filter(function (x) { return x !== ''; });
    return { name: parts[0] || 'dashboard', args: parts.slice(1) };
  }
  async function route() {
    var r = parseRoute();
    DL.state.route = r.name; DL.state.params = r.args;
    var titleEl = document.getElementById('pageTitle');
    var meta = ROUTE_TITLES[r.name];
    if (titleEl && meta) titleEl.textContent = DL.L(meta.bn, meta.en);
    Array.prototype.forEach.call(document.querySelectorAll('.nav a'), function (a) {
      a.classList.toggle('active', a.getAttribute('data-route') === r.name);
    });
    var content = document.getElementById('content');
    if (!content) return;
    var view = DL.views[r.name];
    if (!view) { content.innerHTML = '<div class="empty"><div class="big">' + DL.L('পেজ পাওয়া যায়নি', 'Page not found') + '</div></div>'; return; }
    content.innerHTML = '<div class="empty"><span class="spin"></span> ' + DL.L('লোড হচ্ছে…', 'Loading…') + '</div>';
    try { await view(content, r.args); }
    catch (e) {
      console.error(e);
      content.innerHTML = '<div class="empty"><div class="big">' + DL.L('ত্রুটি ঘটেছে', 'Something went wrong') + '</div><div class="small">' + DL.esc(e.message || e) + '</div></div>';
    }
    updateBadges();
  }
  DL.route = route;
  DL.refresh = function () { route(); };
  DL.navigate = function (hash) { if (location.hash === hash) route(); else location.hash = hash; };
  g.addEventListener('hashchange', function () {
    var r = parseRoute();
    if (r.name === 'verify') { renderPublicVerify(r.args[0]); return; }
    if (DL.state.user && document.getElementById('content')) route();
    else if (DL.state.user) renderShell();
  });

  /* Public verification page (no login required): #/verify/<verifyId> */
  async function renderPublicVerify(verifyId) {
    try { await DL.db.init(); } catch (e) {}
    var app = document.getElementById('app');
    app.innerHTML = authShell('<div id="verifyBox"><div class="empty"><span class="spin"></span></div></div>');
    var box = document.getElementById('verifyBox');
    var vid = verifyId ? decodeURIComponent(verifyId) : '';
    await DL.views.verifyPage(box, vid);
    var back = document.createElement('div');
    back.className = 'center mt16';
    back.innerHTML = '<a href="#/dashboard">' + DL.L('← অ্যাপে ফিরে যান', '← Back to app') + '</a>';
    box.parentNode.appendChild(back);
  }
  DL.renderPublicVerify = renderPublicVerify;

  /* ---------------- Boot ---------------- */
  async function boot() {
    try {
      await DL.db.init();
      DL.deviceId = DL.db.deviceId();
      await loadSettings();
      // session restore
      var sid = null;
      try { sid = localStorage.getItem('dl_session'); } catch (e) {}
      if (sid) {
        var u = await DL.db.get('users', sid);
        if (u && u.active) DL.state.user = u;
      }
      var r = parseRoute();
      if (r.name === 'verify') { renderPublicVerify(r.args[0]); return; }
      var users = await DL.db.all('users');
      if (!users.length) { DL.showSetup(); return; }
      if (!DL.state.user) { DL.showLogin(); return; }
      renderShell();
    } catch (e) {
      console.error(e);
      document.getElementById('app').innerHTML = '<div class="empty" style="padding-top:80px"><div class="big">' + DL.L('স্টার্টআপ ত্রুটি', 'Startup error') + '</div><div>' + DL.esc(e.message || e) + '</div></div>';
    }
  }
  DL.boot = boot;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
