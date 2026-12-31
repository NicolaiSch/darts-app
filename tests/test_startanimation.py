import helfer as h; from helfer import *
import time
url=serve(8943)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def go(state=None,w=390,hh=844,**o):
        c=h._new(b,viewport={'width':w,'height':hh},**o); c.add_init_script("try{sessionStorage.setItem('darts_code_asked','1')}catch{}"); p=c.new_page(); p.E=[]; p.on('pageerror',lambda e:p.E.append(str(e)))
        if state is not None: c.add_init_script("([k,v])=>0" if False else f"if(!localStorage.getItem('{KEY}'))localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))})")
        p.goto(url,wait_until='commit'); return p
    on=lambda p:p.query_selector('#start-scene') is not None
    p=go(); p.wait_for_selector('#start-scene',timeout=2000); p.wait_for_function("document.querySelector('#mode-tiles')"); check('läuft, App lädt dahinter',on(p) and p.locator('.category-tiles .mode-tile').count()==3); p.wait_for_timeout(700); p.screenshot(path='bilder/b1.png'); t=time.time(); p.wait_for_selector('#start-scene',state='detached',timeout=4000); d=p.evaluate("Date.now()-Number(sessionStorage.darts_start)"); check('endet nach 3 s',2950<d<3500,d); check('App bedienbar',p.locator('[data-category="party"]').click() is None and p.is_visible('#category-title')); check('fehlerfrei',not p.E,p.E)
    p.reload(); p.wait_for_timeout(100); check('Neuladen: keine Wiederholung',not on(p)); p.goto(url); p.wait_for_timeout(100); check('neu öffnen: wieder da',on(p)); p.wait_for_timeout(600); p.reload(); p.wait_for_timeout(150); s=p.evaluate("Date.now()-Number(sessionStorage.darts_start)"); check('Update-Neustart läuft weiter',on(p) and s>700,s)
    x=p.locator('[data-mode="x01"]').bounding_box(); p.mouse.click(x['x']+40,x['y']+40); check('Tipp überspringt',not on(p)); check('Kachel nicht mitgedrückt',p.is_visible('#category-start')); p.mouse.click(x['x']+40,x['y']+40); check('danach normal',p.is_visible('#start-match-btn')); p.context.close()
    p=go(); p.wait_for_function("document.querySelector('#nav-setup-btn')"); p.keyboard.press('Enter'); check('Taste überspringt',not on(p)); 
    p.click('#settings-btn'); check('Schalter an',p.is_checked('#cfg-start-anim')); p.locator('#cfg-start-anim').scroll_into_view_if_needed(); p.wait_for_timeout(200); p.screenshot(path='bilder/b2.png'); p.click('label:has(#cfg-start-anim)'); p.click('#settings-close-btn'); p.goto(url); p.wait_for_timeout(60); check('ausgeschaltet: weg',not on(p)); p.context.close()
    a=App(b,url,state=base_state(mode='501',x01Start='501')); a.mode('x01'); a.click('#start-match-btn'); st=a.state(); a.close(); p=go(st); p.wait_for_function("document.querySelector('#undo-btn')"); check('laufendes Match: sofort da',not on(p) and p.is_visible('#undo-btn')); p.context.close()
    p=go(reduced_motion='reduce'); p.wait_for_function("document.querySelector('#nav-setup-btn')"); check('reduzierte Bewegung: weg',not on(p)); p.context.close()
    p=go(dict(base_state(),x=1)|{'cfg':base_state()['cfg']|{'theme':'light'}},w=820,hh=1180); p.wait_for_timeout(2300); p.screenshot(path='bilder/b3.png'); p.wait_for_timeout(1200); check('hell',not on(p) and not p.E); p.context.close()
    p=go(); p.context.close()
    c=h._new(b); c.add_init_script(f"localStorage.setItem('{KEY}','kaputt{{')"); p=c.new_page(); p.goto(url); p.wait_for_timeout(3300); check('kaputter Speicher',not on(p) and p.is_visible('.category-tiles')); c.close()
    b.close()
print(sum(r for _,r in results),len(results))
