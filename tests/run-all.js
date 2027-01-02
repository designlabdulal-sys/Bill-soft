/* Design Lab — Automated tests (Node). Run: npm test  (or node tests/run-all.js) */
'use strict';
const U = require('../js/utils.js');

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name); }
}
function eq(a, b) { return Math.abs(Number(a) - Number(b)) < 0.001; }

(async function run() {
  // 1) Billing calculation
  let t = U.calcTotals([{ qty: 2, rate: 100 }, { qty: 1, rate: 50 }], 20, 5);
  check('calc: subtotal 250', eq(t.subtotal, 250));
  check('calc: taxable 230 after flat discount', eq(t.taxable, 230));
  check('calc: VAT 5% = 11.50', eq(t.vat, 11.5));
  check('calc: total 241.50', eq(t.total, 241.5));

  // item-level percent discount
  t = U.calcTotals([{ qty: 1, rate: 1000, discount: 10, discountType: 'percent' }], 0, 0);
  check('calc: item 10% discount -> 900', eq(t.subtotal, 900) && eq(t.itemDiscount, 100));

  // flat discount capped at subtotal
  t = U.calcTotals([{ qty: 1, rate: 100 }], 500, 0);
  check('calc: flat discount capped, total 0', eq(t.total, 0));

  // qty*rate rounding per line
  t = U.calcTotals([{ qty: 3, rate: 33.333 }], 0, 0);
  check('calc: line rounding 99.999 -> 100.00', eq(t.subtotal, 100));

  // 2) Invoice paid / due / status
  const pays = [
    { invoiceId: 'i1', type: 'receive', amount: 400 },
    { invoiceId: 'i1', type: 'receive', amount: 600 },
    { invoiceId: 'i1', type: 'receive', amount: 999, cancelled: true },
    { invoiceId: 'i2', type: 'receive', amount: 100 }
  ];
  check('paid: sums non-cancelled only (1000)', eq(U.invoicePaid(pays, 'i1'), 1000));
  check('status: fully paid', U.invoiceStatus({ id: 'i1', total: 1000 }, pays) === 'paid');
  check('status: partial', U.invoiceStatus({ id: 'i2', total: 500 }, pays) === 'partial');
  check('status: due', U.invoiceStatus({ id: 'i3', total: 500 }, pays) === 'due');
  check('status: cancelled overrides', U.invoiceStatus({ id: 'i1', total: 1000, cancelled: true }, pays) === 'cancelled');
  check('dueOf: partial due 400', eq(U.dueOf({ id: 'i2', total: 500 }, pays), 400));
  check('dueOf: cancelled invoice due 0', eq(U.dueOf({ id: 'i1', total: 1000, cancelled: true }, pays), 0));

  // 3) Stock logic
  check('stock: in adds', eq(U.stockApply(10, 'in', 5), 15));
  check('stock: out subtracts', eq(U.stockApply(10, 'out', 3), 7));
  check('stock: adjust sets', eq(U.stockApply(10, 'adjust', 42), 42));
  check('stock: out can go negative mathematically (guarded at UI layer)', eq(U.stockApply(2, 'out', 5), -3));

  // 4) Numbering format (duplicate prevention building block)
  check('number: format INV-2026-0007', U.formatNumber('INV', 2026, 7) === 'INV-2026-0007');
  check('number: large seq', U.formatNumber('QT', 2026, 12345) === 'QT-2026-12345');

  // 5) Permissions
  check('perm: owner everything', U.can('owner', 'user.manage') && U.can('owner', 'invoice.cancel'));
  check('perm: staff cannot accounts', !U.can('staff', 'accounts.manage'));
  check('perm: staff can job.manage', U.can('staff', 'job.manage'));
  check('perm: accountant cannot job.manage', !U.can('accountant', 'job.manage'));
  check('perm: accountant can report.view', U.can('accountant', 'report.view'));
  check('perm: manager cannot user.manage', !U.can('manager', 'user.manage'));
  check('perm: admin can invoice.cancel', U.can('admin', 'invoice.cancel'));
  check('perm: manager cannot invoice.cancel', !U.can('manager', 'invoice.cancel'));

  // 6) Dates
  check('date: addDays +7', U.addDays('2026-12-28', 7) === '2027-01-04');
  check('date: diffDays', U.diffDays('2026-12-20', '2026-12-28') === 8);
  check('date: monthKey', U.monthKey('2026-12-28T10:00:00Z') === '2026-12');

  // 7) Password hashing round-trip
  const h = await U.hashPassword('Secret123');
  const packed = U.packHash(h);
  check('hash: packed format has algo$salt$hash', packed.split('$').length >= 3);
  check('hash: verify correct password', await U.verifyPassword('Secret123', { passHash: packed }));
  check('hash: reject wrong password', !(await U.verifyPassword('wrong', { passHash: packed })));
  const h2 = await U.hashPassword('Secret123');
  check('hash: different salt => different packed hash', packed !== U.packHash(h2));

  // 8) Money formatting
  check('money: grouping 1,23,456.50 -> contains 23,456', U.fmtMoney2(123456.5).indexOf('23,456') >= 0);

  // 9) Job statuses present & ordered
  check('jobs: 6 statuses in workflow order', U.JOB_STATUSES.map(s => s.key).join(',') === 'pending,processing,printing,finishing,ready,delivered');

  // 10) WhatsApp number normalisation (+880 format for wa.me)
  check('wa: 01XXXXXXXXX -> 8801XXXXXXXXX', U.waNumber('01712345678') === '8801712345678');
  check('wa: +880 with spaces/dashes', U.waNumber('+880 1712-345678') === '8801712345678');
  check('wa: 880 without plus', U.waNumber('8801712345678') === '8801712345678');
  check('wa: 0088 international prefix', U.waNumber('0088 01712345678') === '8801712345678');
  check('wa: bare 1XXXXXXXXX', U.waNumber('1712345678') === '8801712345678');
  check('wa: display is +880...', U.waDisplay('01712345678') === '+8801712345678');
  check('wa: invalid short number rejected', U.waNumber('017123') === '');
  check('wa: invalid operator 012 rejected', U.waNumber('01212345678') === '');
  check('wa: empty rejected', U.waNumber('') === '' && U.waLink('') === '');
  check('wa: link has no plus and encodes text', U.waLink('01712345678', 'hi there') === 'https://wa.me/8801712345678?text=hi%20there');
  check('media: https link accepted', U.safeHttpUrl('https://drive.google.com/x') === 'https://drive.google.com/x');
  check('media: javascript: rejected', U.safeHttpUrl('javascript:alert(1)') === '');
  check('media: no scheme rejected', U.safeHttpUrl('www.example.com') === '');

  console.log('\nRESULT: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST RUNNER ERROR:', e); process.exit(2); });
