from helfer import *
url=serve(8991)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def start(mode,**c):
        a=App(b,url,state=base_state(mode=mode,**c),w=390,h=844); a.mode(mode); a.click('#start-match-btn'); a.sp=lambda s,n=1:[a.click('#input-special-panel '+s) for _ in range(n)]; return a
    def fin(a): 
        a.p.wait_for_timeout(200); assert a.vis('#winner-modal'); a.click('#winner-ok-btn'); return a.state()['stats']
    def want(t,got,w): d={k:(got.get(k),v) for k,v in w.items() if got.get(k)!=v}; check(t,not d,d)
    def end(a,t): check(t+' fehlerfrei',not a.errors,a.errors); a.close()
    # Bullseye-Jagd: 30 Punkte in 3 Darts, davor 1 Pfeil + Next
    a=start('bulljagd'); a.sp('[data-bull-hit="outer"]'); a.special_ok(); a.sp('[data-bull-hit="bull"]',3); s=fin(a)
    want('Bullseye-Jagd Verlierer',s['Nico']['modes']['bulljagd'],dict(turns=1,darts=3,pts=5,kouter=1,kmiss=2,m=1,l=1,maxTurn=5,maxScore=5)); check('kein Sieg gezählt','w' not in s['Nico']['modes']['bulljagd'])
    want('Bullseye-Jagd Sieger',s['Alex']['modes']['bulljagd'],dict(turns=1,darts=3,pts=30,kbull=3,m=1,w=1,l=1,lw=1,maxTurn=30,minDarts=3)); check('Direkter Vergleich',s['Alex']['vs']=={'bulljagd|nico':[1,1]} and s['Nico']['vs']=={'bulljagd|alex':[0,1]},s['Alex'].get('vs')); check('Verlauf',s['Alex']['hist'][0]['a']==30 and s['Alex']['hist'][0]['m']=='bulljagd'); end(a,'Bullseye-Jagd')
    # Rückgängig nimmt Zähler mit
    a=start('atc'); a.sp('[data-atc="triple"]'); a.sp('[data-atc="miss"]'); a.click('#undo-btn'); x=a.game()['players'][0]['st']['x']; want('Zurück nimmt Zähler zurück',x,dict(darts=1,h1=1,d1=1,ht=1,turns=1)); a.special_ok(); x=a.game()['players'][0]['st']['x']; want('ATC Rest = Fehlwürfe',x,dict(darts=3,d1=1,d4=2,h1=1)); a.close()
    s0=base_state(mode='atc'); s0['players']=['Nico']; a=App(b,url,state=s0,w=390,h=844); a.mode('atc'); a.click('#start-match-btn')
    for i in range(7):
        a.click('#input-special-panel [data-atc="triple"]')
        if i%3==2: a.special_ok()
    a.click('#input-special-panel [data-atc="hit"]'); s=fin(a); m=s['Nico']['modes']['atc']; want('ATC allein',m,dict(solo=1,darts=8,minDarts=8,ht=7,hs=1,h25=1)); check('allein: kein Match','m' not in m and s['Nico']['matches']==0 and s['Nico']['hist'][0].get('s')==1); end(a,'ATC')
    # Cricket
    a=start('cricket')
    for f in (20,19,18): a.sp(f'[data-cricket-field="{f}"][data-cricket-marks="3"]')
    a.special_ok(); a.p.wait_for_timeout(720); a.special_ok()
    for f in (17,16,15): a.sp(f'[data-cricket-field="{f}"][data-cricket-marks="3"]')
    a.special_ok(); a.p.wait_for_timeout(720); a.special_ok(); a.sp('[data-cricket-field="25"][data-cricket-marks="2"]',2); s=fin(a); m=s['Nico']['modes']['cricket']
    want('Cricket',m,dict(turns=3,darts=8,pts=22,ht=6,hd=2,f20=3,f25=4,maxTurn=9,minDarts=8,w=1)); check('Cricket MPR im Verlauf',s['Nico']['hist'][0]['a']==7.33,s['Nico']['hist']); want('Cricket Fehlwürfe',s['Alex']['modes']['cricket'],dict(turns=2,darts=6)); end(a,'Cricket')
    # Killer
    s0=base_state(mode='killer',killerNumbers={'Nico':1,'Alex':2}); a=App(b,url,state=s0,w=390,h=844); a.mode('killer'); a.click('#start-match-btn'); q=lambda t:a.click('#input-special-panel '+t)
    q('[data-killer="activate"]'); q('[data-killer="self"]'); q('[data-killer-hit="1"]'); a.special_ok(); a.p.wait_for_timeout(720); a.special_ok(); q('[data-killer-hit="1"]'); q('[data-killer-hit="1"]'); s=fin(a)
    want('Killer',s['Nico']['modes']['killer'],dict(turns=2,darts=5,act=1,self=1,hit=3,kill=1,w=1)); want('Killer daneben',s['Alex']['modes']['killer'],dict(miss=3,darts=3)); end(a,'Killer')
    # Herausforderer
    a=start('challenger',challengerLimit=3)
    def ch(v): 
        for d in str(v): a.click(f'#input-special-panel [data-num="{d}"]')
        a.click('#input-special-panel [data-challenge-ok]')
    for v in (60,60,100,40,60,1,60,40): 
        if a.vis('#winner-modal'): break
        ch(v)
    s=fin(a); want('Herausforderer',s['Alex']['modes']['challenger'],dict(pen=3,exact=1,goals=4,maxTurn=60)); end(a,'Herausforderer')
    # Elimination: Überwerfen zählt keine Punkte
    a=start('elim'); T=lambda v:a.click(f'[data-dart-mult="3"][data-dart-val="{v}"]')
    for _ in range(3): T(20)
    a.click('#darts-ok-btn'); T(20); a.click('#darts-ok-btn'); [T(20) for _ in range(2)]; a.click('#darts-keys [data-dart-val="1"]')
    g=a.game(); want('Elimination Zähler',g['players'][0]['st']['x'],dict(turns=2,darts=6,pts=301,maxTurn=180,minDarts=6)); want('Elimination Rest',g['players'][1]['st']['x'],dict(turns=1,darts=3,pts=60)); a.close()
    a=start('elim'); T=lambda v:a.click(f'[data-dart-mult="3"][data-dart-val="{v}"]'); N=lambda:a.click('#darts-ok-btn')
    [T(20) for _ in range(3)]; N(); T(20); N(); T(20); N(); T(20); T(20); T(20); N(); N() if a.p.wait_for_timeout(720) else a.click('#darts-ok-btn'); T(20); T(20); g=a.game(); want('Elimination überworfen',g['players'][1]['st']['x'],dict(bust=1,pts=300-60,darts=8,turns=3)); want('Elimination auf 0 gesetzt',g['players'][1]['st']['x'],dict(kick=1)); a.close()
    # Half-It, Shanghai, Catch 40, Chaos
    a=start('halfit'); a.sp('[data-halfit-hits="4"]'); a.special_ok(); a.p.wait_for_timeout(720); a.special_ok(); g=a.game(); want('Half-It getroffen',g['players'][0]['st']['x'],dict(r15=1,g15=1,darts=3,pts=60)); want('Half-It halbiert',g['players'][1]['st']['x'],dict(r15=1,half=1,darts=3)); check('Stand 100 : 20',[p['score'] for p in g['players']]==[100,20]); a.close()
    a=start('shanghai'); [a.sp(f'[data-shanghai="{i}"]') for i in (1,2,3)]; s=fin(a); want('Shanghai',s['Nico']['modes']['shanghai'],dict(shang=1,h1=3,d1=3,maxScore=6,w=1)); end(a,'Shanghai')
    a=start('catch40'); a.sp('[data-catch-darts="2"]'); a.special_ok(); a.sp('[data-catch-darts="0"]'); a.special_ok(); g=a.game(); want('Catch 40',g['players'][0]['st']['x'],dict(c2=1,darts=2,pts=3)); want('Catch 40 daneben',g['players'][1]['st']['x'],dict(c0=1,darts=6)); a.close()
    a=start('chaos',chaosRounds=10)
    for i in range(20): a.click('#input-special-panel [data-chaos="%d"]'%(1-i%2))
    s=fin(a); m=s['Nico']['modes']['chaos']; want('Chaos',m,dict(turns=10,pts=10,maxScore=10,w=1)); check('Chaos je Aufgabe',sum(v for k,v in m.items() if k[0]=='g' )==10); check('Chaos Verlauf %',s['Nico']['hist'][0]['a']==100); end(a,'Chaos')
    # X01: Zahlen, First 9 und Bestwert je Leg, Bust
    a=App(b,url,state=base_state(mode='301',x01Start='301',legsPerSet=2),w=390,h=844); a.mode('x01'); a.click('#start-match-btn')
    for v in (180,100,81,150): a.enter(v)      # Nico Rest 40; Alex 100, dann Bust
    a.click('#checkout-bar [data-co="1"]')
    for v in (60,): a.enter(v)                 # Alex beginnt Leg 2
    a.enter(180); a.enter(60); a.enter(81); a.enter(0); a.click('#checkout-bar [data-co="1"]'); s=fin(a)
    want('X01 Modus',s['Nico']['modes']['x01'],dict(turns=6,m=1,w=1,l=2,lw=2)); check('X01 Leg mit First 9 und Bestwert',[(h['f'],h['b'],h['d']) for h in s['Nico']['hist']]==[(129.0,180,7)]*2,s['Nico']['hist']); 
    a.close()
    # Leg abbrechen verwirft die Zähler
    a=start('bulljagd'); a.sp('[data-bull-hit="bull"]'); a.click('#new-leg-btn'); g=a.game(); check('Leg abbrechen verwirft Zähler',not (g['players'][0].get('st') or {}).get('x')); a.close()
    # Gäste
    a=App(b,url,state=base_state(mode='301',x01Start='301',handicap=True,starts={'Nico':40}),w=390,h=844); p=a.p; a.mode('x01'); G='#add-guest-btn'
    a.click(G); a.click(G); a.click(G); p.fill('#new-player-name','Tom'); a.click(G); p.fill('#new-player-name','Tom'); a.click(G); p.fill('#new-player-name','gast'); a.click('#add-player-btn'); P=a.state()['players']
    check('beliebig viele Gäste',P==['Nico','Alex','Gast','Gast 2','Gast 3','Tom (Gast)','Tom 2 (Gast)'],P); check('nicht gespeichert',a.state()['roster']==['Nico','Alex','Max','Lisa'])
    p.wait_for_timeout(200); p.screenshot(path='bilder/g1.png')
    a.click('[data-roster-toggle="Gast 2"]'); a.click(G); check('freie Nummer wird wieder vergeben',a.state()['players'][-1]=='Gast 2'); [a.click(G) for _ in range(8)]; check('15 Mitspieler',len(a.state()['players'])==15); check('kein Überlauf',p.evaluate('document.documentElement.scrollWidth')<=390)
    a.click('#start-match-btn'); a.click('#checkout-bar [data-co="1"]'); a.p.wait_for_timeout(200); a.click('#winner-ok-btn'); s=a.state()['stats']; check('Gäste nicht in Statistik',sorted(s)==['Alex','Nico'] and 'vs' not in s['Nico'],list(s)); end(a,'Gäste')
    # Spielerliste: Neustart, vorhandenes Handy, laufendes Match
    a=App(b,url,w=390,h=844); R=['Nico','Kai','Marki','Robin','Pasi','Dave']; a.mode('x01'); names=lambda:[t.replace('✓','').strip() for t in a.p.locator('#saved-roster [data-roster-toggle]').all_inner_texts()]; check('neues Handy',names()==R,names()); a.close()
    s0=base_state(); s0.pop('rosterV'); s0['roster']=['Nico','Alex','Max','Lisa','Eva','kai']; s0['stats']={'Alex':{'matches':3},'Eva':{'matches':2},'Nico':{'matches':1}}; a=App(b,url,state=s0,w=390,h=844); a.mode('x01'); s=a.state(); check('Liste umgestellt',s['roster']==['Nico','Eva','kai','Marki','Robin','Pasi','Dave'],s['roster']); check('Statistik nur von Alex weg',sorted(s['stats'])==['Eva','Nico']); check('zwei Mitspieler',len(s['players'])==2 and 'Alex' not in s['players'],s['players'])
    a.p.fill('#new-player-name','Alex'); a.click('#add-player-btn'); a.p.reload(); check('neuer Alex bleibt','Alex' in a.state()['roster']); end(a,'Liste')
    s0=base_state(); a=App(b,url,state=s0,w=390,h=844); a.mode('x01'); a.click('#start-match-btn'); a.enter(60); s0=a.state(); s0.pop('rosterV'); a.p.evaluate('([k,v])=>localStorage.setItem(k,v)',[KEY,json.dumps(s0)]); a.p.reload(); check('laufendes Match bleibt','Alex' in a.state()['roster'] and a.game() is not None); end(a,'Laufendes Match'); b.close()
print(sum(r for _,r in results),len(results))
