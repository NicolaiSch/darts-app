from helfer import *
url=serve(8851)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for ins in(0,59):
        for th in('dark','light'):
            c=b.new_context(**{k:v for k,v in pw.devices['iPhone 15'].items() if k!='default_browser_type'} | {'viewport':{'width':393,'height':852-(59-ins)}}); p=c.new_page(); err=[]; p.on('pageerror',lambda e:err.append(str(e)))
            c.new_cdp_session(p).send('Emulation.setSafeAreaInsetsOverride',{'insets':dict(top=ins,bottom=34,left=0,right=0)})
            s=base_state(mode='501',theme=th); s['players']=['Nico','Marki','Kai']; s['roster']=s['players']
            p.add_init_script(f"Object.defineProperty(navigator,'standalone',{{value:true}});localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))})"); p.goto(url)
            def bar(n):
                r=p.evaluate("(()=>{const e=document.getElementById('edge-bar'),r=e.getBoundingClientRect(),s=getComputedStyle(e);const o=e.style.pointerEvents;e.style.pointerEvents='auto';const hit=document.elementFromPoint(innerWidth/2,4)===e;e.style.pointerEvents=o;return [r.top,r.width,r.height,s.backgroundColor,getComputedStyle(document.body).backgroundColor,hit]})()")
                check(f'{ins}/{th} {n}: deckender Streifen oben',r[0]==0 and r[1]==393 and r[2]==max(ins,12) and r[3]==r[4] and r[5],r)
            p.wait_for_selector('#start-scene',state='detached'); bar('Start'); p.tap('[data-mode="x01"]'); p.wait_for_timeout(300); p.evaluate('scrollTo(0,400)'); bar('gescrollt'); p.tap('#start-match-btn'); p.wait_for_timeout(200); bar('Match')
            y=p.locator('.match-actions').bounding_box()['y']; check(f'{ins}/{th}: Knöpfe unter dem Streifen',max(ins,12)<=y<=max(ins,12)+12,y)
            k=p.locator('#numpad-ok-btn').bounding_box(); check(f'{ins}/{th}: OK sichtbar',k['y']+k['height']<=p.evaluate('innerHeight')-34,k)
            p.tap('.match-actions [data-theme-toggle]'); p.wait_for_timeout(250); bar('nach Umschalten'); p.screenshot(path=f'bilder/r_{ins}_{th}.png'); check('keine Fehler',not err,err); c.close()
    a=App(b,url,state=base_state()); check('Browser/Android: kein Streifen',not a.vis('#edge-bar')); a.close(); b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
