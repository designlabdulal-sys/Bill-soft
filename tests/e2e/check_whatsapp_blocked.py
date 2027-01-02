"""Design Lab - WhatsApp when the browser blocks pop-ups / the app runs in a frame.

Usage: CHROME_PATH=/path/chrome CHROME_ARGS='[]' python tests/e2e/check_whatsapp_blocked.py http://127.0.0.1:8080
Scenarios (real clicks, wa.me is served locally because the sandbox has no internet):
  A. normal browser                       -> WhatsApp opens in a new tab, no popup step
  B. browser blocks new tabs              -> current page is redirected to WhatsApp, no popup step
  C. app in frame WITH pop-up permission  -> WhatsApp opens in a new tab
  D. app in frame WITHOUT pop-up/top-nav  -> notice toast, no popup/modal, no crash
"""
import json, os, sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8080'
CHROME = os.environ.get('CHROME_PATH') or None
ARGS = json.loads(os.environ.get('CHROME_ARGS', '[]'))
res = []
def check(name, cond, detail=''):
    res.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name + ('' if cond or not detail else '  :: ' + str(detail)))

def setup_and_invoice(pg):
    pg.goto(BASE + '/', wait_until='load'); pg.wait_for_selector('#setupForm', timeout=20000)
    for n, v in [('bizName', 'Design Lab'), ('name', 'Owner'), ('email', 'owner@test.com'), ('password', 'Secret123'), ('password2', 'Secret123'), ('secQ', 'Q'), ('secA', 'A')]:
        pg.fill('#setupForm [name="%s"]' % n, v)
    pg.click('#setupForm button[type=submit]'); pg.wait_for_selector('.nav a[data-route]', timeout=20000)
    pg.evaluate("""DL.db.put('customers',{id:'c-w',name:'Rahim',mobile:'+880 1712-345678',address:'',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),version:1})""")
    pg.evaluate("""DL.db.put('invoices',{id:'i-w',number:'INV-2026-0900',date:'2026-12-28',customerId:'c-w',customerName:'Rahim',customerMobile:'+880 1712-345678',items:[{name:'Card',qty:1,rate:500}],total:500,totals:{subtotal:500,total:500},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),version:1})""")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=ARGS, headless=True)
    wa_hits = []
    def wa_route(ctx):
        ctx.route('https://wa.me/**', lambda r: (wa_hits.append(r.request.url), r.fulfill(status=200, content_type='text/html', body='<html><body>wa</body></html>')))

    # A + B: top-level page
    ctx = b.new_context(); wa_route(ctx); pg = ctx.new_page()
    setup_and_invoice(pg)
    pg.evaluate("DL.navigate('#/invoices')"); pg.wait_for_timeout(400)
    pg.evaluate("DL.viewInvoice('i-w')"); pg.wait_for_timeout(400)
    # A
    wa_hits.clear(); n0 = len(ctx.pages)
    with ctx.expect_page() as np:
        pg.click("#modalRoot button:has-text('WhatsApp')")
    pg.wait_for_timeout(1200)
    check('A normal browser: WhatsApp opens in a new tab', wa_hits and wa_hits[0].startswith('https://wa.me/8801712345678'), wa_hits)
    check('A no popup/modal step shown', pg.locator('#modalRoot .modal').count() == 0 or 'লিংক খুলুন' not in pg.inner_text('#modalRoot'))
    np.value.close()
    # B: browser refuses new tabs (simulated blocker)
    pg2 = ctx.new_page(); pg2.goto(BASE + '/#/invoices'); pg2.wait_for_timeout(500)
    pg2.evaluate("window.open = function(){ return null; }")
    pg2.evaluate("DL.viewInvoice('i-w')"); pg2.wait_for_timeout(400)
    wa_hits.clear()
    with pg2.expect_navigation(url=lambda u: 'wa.me' in u, timeout=8000):
        pg2.click("#modalRoot button:has-text('WhatsApp')")
    check('B blocked tabs: current page redirected to WhatsApp', pg2.url.startswith('https://wa.me/8801712345678'), pg2.url)
    check('B no popup/modal step shown', 'লিংক খুলুন' not in pg2.content())
    ctx.close()

    # C + D: app inside an iframe
    def framed(sandbox):
        ctx2 = b.new_context(); wa_route(ctx2); top = ctx2.new_page()
        setup_and_invoice(top)
        top.evaluate("""(sb)=>{ document.body.innerHTML = '<iframe id="host" sandbox="'+sb+'" src="/index.html" style="width:1100px;height:800px;border:0"></iframe>'; }""", sandbox)
        top.wait_for_timeout(1500)
        fr = [f for f in top.frames if f != top.main_frame][0]
        fr.wait_for_selector('.nav a[data-route]', timeout=20000)
        fr.evaluate("""()=>{ const b=document.createElement('button'); b.id='waTest'; b.textContent='wa'; b.onclick=()=>DL._waInvoice('i-w'); document.body.appendChild(b); }""")
        print('button injected', flush=True)
        return ctx2, top, fr
    ALLOW = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'
    print('step C framing', flush=True)
    ctx2, top, fr = framed(ALLOW)
    print('step C framed ready', flush=True)
    wa_hits.clear()
    with ctx2.expect_page(timeout=8000) as np2:
        fr.click('#waTest', timeout=8000)
        print('clicked C', flush=True)
    pg_wa = np2.value; pg_wa.wait_for_timeout(1000)
    check('C framed with pop-up permission: WhatsApp opens in new tab', wa_hits and wa_hits[0].startswith('https://wa.me/8801712345678'), wa_hits)
    ctx2.close()

    print('step D framing', flush=True)
    ctx3, top3, fr3 = framed('allow-scripts allow-same-origin allow-forms')
    print('step D framed ready', flush=True)
    wa_hits.clear(); pages_before = len(ctx3.pages)
    fr3.click('#waTest'); top3.wait_for_timeout(1200)
    check('D framed without pop-up permission: no new tab, no wa.me request', len(ctx3.pages) == pages_before and not wa_hits, wa_hits)
    check('D no popup/modal step shown', 'লিংক খুলুন' not in fr3.content())
    check('D notice toast shown', 'আলাদা ব্রাউজার ট্যাবে' in fr3.content() or 'আলাদা' in fr3.content())
    ctx3.close(); b.close()

print('\nRESULT: %d/%d blocked-popup checks passed' % (sum(res), len(res)))
sys.exit(0 if all(res) else 1)
