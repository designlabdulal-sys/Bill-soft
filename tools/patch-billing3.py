# -*- coding: utf-8 -*-
# v1.0.3 patch:
# 1) Remove duplicate "Unit" field from item editor + Unit column from print (user: একক মূল্য ২ বার)
# 2) Password show/hide eye toggle on ALL password fields (via DL.field)
# 3) WhatsApp: fix waLink number bug (018.. -> 88018..), one-click send after bill save & after payment, list button
# 4) Print: flat-discount % label, print-color-adjust exact, table header repeat / row break avoidance
import sys

def rep(s, old, new, label):
    n = s.count(old)
    if n == 0 and new and new in s:
        print("SKIP already applied:", label); return s
    if n != 1:
        print("PATCH3 FAILED at", label, "count=", n); sys.exit(1)
    print("OK", label)
    return s.replace(old, new, 1)

# ---------- js/app.js : password toggle in DL.field ----------
p = '/home/user/DesignLab/js/app.js'; s = open(p, encoding='utf-8').read()
old = """    if (o.hint) return '<div class="field' + (o.full ? ' full' : '') + '"><label class="' + (o.required ? 'req' : '') + '">' + DL.esc(label) + '</label><input type="' + type + '" ' + attrs + '>' + (o.hint ? '<div class="tiny muted mt8">' + o.hint + '</div>' : '') + '</div>';
    return '<div class="field' + (o.full ? ' full' : '') + '"><label class="' + (o.required ? 'req' : '') + '">' + DL.esc(label) + '</label><input type="' + type + '" ' + attrs + '></div>';
  };"""
new = """    var inp = '<input type="' + type + '" ' + attrs + '>';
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
  };"""
s = rep(s, old, new, "app.js DL.field password toggle")
open(p, 'w', encoding='utf-8').write(s)

# ---------- js/views/comms.js : fix wa number bug ----------
p = '/home/user/DesignLab/js/views/comms.js'; s = open(p, encoding='utf-8').read()
old = """    if (!m) return '';
    if (m.startsWith('0')) m = '88' + m.slice(1);
    else if (!m.startsWith('880')) m = '88' + m;"""
new = """    if (!m) return '';
    if (m.startsWith('880')) { /* already includes BD country code */ }
    else if (m.startsWith('0')) m = '88' + m;
    else m = '880' + m;"""
s = rep(s, old, new, "comms.js waLink number fix (018 -> 88018)")
open(p, 'w', encoding='utf-8').write(s)

# ---------- js/views/billing.js ----------
p = '/home/user/DesignLab/js/views/billing.js'; s = open(p, encoding='utf-8').read()

# C1: remove separate Unit field from item editor (desc becomes full width)
old = r"""      '<div class="rowflex mt8" style="flex-wrap:nowrap;align-items:flex-end"><div class="field grow"><label class="tiny">' + DL.L('বিস্তারিত নোট (ঐচ্ছিক)', 'Details note (optional)') + '</label><input class="it-desc fin" placeholder="' + DL.L('সাইজ / রঙ / ফিনিশিং / বিশেষ নির্দেশনা...', 'Size / colour / finishing / special instruction...') + '" value="' + DL.esc(it.desc || '') + '"></div><div class="field" style="width:118px;flex:none"><label class="tiny">' + DL.L('একক', 'Unit') + '</label><input class="it-unit fin" placeholder="pc / set" value="' + DL.esc(it.unit || '') + '"></div></div>' +"""
new = """      '<div class="field mt8"><label class="tiny">' + DL.L('বিস্তারিত নোট (ঐচ্ছিক)', 'Details note (optional)') + '</label><input class="it-desc fin" placeholder="' + DL.L('সাইজ / রঙ / ফিনিশিং / বিশেষ নির্দেশনা...', 'Size / colour / finishing / special instruction...') + '" value="' + DL.esc(it.desc || '') + '"></div>' +"""
s = rep(s, old, new, "billing.js editor: remove separate Unit field")

