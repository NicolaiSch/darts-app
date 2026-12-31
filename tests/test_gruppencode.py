import helfer as h; from helfer import *
from datenbank_nachbau import Fire
url=serve(8961)
with sync_playwright() as pw:
    b=pw.chromium.launch(); f=Fire()
    def ctx(w=390,hh=844,state=None,**o):
        c=h._new(b,viewport={'width':w,'height':hh},**o); c.route('https://firestore.googleapis.com/**',lambda r:f.handle('A',r))
        if state: c.add_init_script(f"if(!localStorage.getItem('{KEY}'))localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))})")
        return c
    def op(c): p=c.new_page(); p.E=[]; p.on('pageerror',lambda e:p.E.append(str(e))); p.goto(url); return p
    shown=lambda p:p.is_visible('#code-dialog'); wait=lambda p:p.wait_for_selector('#code-dialog[open]',timeout=6000)
    c=ctx(); p=op(c); p.wait_for_timeout(1200); check('während der Startanimation noch nicht',not shown(p) and p.query_selector('#start-scene') is not None); wait(p); p.wait_for_timeout(300); check('danach gefragt',shown(p)); p.screenshot(path='bilder/h1.png')
    p.fill('#code-input','FALSCHERCODE1'); p.click('#code-connect-btn'); p.wait_for_function("document.getElementById('code-status').textContent.includes('gibt es nicht')"); check('falscher Code bleibt offen',shown(p)); p.wait_for_timeout(100); p.screenshot(path='bilder/h2.png')
    p.click('#code-skip-btn'); check('ohne Code spielen',not shown(p)); p.click('[data-mode="x01"]'); check('App bedienbar',p.is_visible('#start-match-btn')); p.reload(); p.wait_for_timeout(3600); check('Neuladen fragt nicht nochmal',not shown(p)); p.close()
    p=op(c); wait(p); check('nächstes Öffnen fragt wieder',shown(p)); f.off={'A'}; p.fill('#code-input','TESTCODE2345'); p.press('#code-input','Enter'); p.wait_for_function("document.getElementById('code-status').textContent.includes('Internet')"); f.off=set(); check('offline: Hinweis',shown(p)); p.press('#code-input','Enter'); p.wait_for_selector('#code-dialog',state='hidden'); check('verbunden','gemeinsame Statistik' in p.inner_text('#toast-banner') and p.evaluate("JSON.parse(localStorage.darts_by_nico_cloud).code")=='TESTCODE2345'); p.close()
    p=op(c); p.wait_for_timeout(4000); check('mit Code nie wieder',not shown(p)); check('fehlerfrei',not p.E,p.E); p.click('#settings-btn'); p.click('#cloud-leave-btn'); p.click('#confirm-action-btn'); p.close(); p=op(c); wait(p); check('nach Trennen wieder',shown(p)); p.keyboard.press('Escape'); check('Escape schließt',not shown(p)); c.close()
    a=App(b,url,state=base_state(mode='501',x01Start='501')); a.mode('x01'); a.click('#start-match-btn'); st=a.state(); a.close(); c=ctx(state=st); p=op(c); p.wait_for_timeout(1500); check('laufendes Match: keine Frage',not shown(p)); c.close()
    s=base_state(startAnim=False,theme='light'); c=ctx(320,568,state=s); p=op(c); wait(p); p.wait_for_timeout(300); r=p.evaluate("(()=>{const r=document.getElementById('code-skip-btn').getBoundingClientRect();return [r.bottom<=innerHeight,document.documentElement.scrollWidth<=innerWidth]})()"); check('klein passt',all(r),r); p.screenshot(path='bilder/h3.png'); c.close(); b.close()
print(sum(r for _,r in results),len(results))
