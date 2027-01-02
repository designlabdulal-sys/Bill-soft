"""Design Lab - browser feature checks (WhatsApp, backup/restore, Drive, print).

Usage:
  pip install playwright && python -m playwright install chromium   # or set CHROME_PATH
  CHROME_PATH=/path/to/chrome python tests/e2e/check_features.py http://127.0.0.1:8080
Exits non-zero if any check fails.
"""
import json, os, sys, tempfile
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8080'
CHROME = os.environ.get('CHROME_PATH') or None
ARGS = json.loads(os.environ.get('CHROME_ARGS', '[]'))
results = []

def check(name, cond, detail=''):
    results.append(bool(cond))
    print(('PASS ' if cond else 'FAIL ') + name + (('  :: ' + str(detail)) if detail and not cond else ''))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=ARGS, headless=True)
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/', wait_until='load')
    pg.wait_for_selector('#setupForm', timeout=20000)
    for n, v in [('bizName', 'Design Lab'), ('name', 'Owner'), ('email', 'owner@test.com'), ('password', 'Secret123'), ('password2', 'Secret123'), ('secQ', 'Q'), ('secA', 'A')]:
        pg.fill('#setupForm [name="%s"]' % n, v)
    pg.click('#setupForm button[type=submit]')
    pg.wait_for_selector('.nav a[data-route]', timeout=20000)
    pg.evaluate("DL.loadSampleData()"); pg.wait_for_timeout(1200)

    # 1) WhatsApp from invoice modal: must open wa.me with 880 number, no error
    inv_id = pg.evaluate("DL.db.all('invoices').then(a=>a.find(x=>x.customerMobile).id)")
    pg.evaluate("DL.viewInvoice('%s')" % inv_id); pg.wait_for_timeout(500)
    # Serve wa.me locally (sandbox has no internet) and capture the final URL the browser requests.
    seen = []
    ctx.route('https://wa.me/**', lambda route: (seen.append(route.request.url), route.fulfill(status=200, content_type='text/html', body='<html><body>wa</body></html>')))
    with ctx.expect_page(timeout=8000) as newp:
        pg.click("#modalRoot button:has-text('WhatsApp')")
    wa = newp.value
    # the pre-opened tab starts at about:blank and is navigated to wa.me a moment later
    for _ in range(100):
        if seen: break
        wa.wait_for_timeout(100)
    url = seen[0] if seen else wa.url
    check('WhatsApp opens wa.me link', 'wa.me/8801712000001' in url, url)
    check('WhatsApp message contains invoice number', 'INV-' in url, url)
    wa.close()
    ctx.unroute('https://wa.me/**')

    # 2) Quotation print HTML: no customer signature, QR not in quotation, authorized signature present
    qt = pg.evaluate("DL.db.all('quotations').then(a=>a[0].id)")
    html = pg.evaluate("(async()=>{const d=await DL.db.get('quotations','%s');return DL.docHTML(d,'quotation')})()" % qt)
    check('print: no customer signature label', 'কাস্টমারের স্বাক্ষর' not in html and "Customer's Signature" not in html)
    check('print: authorized signature present', 'কর্তৃপক্ষের স্বাক্ষর' in html)
    check('print: quotation has no QR', 'qrCodeBox' not in html)
    ihtml = pg.evaluate("(async()=>{const d=await DL.db.get('invoices','%s');DL._docPayments=await DL.db.all('payments');return DL.docHTML(d,'invoice')})()" % inv_id)
    check('print: invoice QR sits in left signature slot', 'sig-left' in ihtml and ihtml.index('qrCodeBox') < ihtml.index('sig-right'))
    check('print: invoice total/due correct', 'সর্বমোট' in ihtml and 'বাকি' in ihtml)

    # 3) Local backup download + import (merge) round-trip
    pg.goto(BASE + '/#/settings'); pg.wait_for_timeout(600)
    pg.evaluate("DL._setTab='backup';DL.refresh()"); pg.wait_for_timeout(600)
    before = pg.evaluate("DL.db.all('invoices').then(a=>a.length)")
    with pg.expect_download(timeout=8000) as dl:
        pg.evaluate("DL.exportBackup()")
    path = os.path.join(tempfile.mkdtemp(), dl.value.suggested_filename)
    dl.value.save_as(path)
    bundle = json.load(open(path, encoding='utf-8'))
    check('backup file downloads as JSON with invoices', isinstance(bundle, dict) and len(json.dumps(bundle)) > 1000, path)
    pg.set_input_files('#importFile', path)
    pg.wait_for_timeout(500)
    pg.click("#modalRoot button:has-text('Merge')") if pg.query_selector("#modalRoot button:has-text('Merge')") else pg.click("#modalRoot button.primary")
    pg.wait_for_timeout(1500)
    after = pg.evaluate("DL.db.all('invoices').then(a=>a.length)")
    check('restore (merge) keeps invoice count consistent', after == before, (before, after))

    # 4) Drive: without Client ID -> Bangla message, no uncaught error
    msg = pg.evaluate("(async()=>{try{await DL.drive.connect();return 'ok'}catch(e){return e.message}})()")
    check('Drive without Client ID gives clear message', 'Client ID' in msg, msg)
    # 5) Drive with a Client ID but offline Google script -> readable error, app still usable
    pg.evaluate("(async()=>{DL.state.settings.drive.clientId='test-client.apps.googleusercontent.com';})()")
    msg2 = pg.evaluate("(async()=>{try{await DL.drive.connect();return 'ok'}catch(e){return e.message}})()")
    check('Drive with Client ID returns handled error when Google unreachable', isinstance(msg2, str) and len(msg2) > 0, msg2)
    pg.evaluate("(async()=>{DL.state.settings.drive.clientId='';})()")

    # 6) Every page renders without uncaught errors
    for r in ['dashboard', 'invoices', 'quotations', 'customers', 'products', 'payments', 'jobs', 'deliveries', 'accounts', 'inventory', 'employees', 'reports', 'comms', 'settings']:
        pg.goto(BASE + '/#/' + r); pg.wait_for_timeout(350)
        txt = pg.inner_text('#content')
        check('page ' + r + ' renders', 'ত্রুটি ঘটেছে' not in txt and 'Something went wrong' not in txt)

    check('no uncaught page errors', not errors, errors[:3])
    b.close()

print('\nRESULT: %d/%d checks passed' % (sum(results), len(results)))
sys.exit(0 if all(results) else 1)
