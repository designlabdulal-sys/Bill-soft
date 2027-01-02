"""Design Lab - WhatsApp one-click bill checks (real browser, real UI clicks).

Usage: CHROME_PATH=/path/chrome CHROME_ARGS='[]' python tests/e2e/check_whatsapp.py http://127.0.0.1:8080
Checks: +880 number format in the link, one-click send from the post-save dialog,
photo/video link appended when saved in Settings, invalid numbers blocked, every wa.me link in pages is 880-format.
"""
import json, os, re, sys
from urllib.parse import unquote, urlparse, parse_qs
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8080'
CHROME = os.environ.get('CHROME_PATH') or None
ARGS = json.loads(os.environ.get('CHROME_ARGS', '[]'))
MEDIA = 'https://drive.google.com/drive/folders/design-lab-samples'
res = []
def check(name, cond, detail=''):
    res.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name + ('' if cond or not detail else '  :: ' + str(detail)))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=ARGS, headless=True)
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    sent = []
    ctx.route('https://wa.me/**', lambda r: (sent.append(r.request.url), r.fulfill(status=200, content_type='text/html', body='<html><body>wa</body></html>')))

    pg.goto(BASE + '/', wait_until='load')
    pg.wait_for_selector('#setupForm', timeout=20000)
    for n, v in [('bizName', 'Design Lab'), ('name', 'Owner'), ('email', 'owner@test.com'), ('password', 'Secret123'), ('password2', 'Secret123'), ('secQ', 'Q'), ('secA', 'A')]:
        pg.fill('#setupForm [name="%s"]' % n, v)
    pg.click('#setupForm button[type=submit]')
    pg.wait_for_selector('.nav a[data-route]', timeout=20000)

    # --- Settings: save photo/video link (and reject a non-https one)
    pg.goto(BASE + '/#/settings'); pg.wait_for_selector('#bizForm', timeout=8000)
    pg.fill('#bizForm [name="waMediaLink"]', 'javascript:alert(1)')
    pg.click('#bizForm button[type=submit]'); pg.wait_for_timeout(400)
    saved = pg.evaluate("DL.state.settings.business.waMediaLink || ''")
    check('settings rejects non-https media link', saved == '', saved)
    pg.fill('#bizForm [name="waMediaLabel"]', 'আমাদের নমুনা ছবি ও ভিডিও')
    pg.fill('#bizForm [name="waMediaLink"]', MEDIA)
    pg.click('#bizForm button[type=submit]'); pg.wait_for_timeout(500)
    check('settings saves https media link', pg.evaluate("DL.state.settings.business.waMediaLink") == MEDIA)

    # --- Create a bill with a +880 formatted customer number, then one-click WhatsApp
    pg.goto(BASE + '/#/invoices/new'); pg.wait_for_selector('#invForm', timeout=8000)
    pg.fill('#f_customerName', 'Rahim Traders')
    pg.fill('#f_customerMobile', '+880 1712-345678')
    pg.evaluate("DL._addItem()"); pg.wait_for_timeout(100)
    row = pg.locator('#itemsBox .item-block').first
    row.locator('.it-name').fill('Visiting card'); row.locator('.it-qty').fill('2'); row.locator('.it-rate').fill('500')
    row.locator('.it-rate').dispatch_event('input'); pg.evaluate("DL._docRecalc()")
    pg.click("button:has-text('ইনভয়েস তৈরি করুন')"); pg.wait_for_timeout(1200)
    btn = pg.locator("#modalRoot button:has-text('WhatsApp-এ বিল পাঠান')")
    check('post-save dialog shows one-click WhatsApp for +880 number', btn.count() == 1)
    sent.clear()
    btn.first.click(); pg.wait_for_timeout(1200)
    check('one click opens a wa.me link', len(sent) == 1, sent)
    pg.evaluate('DL.closeModal()'); pg.wait_for_timeout(200)
    if sent:
        u = urlparse(sent[0]); text = unquote(parse_qs(u.query).get('text', [''])[0])
        check('link uses 8801XXXXXXXXX (no +, no 0)', u.path == '/8801712345678', u.path)
        check('message contains invoice number', bool(re.search(r'INV-\d{4}-\d{4}', text)), text[:120])
        check('message contains the saved photo/video link', MEDIA in text, text)
        check('message contains the total amount', '1,000' in text or '1000' in text, text)

    # --- Invalid number: no WhatsApp button, and the send action refuses with a message
    pg.goto(BASE + '/#/invoices/new'); pg.wait_for_selector('#invForm', timeout=8000)
    pg.fill('#f_customerName', 'Bad Number Co'); pg.fill('#f_customerMobile', '0121234')
    pg.evaluate("DL._addItem()"); pg.wait_for_timeout(100)
    row = pg.locator('#itemsBox .item-block').first
    row.locator('.it-name').fill('Sticker'); row.locator('.it-qty').fill('1'); row.locator('.it-rate').fill('100')
    pg.evaluate("DL._docRecalc()")
    pg.click("button:has-text('ইনভয়েস তৈরি করুন')"); pg.wait_for_timeout(1200)
    check('invalid mobile: no one-click WhatsApp button', pg.locator("#modalRoot button:has-text('WhatsApp-এ বিল পাঠান')").count() == 0)
    bad_id = pg.evaluate("DL.db.all('invoices').then(a=>a.find(x=>x.customerName==='Bad Number Co').id)")
    sent.clear(); pg.evaluate("DL._waInvoice('%s')" % bad_id); pg.wait_for_timeout(500)
    check('invalid mobile: no wa.me request is made', len(sent) == 0, sent)

    # --- Every wa.me link rendered on the app pages must be in 880 format
    bad_links = []
    for r in ['invoices', 'payments', 'deliveries', 'comms', 'customers']:
        pg.goto(BASE + '/#/' + r); pg.wait_for_timeout(500)
        for h in pg.eval_on_selector_all("a[href*='wa.me']", "els => els.map(e => e.getAttribute('href'))"):
            m = re.search(r'wa\.me/(\d+)', h or '')
            if m and not re.fullmatch(r'8801[3-9]\d{8}', m.group(1)):
                bad_links.append((r, h))
    check('all wa.me links on pages use 880 format', not bad_links, bad_links[:3])
    check('no uncaught page errors', not errs, errs[:3])
    b.close()

print('\nRESULT: %d/%d WhatsApp checks passed' % (sum(res), len(res)))
sys.exit(0 if all(res) else 1)
