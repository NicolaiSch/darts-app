from helfer import *
url=serve(8941)
SPY="window.__p=[];window.__s=0;const st=AudioBufferSourceNode.prototype.start,sp=AudioBufferSourceNode.prototype.stop;AudioBufferSourceNode.prototype.start=function(t){__p.push(this.buffer.duration);return st.call(this,t)};AudioBufferSourceNode.prototype.stop=function(){__s++;return sp.call(this)}"
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    def go(w=390,h=844,**c):
        a=App(b,url,state=base_state(mode='501',x01Start='501',**c),w=w,h=h); a.p.add_init_script(SPY); a.p.reload(); a.mode('x01'); a.p.wait_for_timeout(500); a.click('#start-match-btn'); return a
    def en(a,v,raw=True):
        for d in str(v): a.p.click(f'#input-numpad-panel [data-num="{d}"]')
        a.p.click('#numpad-ok-btn')
    vis=lambda a:a.vis('#sub26-scene'); P=lambda a:a.p.evaluate('__p.map(x=>Math.round(x*10)/10)')
    a=go(); en(a,60); check('60 ohne U-Boot',not vis(a)); en(a,26); check('26 zeigt U-Boot',vis(a)); a.p.wait_for_timeout(2000); a.p.screenshot(path='bilder/s1.png'); check('Ton 5 s',P(a)==[5.0],P(a)); check('bezahlt',a.game()['activeIdx']==0 and a.game()['players'][1]['score']==475); a.p.wait_for_timeout(2300); check('nach 4,3 s noch da',vis(a)); a.p.wait_for_timeout(1100); check('nach 5,4 s weg',not vis(a)); 
    en(a,26); a.p.wait_for_timeout(500); s=a.p.evaluate('__s'); g=a.state()['activeNumpadBuffer']; r=a.p.locator('[data-num="5"]').first.bounding_box(); a.p.mouse.click(r['x']+20,r['y']+20); check('Tipp beendet sofort',not vis(a)); check('Ton stoppt',a.p.evaluate('__s')==s+1); check('Taste darunter nicht gedrückt',a.state()['activeNumpadBuffer']==''); a.p.mouse.click(r['x']+20,r['y']+20); check('nächster Tipp zählt',a.state()['activeNumpadBuffer']=='5'); check('fehlerfrei',not a.errors,a.errors); a.close()
    a=go(inputStyle='darts'); 
    for v in(20,5,1): a.p.click(f'[data-dart-val="{v}"]')
    a.p.click('#darts-ok-btn'); check('Einzelpfeile',vis(a)); a.close()
    # Einstellung
    a=App(b,url,state=base_state(mode='501',x01Start='501')); a.p.add_init_script(SPY); a.p.reload(); a.click('#settings-btn'); check('Schalter an',a.p.is_checked('#cfg-sub26')); a.p.wait_for_timeout(300); a.p.screenshot(path='bilder/s2.png'); a.click('label:has(#cfg-sub26)'); check('gespeichert',a.state()['cfg']['sub26'] is False and a.state()['cfg'].get('sound') is not False); a.click('#settings-close-btn'); a.p.reload(); a.mode('x01'); a.p.wait_for_timeout(500); a.click('#start-match-btn'); en(a,26); a.p.wait_for_timeout(200); check('aus: nichts',not vis(a) and P(a)==[]); en(a,180); a.p.wait_for_timeout(250); check('andere Sounds bleiben',len(P(a))==1); a.close()
    a=go(sound=False); en(a,26); a.p.wait_for_timeout(250); check('Ton aus: stumm, aber sichtbar',vis(a) and P(a)==[]); a.close()
    a=go(handicap=True,starts={'Nico':26}); en(a,26); check('Checkout mit 26: kein U-Boot',not vis(a)); a.close()
    a=go(theme='light',w=844,h=390); en(a,26); a.p.wait_for_timeout(2000); a.p.screenshot(path='bilder/s3.png'); a.close()
    a=go(w=1180,h=820); en(a,26); a.p.wait_for_timeout(3000); a.p.screenshot(path='bilder/s4.png'); a.close()
    c=App(b,url,state=base_state(mode='501',x01Start='501'),reduced_motion='reduce') if False else None
    b.close()
print(sum(r for _,r in results),len(results))