# C2: remove Unit cell from print items row
old = """<td>' + DL.esc(it.unit || '') + '</td><td class="right">"""
new = """<td class="right">"""
s = rep(s, old, new, "billing.js print: remove Unit cell")

# C3: remove Unit header from print table
old = """<th>' + DL.L('একক', 'Unit') + '</th><th class="right">"""
new = """<th class="right">"""
s = rep(s, old, new, "billing.js print: remove Unit header")

# C4: flat discount row shows % when percent mode was used
old = """DL.L('ছাড়', 'Discount') + '</td><td class="right">− ' + U.fmtMoney2(doc.flatDiscount)"""
new = """DL.L('ছাড়', 'Discount') + (U.toNum(doc.flatDiscountPercent) > 0 ? ' (' + U.toNum(doc.flatDiscountPercent) + '%)' : '') + '</td><td class="right">− ' + U.fmtMoney2(doc.flatDiscount)"""
s = rep(s, old, new, "billing.js print: flat discount % label")

# C5: _waInvoice message (due date + signature) and unified waLink URL
old = r"""    var msg = DL.L('আসসালামু আলাইকুম, ', 'Hello, ') + (inv.customerName || '') + ',\n' + DL.L('আপনার ইনভয়েস ', 'Your invoice ') + inv.number + ' (' + DL.d(inv.date) + ') ' + DL.L('মোট: ', 'Total: ') + DL.money(inv.total) +
      (due > 0 ? DL.L('। বাকি আছে: ', '. Due amount: ') + DL.money(due) + DL.L('। অনুগ্রহ করে পেমেন্ট করুন।', '. Please make the payment.') : DL.L('। সম্পূর্ণ পরিশোধিত। ধন্যবাদ!', '. Fully paid. Thank you!'));
    if (mobile) g.open('https://wa.me/' + (mobile.startsWith('880') ? mobile : '88' + mobile) + '?text=' + encodeURIComponent(msg), '_blank');"""
new = r"""    var msg = DL.L('আসসালামু আলাইকুম, ', 'Hello, ') + (inv.customerName || '') + ',\n' + DL.L('আপনার ইনভয়েস ', 'Your invoice ') + inv.number + ' (' + DL.d(inv.date) + ') ' + DL.L('মোট: ', 'Total: ') + DL.money(inv.total) +
      (due > 0 ? DL.L('। বাকি আছে: ', '. Due amount: ') + DL.money(due) + (inv.dueDate ? DL.L(' (শেষ তারিখ: ', ' (due date: ') + DL.d(inv.dueDate) + ')' : '') + DL.L('। অনুগ্রহ করে পেমেন্ট করুন।', '. Please make the payment.') : DL.L('। সম্পূর্ণ পরিশোধিত। ধন্যবাদ!', '. Fully paid. Thank you!')) +
      '\n— ' + (DL.biz().name || 'Design Lab');
    if (mobile) { var _u = DL._waLink ? DL._waLink(mobile, msg) : ('https://wa.me/' + (mobile.startsWith('880') ? mobile : '88' + mobile) + '?text=' + encodeURIComponent(msg)); g.open(_u, '_blank'); }"""
s = rep(s, old, new, "billing.js _waInvoice unified + due date + signature")

