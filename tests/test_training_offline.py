from helfer import *
import shutil,os,http.server,threading,functools,helfer as H
url=serve(8901)
SP='''window.__s=[];Object.defineProperty(window,'speechSynthesis',{value:{speak(u){__s.push([u.text,u.volume,u.lang,u.voice&&u.voice.name])},cancel(){},getVoices(){return[{lang:'de-DE',name:'Anna',voiceURI:'a'},{lang:'en-US',name:'Samantha',voiceURI:'s'},{lang:'en-GB',name:'Google UK English Female',voiceURI:'f'},{lang:'en-GB',name:'Daniel',voiceURI:'d'}]}}});window.SpeechSynthesisUtterance=function(t){this.text=t;this.volume=1};'''
class V(App):
    def __init__(s,b,**k):
        st=k.pop('state'); super().__init__(b,url,state=st,**k); s.p.add_init_script(SP); s.p.reload()
    def said(s,w=150):
        s.p.wait_for_timeout(w); return [x[0] for x in s.p.evaluate('(()=>{const r=__s;__s=[];return r})()') if x[1]]
with sync_playwright() as pw:
    b=pw.chromium.launch()
    s=base_state(mode='301',x01Start='301',caller=True,callerVoice='d'); a=V(b,state=s); a.mode('x01'); a.click('#start-match-btn'); a.enter(180); a.enter(60); a.enter(180); a.p.wait_for_timeout(1800)
    check('keine Sprachausgabe mehr',a.p.evaluate('__s.length')==0); a.click('#undo-btn'); a.click('#match-exit-btn'); a.click('#confirm-leave-btn'); a.click('#settings-btn'); check('Caller nicht mehr in den Einstellungen','Caller' not in a.text('#settings-dialog') and 'Offline' in a.text('#settings-dialog')); a.p.screenshot(path='bilder/e.png'); check('keine Fehler ohne Caller',not a.errors,a.errors); a.close()
    # ---- Training
    for w,hh in((390,844),(320,568),(874,402),(1180,820)):
        a=V(b,state=base_state(),w=w,h=hh); a.click('#training-tile'); a.p.wait_for_timeout(150); a.p.screenshot(path=f'bilder/t_{w}_a.png',full_page=True)
        check(f'{w}: Training öffnet, passt',a.vis('#view-training') and a.p.evaluate('document.documentElement.scrollWidth')<=w)
        a.click('[data-train-start]'); a.said(); hits=[1,0,3]; sc=27+2-4+18
        for x in hits: a.click(f'[data-train-hit="{x}"]')
        check(f'{w}: Punkte {sc}',a.text('.train-head strong')==str(sc),a.text('.train-head strong')); a.p.screenshot(path=f'bilder/t_{w}_b.png',full_page=True)
        k=a.p.locator('[data-train-hit="3"]').bounding_box(); nav=a.p.locator('#main-nav').bounding_box(); lim=nav['y'] if w<=640 else hh
        check(f'{w}: Tasten ohne Scrollen sichtbar',k['y']+k['height']<=lim,(k,lim)); check(f'{w}: keine Fehler',not a.errors,a.errors); a.close()
    a=V(b,state=base_state()); a.click('#training-tile'); a.click('[data-train-player="Alex"]'); a.click('[data-train-start]'); 
    a.click('[data-train-hit="2"]'); 
    a.p.reload(); a.click('#training-tile'); check('Training überlebt Neuladen',a.text('.train-head strong')=='31')
    a.click('[data-train-undo]'); check('Zurück',a.text('.train-head strong')=='27'); 
    for i in range(20): a.click('[data-train-hit="1"]')
    want=27+sum(2*i for i in range(1,21)); check('Bull zuletzt',a.text('.target strong')=='Bull' and a.text('.train-head strong')==str(want))
    a.click('[data-train-hit="1"]'); want+=50; s=a.state()['stats']['Alex']; check('Ende mit Punkten',a.text('#training-body .stat-hero')==str(want)==str(s['bobBest']) and s['bobGames']==1 and s['dbl']['20']==[1,3] and s['dbl']['25']==[1,3],s)
    a.p.screenshot(path='bilder/t_ende.png',full_page=True)
    a.click('[data-train-undo]'); s=a.state()['stats']['Alex']; check('Rücknahme am Ende',s['bobBest']==0 and s['bobGames']==0 and s['dbl']['20']==[0,0]); a.click('[data-train-hit="0"]'); check('erneut beendet',a.state()['stats']['Alex']['bobBest']==want-100)
    a.click('[data-train-again]')
    for i in range(3): a.click('[data-train-hit="0"]')
    check('nach 3 Fehlrunden 15',a.text('.train-head strong')=='15'); a.click('[data-train-hit="0"]'); a.click('[data-train-hit="0"]'); check('Game over bei D5',a.text('#training-body .stat-hero')=='Game over' and 'D5' in a.text('#training-body')); s=a.state()['stats']['Alex']; check('Bestwert bleibt',s['bobBest']==want-100 and s['bobGames']==2)
    a.click('[data-train-close]'); check('Übersicht zeigt Quote',"D1" in a.text('.double-grid') and '17 %' in a.text('.double-grid'),a.text('.double-grid')[:60])
    a.click('[data-train-start]'); a.click('[data-train-hit="3"]'); a.click('[data-train-stop]'); a.click('#confirm-action-btn'); s=a.state()['stats']['Alex']; check('Abbruch zählt Treffer, nicht Bestwert',s['dbl']['1']==[4,9] and s['bobGames']==2,s['dbl']['1'])
    a.p.screenshot(path='bilder/t_uebersicht.png',full_page=True)
    a.click('#nav-profile-btn'); a.click('[data-profile="Alex"]'); a.p.click('.mode-row [data-profile-mode="drill"]'); check('Profil zeigt Doppel',a.p.locator('#profile-body .double-grid').count()==1)
    a.click('#nav-setup-btn'); a.click('details summary'); check('Statistik-Tabelle ohne NaN','NaN' not in a.text('#stats-table') and 'undefined' not in a.text('#stats-table'),a.text('#stats-table'))
    a.click('#training-tile'); a.click('[data-train-player="Alex"]'); before=a.state()['stats']['Alex']; a.click('[data-train-reset]'); check('Rückfrage nennt Spieler','Alex' in a.text('#confirm-action-description')); a.p.screenshot(path='bilder/r1.png'); a.click('#cancel-confirm-action-btn'); check('Abbrechen ändert nichts',a.state()['stats']['Alex']==before)
    a.p.evaluate("(k)=>{const s=JSON.parse(localStorage.getItem(k));s.stats.Alex.pts=500;s.stats.Alex.darts=30;s.stats.Nico={matches:1,wins:1,freq:{},dbl:{1:[1,3]},bobBest:50,bobGames:1};localStorage.setItem(k,JSON.stringify(s))}",KEY); a.p.reload(); a.click('#training-tile'); a.click('[data-train-player="Alex"]')
    a.p.locator('[data-train-reset]').scroll_into_view_if_needed(); a.p.screenshot(path='bilder/r2.png'); a.click('[data-train-reset]'); a.click('#confirm-action-btn'); s=a.state()['stats']
    check('Zurückgesetzt, Rest bleibt','dbl' not in s['Alex'] and 'bobBest' not in s['Alex'] and s['Alex']['pts']==500 and s['Nico']['bobBest']==50,s); check('Ansicht leer, Knopf weg',a.p.locator('[data-train-reset]').count()==0 and 'Noch kein Training' in a.text('#training-body'))
    a.click('[data-train-start]'); a.click('[data-train-hit="1"]'); a.click('[data-train-stop]'); a.click('#confirm-action-btn'); check('danach wieder nutzbar',a.state()['stats']['Alex']['dbl']['1']==[1,3])
    check('keine Fehler',not a.errors,a.errors); a.close()
    s=base_state(); s['training']={'player':'<b>','hits':[9]}; a=App(b,url,state=s); a.click('#training-tile'); check('kaputte Trainingsdaten verworfen',a.vis('[data-train-start]') and not a.errors); a.close()
    # ---- Offline
    shutil.rmtree('off',ignore_errors=True); shutil.copytree(H.ROOT,'off/darts-app',ignore=shutil.ignore_patterns('src','tests'))
    def srv(): 
        v=http.server.ThreadingHTTPServer(('127.0.0.1',8902),functools.partial(H.Quiet,directory='off')); threading.Thread(target=v.serve_forever,daemon=True).start(); return v
    v=srv(); U='http://127.0.0.1:8902/darts-app/'
    c=b.new_context(); p=c.new_page(); err=[]; p.on('pageerror',lambda e:err.append(str(e))); p.goto(U); p.wait_for_function("document.getElementById('offline-status').textContent.startsWith('Bereit')",timeout=15000)
    check('Offline: Status bereit',True); keys=p.evaluate("caches.open('darts-offline').then(c=>c.keys()).then(k=>k.map(r=>r.url))"); check('Offline: App, 6 Sounds, Bilder gespeichert',len([k for k in keys if 'mp3' in k])==6 and U in keys and len(keys)==10,keys)
    v.shutdown(); v.server_close()
    p.goto(U); check('Offline: App startet ohne Server',p.is_visible('#mode-tiles')); p.goto(U+'index.html'); check('Offline: auch über index.html',p.is_visible('#mode-tiles'))
    p.click('[data-mode="x01"]'); p.click('#start-match-btn'); p.click('#input-numpad-panel [data-num="6"]'); p.click('#numpad-ok-btn'); n=p.evaluate(f"Promise.all(['bust','leg'].map(x=>fetch('./sound-'+x+'.mp3?v={VERSION}').then(r=>r.ok)))"); check('Offline: spielen mit Sounds',n==[True,True]); check('Offline: keine Fehler',not err,err)
    q=c.new_page(); q.goto(U); check('Offline: neues Fenster',q.locator('h1').inner_text()=='Darts by Nico'); q.close()
    f='off/darts-app/index.html'; t=open(f).read().replace(f"APP_VERSION = '{VERSION}'",f"APP_VERSION = '{NEXT}'"); open(f,'w').write(t); v=srv(); p.close(); p=c.new_page(); p.goto(U); p.wait_for_timeout(1500); check('Wieder online: neue Version kommt sofort',p.locator('[data-app-version]').first.inner_text()=='v'+NEXT+'')
    p.wait_for_timeout(1500); keys=p.evaluate("caches.open('darts-offline').then(c=>c.keys()).then(k=>k.map(r=>r.url).filter(u=>u.includes('mp3')))"); check('alte Sounds entfernt',len(keys)==6 and all(NEXT in k for k in keys),keys)
    c.close(); os.remove('off/darts-app/offline.js'); c=b.new_context(); p=c.new_page(); err=[]; p.on('pageerror',lambda e:err.append(str(e))); p.goto(U); p.wait_for_timeout(800); check('ohne offline.js: App läuft, Hinweis',not err and 'Noch nicht' in p.locator('#offline-status').text_content()); c.close()
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
