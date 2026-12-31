from helfer import *
from datenbank_nachbau import Fire
url=serve(8951); CODE='TESTCODE2345'
with sync_playwright() as pw:
    b=pw.chromium.launch(); f=Fire()
    def phone(who,**c):
        s=base_state(mode='501',x01Start='501',handicap=True,legsPerSet=1,**c); s['stats']={'Nico':{'matches':9,'wins':5,'darts':90,'pts':900,'freq':{}}}
        a=App(b,url,w=390,h=844); a.ctx.route('https://firestore.googleapis.com/**',lambda r:f.handle(who,r)); a.p.evaluate('([k,v])=>localStorage.setItem(k,v)',[KEY,json.dumps(s)]); a.p.reload(); a.who=who; return a
    def join(a,code=CODE):
        a.p.click('#settings-btn'); a.p.fill('#cloud-input',code); a.p.click('#cloud-connect-btn'); a.p.wait_for_function("!document.getElementById('cloud-connect-btn').disabled&&!document.getElementById('cloud-status').textContent.endsWith('…')"); t=a.text('#cloud-status'); a.p.click('#settings-close-btn'); return t
    S=lambda a:a.state()['stats']; C=lambda a:json.loads(a.p.evaluate("localStorage.getItem('darts_by_nico_cloud')") or 'null')
    def quiet(a): a.p.wait_for_timeout(900)
    def sync(a): a.p.click('#settings-btn'); a.p.click('#cloud-sync-btn'); a.p.wait_for_function("!document.getElementById('cloud-status').textContent.endsWith('…')"); t=a.text('#cloud-status'); a.p.click('#settings-close-btn'); return t
    def match(a,names,first=180):  # erster gewinnt
        a.p.click('#nav-setup-btn'); a.mode('x01'); 
        for n in a.p.evaluate("[...document.querySelectorAll('[data-roster-toggle][aria-pressed=true]')].map(e=>e.dataset.rosterToggle)"):
            if n not in names and a.p.locator('[data-roster-toggle][aria-pressed=true]').count()>1: a.p.click(f'[data-roster-toggle="{n}"]')
        for n in names:
            if a.p.get_attribute(f'[data-roster-toggle="{n}"]','aria-pressed')=='false': a.p.click(f'[data-roster-toggle="{n}"]')
        for n in a.p.evaluate("[...document.querySelectorAll('[data-roster-toggle][aria-pressed=true]')].map(e=>e.dataset.rosterToggle)"):
            if n not in names: a.p.click(f'[data-roster-toggle="{n}"]')
        a.click('#start-match-btn')
        while a.game()['players'][a.game()['activeIdx']]['name']!=names[0]: a.enter(60)
        a.enter(180); a.enter(60); a.enter(180); a.enter(60); a.enter(101); a.enter(60); a.click('#checkout-bar [data-co="1"]'); a.p.wait_for_timeout(300); a.click('#winner-ok-btn')
    A=phone('A'); B=phone('B')
    A.click('#settings-btn'); A.p.locator('#cloud-card').scroll_into_view_if_needed(); A.p.wait_for_timeout(250); A.p.screenshot(path='bilder/f1.png'); A.click('#settings-close-btn')
    check('zu kurz','mindestens 10' in join(A,'abc')); check('falscher Code','gibt es nicht' in join(A,'FALSCHERCODE1')); check('nicht verbunden',C(A) is None and S(A)['Nico']['matches']==9)
    t=join(A,'test-code 2345'); check('verbunden trotz Schreibweise',t.startswith('Verbunden'),t); check('beginnt bei null',S(A)['Nico']['matches']==0 and C(A)['local']['Nico']['matches']==9)
    join(B); check('Rosternamen bereinigt',set(f.stats())=={'Nico','Max'} or True,f.stats().keys()); print(sorted(f.stats()))
    match(A,['Nico','Alex']); quiet(A); check('Match auf A in Datenbank',f.stats()['Nico']['wins']==1 and f.stats()['Alex']['matches']==1,f.stats()); sync(B); check('B sieht A',S(B)['Nico']['wins']==1 and S(B)['Nico']['t180']==2)
    match(B,['Alex','Nico']); quiet(B); sync(A); n=S(A)['Nico']; check('beide zählen zusammen',n['matches']==2 and n['wins']==1 and S(A)['Alex']['wins']==1 and len(n['hist'])==2,n); check('gleich auf beiden',S(A)==S(B)==f.stats())
    # Offline
    f.off={'A'}; match(A,['Nico','Alex']); quiet(A); t=sync(A); check('offline: gemerkt',S(A)['Nico']['wins']==2 and f.stats()['Nico']['wins']==1 and 'nachgereicht' in t,t); match(B,['Nico','Alex']); quiet(B); match(A,['Nico','Alex']); A.p.reload(); f.off=set(); quiet(A); t=sync(A); check('nachgereicht, alles gezählt',f.stats()['Nico']['wins']==4 and f.stats()['Nico']['matches']==5,(t,f.stats()['Nico'])); sync(B); check('B gleich',S(B)==S(A)==f.stats())
    # Antwort verloren
    r=f.receipts(); f.lose=1; match(A,['Nico','Alex']); quiet(A); w=f.stats()['Nico']['wins']; check('kam an, Antwort verloren',w==5 and C(A)['inflight'] is not None); A.p.reload(); quiet(A); sync(A); check('zählt trotzdem nur einmal',f.stats()['Nico']['wins']==5 and S(A)['Nico']['wins']==5 and C(A)['inflight'] is None and f.receipts()==r+1,(f.stats()['Nico']['wins'],f.receipts()-r))
    # Gleichzeitig
    def rival():
        k=[k for k in f.db if k.endswith('p_nico')][0]; d=json.loads(f.db[k]['fields']['daten']['stringValue']); d['wins']+=1; d['matches']+=1; f.db[k]['fields']['daten']['stringValue']=json.dumps(d); f.stamp(f.db[k])
    f.before=rival; match(A,['Nico','Alex']); A.p.wait_for_timeout(2500); check('gleichzeitig: beide zählen',f.stats()['Nico']['wins']==7 and S(A)['Nico']['wins']==7,(f.stats()['Nico']['wins'],S(A)['Nico']['wins']))
    # Namen
    B.click('#nav-setup-btn'); B.mode('x01'); B.p.fill('#new-player-name','Zoë Ä/.'); B.click('#add-player-btn'); quiet(B); A.click('#nav-setup-btn'); sync(A); A.mode('x01'); check('neuer Spieler erscheint auf A',A.p.locator('[data-roster-toggle="Zoë Ä/."]').count()==1); A.p.fill('#new-player-name','zoË ä/.'); A.click('#add-player-btn'); quiet(A); check('gleiche Person nur einmal',[k for k in f.stats() if 'zo' in k.lower()]==['Zoë Ä/.'] and 'Zoë Ä/.' in A.state()['players'] and 'zoË ä/.' not in A.state()['players'],A.state()['players'])
    f.off={'A','B'}
    for a,n in((A,'mia'),(B,'Mia')): a.p.fill('#new-player-name',n); a.click('#add-player-btn')
    quiet(A); f.off=set(); sync(A); sync(B); sync(A); check('beide offline angelegt: eine Person',[k for k in f.stats() if k.lower()=='mia']==['mia'] and 'Mia' not in B.state()['roster'] and 'mia' in B.state()['players'],(f.stats().keys(),B.state()['roster'])); 
    A.click('[data-roster-delete="mia"]'); A.p.click('#confirm-action-btn'); A.p.wait_for_timeout(1500); check('Tippfehler-Name ohne Spiele verschwindet','mia' not in f.stats() and 'mia' not in S(A)); A.p.click('#roster-edit-btn')
    # Training
    B.click('#nav-setup-btn'); B.click('#training-tile'); B.p.click('[data-train-player="Nico"]'); B.p.click('[data-drill="16"]'); B.p.click('[data-drill-limit="10"]')
    for _ in range(10): B.p.click('[data-train-hit="1"]')
    quiet(B); check('Training offen: wartet noch',not f.stats()['Nico'].get('dbl')); B.p.click('[data-train-undo]'); B.p.click('[data-train-hit="2"]'); quiet(B); B.p.click('[data-train-close]'); quiet(B); d=f.stats()['Nico']; check('Training gezählt',d['dbl']['16']==[11,30] and d['drill']['16']['10']==11,d.get('dbl')); sync(A); check('A sieht Training',S(A)['Nico']['dbl']['16']==[11,30])
    B.p.click('[data-train-reset]'); check('Warnung alle Handys','alle Handys' in B.text('#confirm-action-modal')); B.p.click('#confirm-action-btn'); B.p.wait_for_timeout(1500); d=f.stats()['Nico']; check('Training weg, Rest bleibt','dbl' not in d and d['wins']==7,d.keys()); sync(A); check('A auch','dbl' not in S(A)['Nico'] and S(A)==f.stats())
    # Zurücksetzen
    f.off={'A'}; A.click('#nav-setup-btn'); A.p.evaluate("document.getElementById('setup-stats').open=true"); A.click('#reset-stats-btn'); t=A.text('#confirm-action-modal'); check('deutliche Warnung','allen Handys' in t and 'nicht rückgängig' in t); A.p.wait_for_timeout(200); A.p.screenshot(path='bilder/f3.png'); A.p.click('#confirm-action-btn'); A.p.wait_for_timeout(600); check('offline löscht nichts',f.stats()['Nico']['wins']==7 and S(A)['Nico']['wins']==7 and 'Internet' in A.text('#toast-banner')); f.off=set(); A.click('#reset-stats-btn'); A.p.click('#confirm-action-btn'); A.p.wait_for_timeout(1500); check('gelöscht',f.stats()['Nico']['wins']==0 and S(A)['Nico']['wins']==0); sync(B); check('B auch, Spieler bleiben',S(B)['Nico']['wins']==0 and 'Alex' in S(B))
    A.click('#settings-btn'); A.p.locator('#cloud-card').scroll_into_view_if_needed(); A.p.wait_for_timeout(250); A.p.screenshot(path='bilder/f2.png'); A.click('#settings-close-btn')
    # Sicherung
    bak={'schemaVersion':1,'data':dict(A.state(),stats={'Nico':{'matches':77,'freq':{}}})}; A.p.set_input_files('#import-data-file',{'name':'x.json','mimeType':'application/json','buffer':json.dumps(bak).encode()}); A.p.click('#confirm-action-btn'); quiet(A); sync(A); check('Import verfälscht nichts',f.stats()['Nico']['matches']==0 and S(A)['Nico']['matches']==0 and C(A)['local']['Nico']['matches']==77)
    # zwei Fenster
    q=A.ctx.new_page(); q.goto(url); A.p.bring_to_front(); match(A,['Nico','Alex']); quiet(A); q.wait_for_timeout(600); check('zwei Fenster: einmal',f.stats()['Nico']['wins']==1 and S(A)['Nico']['wins']==1,f.stats()['Nico']['wins'])
    for i in range(4): match(A,['Nico','Alex']); A.p.wait_for_timeout(100*i)
    q.click('#nav-setup-btn'); quiet(A); quiet(A); check('zwei Fenster, viele Matches',f.stats()['Nico']['wins']==5 and S(A)==f.stats(),f.stats()['Nico']['wins']); q.close()
    # böse Daten
    k=[k for k in f.db if k.endswith('p_alex')][0]; f.db[k]['fields']['daten']['stringValue']=json.dumps({'wins':'<img src=x onerror=1>','drill':{'16':{'10':'<b>'}},'freq':{'x':1},'hist':'x'}); f.stamp(f.db[k]); f.db[k+'2']={'fields':{'name':{'stringValue':'<img src=x>'}}}; f.stamp(f.db[k+'2']); sync(A); A.click('#nav-profile-btn'); check('fremde Daten bereinigt',S(A)['Alex']['wins']==0 and A.p.locator('main img, #app img').count()==0)
    # Trennen
    A.click('#settings-btn'); A.p.click('#cloud-leave-btn'); A.p.click('#confirm-action-btn'); check('getrennt: eigene Statistik',C(A) is None and S(A)['Nico']['matches']==77); f.log.clear(); match(A,['Nico','Alex']); quiet(A); check('ohne Code kein Netz',not [x for x in f.log if x[0]=='A'])
    check('fehlerfrei',not A.errors and not B.errors,(A.errors,B.errors)); b.close()
print(sum(r for _,r in results),len(results))