# C6: after invoice save -> success modal with one-click WhatsApp / print options
old = """    if (advancePayId) DL.confirmBox(DL.L('রিসিট প্রিন্ট করবেন?', 'Print receipt?'), DL.L('জমার টাকার রিসিট এখনই প্রিন্ট/PDF করতে পারেন।', 'You can print/PDF the advance receipt now.'), function () { DL.printReceipt(advancePayId); }, DL.L('প্রিন্ট করুন', 'Print'));"""
new = """    var _hasMob = String(rec.customerMobile || '').replace(/\\D/g, '').length >= 10;
    if (_hasMob || advancePayId) {
      var _ob = [];
      if (_hasMob) _ob.push({ text: DL.L('WhatsApp-এ বিল পাঠান', 'Send Bill on WhatsApp'), cls: 'primary', action: "DL._waInvoice('" + rec.id + "')" });
      if (advancePayId) _ob.push({ text: DL.L('জমার রিসিট প্রিন্ট', 'Print Advance Receipt'), action: "DL.printReceipt('" + advancePayId + "')" });
      _ob.push({ text: DL.L('বিল প্রিন্ট/PDF', 'Print Bill/PDF'), action: "DL.printInvoice('" + rec.id + "','invoice')" });
      _ob.push({ text: DL.L('বন্ধ করুন', 'Close'), action: 'DL.closeModal()' });
      DL.openModal({ title: (editId ? DL.L('বিল আপডেট হয়েছে: ', 'Bill updated: ') : DL.L('বিল তৈরি হয়েছে: ', 'Bill created: ')) + rec.number, body: '<p style="margin:0;font-size:15px">' + DL.L('কাস্টমারের WhatsApp নম্বরে এক ক্লিকে বিল পাঠাতে পারেন, অথবা এখনই প্রিন্ট/PDF করতে পারেন।', 'Send the bill to the customer WhatsApp number with one click, or print/PDF it now.') + '</p>', buttons: _ob });
    }"""
s = rep(s, old, new, "billing.js post-save WhatsApp/print modal")

# C7: WhatsApp quick button in invoice list rows
old = r"""'<button class="btn sm" onclick="DL.printInvoice(\'' + i.id + '\',\'invoice\')">' + DL.L('প্রিন্ট/PDF', 'Print/PDF') + '</button>' +"""
new = r"""'<button class="btn sm" onclick="DL.printInvoice(\'' + i.id + '\',\'invoice\')">' + DL.L('প্রিন্ট/PDF', 'Print/PDF') + '</button>' +
            '<button class="btn sm" onclick="DL._waInvoice(\'' + i.id + '\')">WhatsApp</button>' +"""
s = rep(s, old, new, "billing.js invoice list WhatsApp button")
open(p, 'w', encoding='utf-8').write(s)

# ---------- js/views/payments.js ----------
p = '/home/user/DesignLab/js/views/payments.js'; s = open(p, encoding='utf-8').read()
if '(function (g)' not in s:
    print("PATCH3 FAILED: payments.js IIFE g not found"); sys.exit(1)

# D1: add DL._waPayment before DL.voidPayment
anchor = "  DL.voidPayment = function (id) {"
wa_fn = """  DL._waPayment = async function (id) {
    var p = await DL.db.get('payments', id); if (!p) return;
    var inv = p.invoiceId ? await DL.db.get('invoices', p.invoiceId) : null;
    var payments = await DL.db.all('payments');
    var mobile = String(p.customerMobile || (inv && inv.customerMobile) || '').replace(/\\D/g, '');
    if (!mobile) return DL.toast(DL.L('কাস্টমারের মোবাইল নম্বর নেই।', 'Customer has no mobile number.'), 'warn');
    var due = inv ? U.dueOf(inv, payments) : 0;
    var msg = DL.L('আসসালামু আলাইকুম, ', 'Hello, ') + (p.customerName || '') + ',\\n' +
      DL.L('আপনার পেমেন্ট গৃহীত হয়েছে। রিসিট নং: ', 'Your payment has been received. Receipt #: ') + (p.number || '') + '\\n' +
      DL.L('পরিমাণ: ', 'Amount: ') + DL.money(p.amount) + (p.method ? ' (' + p.method + ')' : '') +
      (inv ? '\\n' + DL.L('ইনভয়েস: ', 'Invoice: ') + inv.number + (due > 0 ? '\\n' + DL.L('বাকি আছে: ', 'Remaining due: ') + DL.money(due) : '\\n' + DL.L('সম্পূর্ণ পরিশোধিত। ধন্যবাদ!', 'Fully paid. Thank you!')) : '\\n' + DL.L('অগ্রিম পেমেন্ট হিসেবে জমা হয়েছে।', 'Received as advance payment.')) +
      '\\n— ' + (DL.biz().name || 'Design Lab');
    var u = DL._waLink ? DL._waLink(mobile, msg) : ('https://wa.me/' + (mobile.startsWith('880') ? mobile : '88' + mobile) + '?text=' + encodeURIComponent(msg));
    g.open(u, '_blank');
  };
"""
s = rep(s, anchor, wa_fn + anchor, "payments.js add DL._waPayment")

