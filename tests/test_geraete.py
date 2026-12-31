from helfer import *
url=serve(8841)
with sync_playwright() as pw:
    b=pw.chromium.launch(); D=pw.devices
    dev=['iPhone SE (3rd gen)','iPhone 13 Mini','iPhone 15','iPhone 15 Pro Max','Pixel 7','Galaxy S8','Galaxy S24','Galaxy A55','iPad Mini','Galaxy Tab S9']
    dev=[d for d in dev if d in D]; print(dev)
    for n in dev:
        for land in(0,1):
            k=n+(' landscape' if land else '')
            if k not in D: continue
            o={x:v for x,v in D[k].items() if x!='default_browser_type'}
            c=b.new_context(**o); p=c.new_page(); err=[]; p.on('pageerror',lambda e:err.append(str(e)))
            cd=c.new_cdp_session(p)
            if 'iPhone' in n and 'SE' not in n:
                cd.send('Emulation.setSafeAreaInsetsOverride',{'insets':dict(top=0,bottom=21,left=59,right=59) if land else dict(top=59,bottom=34,left=0,right=0)})
            s=base_state(mode='501',x01Start='501',handicap=True); p.add_init_script(f"if(!localStorage.getItem('{KEY}'))localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))})")
            p.goto(url); W,H=p.evaluate('[innerWidth,innerHeight]'); f=n.replace(' ','_')+('_q' if land else '')
            box=lambda q:p.locator(q).first.bounding_box()
            top,side=(59,0) if ('iPhone' in n and 'SE' not in n and not land) else (0,59 if 'iPhone' in n and 'SE' not in n else 0)
            g=box('#settings-btn'); t=box('.top-tools [data-theme-toggle]'); h1=box('h1')
            check(f'{k}: Zahnrad oben rechts im sicheren Bereich',g['y']>=top and g['x']+g['width']<=W-side and g['x']>W*.6 and g['y']<top+90 and h1['x']>=side,(g,W))
            nw=lambda:p.evaluate('document.documentElement.scrollWidth')<=W
            ok=nw(); p.screenshot(path=f'bilder/g_{f}_start.png')
            p.tap('#settings-btn'); p.wait_for_timeout(100); d=box('#settings-dialog'); vis=p.evaluate("(()=>{const e=document.querySelector('#settings-dialog');return e.open&&e.scrollWidth<=e.clientWidth})()")
            check(f'{k}: Einstellungsfenster',vis and d['x']>=0 and d['x']+d['width']<=W and d['y']>=0 and d['y']+d['height']<=H,d); p.screenshot(path=f'bilder/g_{f}_einst.png')
            p.tap('#settings-close-btn'); p.tap('[data-mode="x01"]'); ok=ok and nw()
            small=p.evaluate("[...document.querySelectorAll('input:not([type=checkbox]):not([type=file]),select')].filter(e=>e.offsetParent&&parseFloat(getComputedStyle(e).fontSize)<16).length")
            check(f'{k}: Felder lösen keinen Zoom aus',small==0,small); p.screenshot(path=f'bilder/g_{f}_setup.png')
            p.tap('#start-match-btn'); p.wait_for_timeout(150)
            tb=[x for x in p.locator('[data-theme-toggle]').all() if x.is_visible()]
            check(f'{k}: genau ein Design-Knopf im Match',len(tb)==1,len(tb)); q=tb[0].bounding_box()
            r=p.evaluate("[document.getElementById('match-round-badge'),document.querySelector('.match-actions')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right,e.scrollWidth-e.clientWidth]})")
            check(f'{k}: Knopf oben sichtbar, nichts überlappt',q['y']>=top and q['y']<top+90 and (r[0][1]==0 or r[0][1]<=r[1][0]+1) and r[1][2]<=0,(q,r))
            before=p.evaluate('document.documentElement.dataset.theme'); tb[0].tap(); after=p.evaluate('document.documentElement.dataset.theme'); p.wait_for_timeout(300); p.screenshot(path=f'bilder/g_{f}_match.png')
            check(f'{k}: schaltet im Match um',(before,after)==('dark','light') and p.locator('#view-match').is_visible())
            tb[0].tap()
            for x in '60': p.tap(f'#input-numpad-panel [data-num="{x}"]')
            p.tap('#numpad-ok-btn'); sc=json.loads(p.evaluate(f"localStorage.getItem('{KEY}')")); 
            check(f'{k}: Tippen trägt 60 ein',p.locator('#scoreboard-grid .score-num').first.inner_text()=='441',p.locator('#scoreboard-grid .score-num').first.inner_text())
            o2=box('#numpad-ok-btn'); check(f'{k}: OK im sicheren Bereich',land and o2['y']+o2['height']<=H or o2['y']+o2['height']<=H-(34 if top else 0) or W>700,o2)
            check(f'{k}: kein seitliches Scrollen, keine Fehler',ok and nw() and not err,err); c.close()
    # Einstellungsfenster-Verhalten
    a=App(b,url,state=base_state(),accept_downloads=True); a.p.route('**/fehlt',lambda r:r.abort())
    check('Startseite ohne Datensicherung/Sound',a.p.locator('#view-setup #export-data-btn, #view-setup #cfg-sound').count()==0)
    a.click('#settings-btn'); a.p.keyboard.press('Escape'); check('Escape/Zurück schließt',not a.vis('#settings-dialog'))
    a.click('#settings-btn'); a.p.mouse.click(5,400); check('Tippen daneben schließt',not a.vis('#settings-dialog'))
    a.click('#settings-btn')
    with a.p.expect_download() as dl: a.click('#export-data-btn')
    f=dl.value.path(); check('Export schließt Fenster, Hinweis sichtbar',not a.vis('#settings-dialog') and a.vis('#toast-banner'))
    a.click('#settings-btn')
    with a.p.expect_file_chooser() as fc: a.click('#import-data-btn')
    fc.value.set_files(f); a.p.wait_for_timeout(200); check('Import: Rückfrage bedienbar',a.vis('#confirm-action-modal')); a.click('#confirm-action-btn')
    cd=a.p.context.new_cdp_session(a.p); m=cd.send('Page.getAppManifest'); check('Manifest ohne Fehler',m['url'].endswith('darts-manifest.json') and not m['errors'],m['errors'])
    e=[x['errorId'] for x in cd.send('Page.getInstallabilityErrors')['installabilityErrors']]; check('auf Android installierbar',not [x for x in e if x not in('in-incognito',)],e)
    check('keine Fehler',not a.errors,a.errors); a.close()
    # iPhone als App: Teilen statt Download
    a=App(b,url,state=base_state()); a.p.evaluate("Object.defineProperty(navigator,'standalone',{value:true,configurable:true});navigator.canShare=()=>true;navigator.share=async d=>{window.__s=d&&d.files[0].name};0")
    a.click('#settings-btn'); a.click('#export-data-btn'); a.p.wait_for_timeout(100); check('iPhone-App: Sicherung über Teilen-Menü',(a.p.evaluate('window.__s')or'').endswith('.json')); a.close()
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