# D2: after payment save -> modal with print + WhatsApp receipt options
old = """    DL.confirmBox(DL.L('রিসিট প্রিন্ট করবেন?', 'Print receipt?'), DL.L('পেমেন্ট রিসিট নং ' + number + ' এখনই প্রিন্ট/PDF করতে পারেন।', 'You can print/PDF receipt ' + number + ' now.'), function () { DL.printReceipt(rec.id); }, DL.L('প্রিন্ট করুন', 'Print'));"""
new = """    var _pb = [{ text: DL.L('রিসিট প্রিন্ট/PDF', 'Print Receipt/PDF'), cls: 'primary', action: "DL.printReceipt('" + rec.id + "')" }];
    if (String(rec.customerMobile || '').replace(/\\D/g, '').length >= 10) _pb.push({ text: DL.L('WhatsApp-এ রিসিট পাঠান', 'Send Receipt on WhatsApp'), action: "DL._waPayment('" + rec.id + "')" });
    _pb.push({ text: DL.L('বন্ধ করুন', 'Close'), action: 'DL.closeModal()' });
    DL.openModal({ title: DL.L('পেমেন্ট সংরক্ষিত: ', 'Payment saved: ') + number, body: '<p style="margin:0;font-size:15px">' + DL.L('পেমেন্ট রিসিট নং ', 'Payment receipt ') + number + DL.L(' সংরক্ষিত হয়েছে — এখনই প্রিন্ট/PDF করুন অথবা কাস্টমারের WhatsApp নম্বরে পাঠান।', ' saved — print/PDF now or send it to the customer on WhatsApp.') + '</p>', buttons: _pb });"""
s = rep(s, old, new, "payments.js post-payment WhatsApp modal")

# D3a: due-list WhatsApp uses shared DL._waLink
old = """'https://wa.me/' + (mob.startsWith('880') ? mob : '88' + mob) + '?text=' + encodeURIComponent("""
new = """DL._waLink(mob, """
s = rep(s, old, new, "payments.js due-list uses DL._waLink")

# D3b: due-list message ends with actual business name
old = """DL.L('। অনুগ্রহ করে শীঘ্রই পেমেন্ট করুন। — Design Lab', '. Please pay soon. — Design Lab')"""
new = """DL.L('। অনুগ্রহ করে শীঘ্রই পেমেন্ট করুন।', '. Please pay soon.') + '\\n— ' + (DL.biz().name || 'Design Lab')"""
s = rep(s, old, new, "payments.js due-list business signature")
open(p, 'w', encoding='utf-8').write(s)

# ---------- css/app.css : password eye + print fidelity ----------
p = '/home/user/DesignLab/css/app.css'; s = open(p, encoding='utf-8').read()
old = "@media print{"
new = """.pw-wrap{display:block;position:relative}
.pw-wrap input{padding-right:42px!important}
.pw-eye{position:absolute;right:2px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:17px;line-height:1;padding:7px 8px;color:var(--muted)}
.pw-eye:hover{color:var(--text)}
.doc,.doc th,.doc .grand td,.doc .cname{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.doc thead{display:table-header-group}
.doc tr{break-inside:avoid}
@media print{"""
s = rep(s, old, new, "css pw-eye + print color adjust")
open(p, 'w', encoding='utf-8').write(s)

print("billing3 patch OK")
