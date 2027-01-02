from helfer import *
import itertools
from PIL import Image
url=serve(8995)
P8=['Nico','Alex','Maximilian-Alexander','Lisa','Jo','Christina','Bernd','Ute']
with sync_playwright() as pw:
    b=pw.chromium.launch(); ims=[]
    def shot(a,k=True): a.p.mouse.move(0,0); a.p.wait_for_timeout(450); a.p.screenshot(path='bilder/t_party_kategorien.png'); ims.append(Image.open('bilder/t_party_kategorien.png').convert('RGB').copy())
    def go(m,ps=None,w=390,h=844,start=True,**c):
        s=base_state(**c); s['players']=ps or s['players']; a=App(b,url,state=s,w=w,h=h); a.mode(m); start and a.click('#start-match-btn'); return a
    G=lambda a:a.game()
    # Navigation
    a=App(b,url,state=base_state(),w=390,h=844); p=a.p; shot(a); check('3 Kategorien',p.locator('.category-tiles .mode-tile:visible').count()==3 and a.vis('#setup-stats'))
    p.click('[data-category="party"]'); check('Party',a.text('#category-title')=='Party-Spiele' and p.locator('[data-games] .mode-tile:visible').count()==6 and not a.vis('#setup-stats')); shot(a)
    p.click('[data-mode="chaos"]'); check('Einstellungen',a.text('#setup-title')=='Chaos Darts' and a.vis('#start-match-btn')); p.click('#setup-back-btn'); check('zurück in Kategorie',a.vis('[data-mode="killer"]') and not a.vis('#start-match-btn')); p.click('#category-back-btn'); check('zurück zur Übersicht',a.vis('[data-category="training"]') and not a.vis('#category-page'))
    p.click('[data-category="training"]'); check('Training',p.locator('[data-games] .mode-tile:visible').count()==5); shot(a); p.click('#training-tile'); check('Doppel-Training',a.vis('#view-training')); p.click('#training-back-btn'); check('von dort zurück ins Training',a.text('#category-title')=='Trainings-Spiele' and a.vis('#training-tile'))
    p.click('#nav-setup-btn'); check('Setup-Reiter zur Übersicht',a.vis('[data-category="party"]')); p.click('#mode-tiles [data-mode="x01"]'); check('X01 direkt',a.text('#setup-title')=='X01' and a.vis('#start-match-btn')); p.click('#setup-back-btn'); check('X01 zurück',a.vis('[data-category="party"]')); a.mode('halfit'); a.click('#start-match-btn'); a.click('#match-exit-btn'); a.click('#confirm-leave-btn'); check('nach Match in Kategorie',a.text('#category-title')=='Party-Spiele'); check('fehlerfrei',not a.errors,a.errors); a.close()
    # Reset
    a=go('x01',start=False,x01Out='straight',x01In='double',bot='60',handicap=True,starts={'Nico':100},inputStyle='darts',setsToWin=3,legsPerSet=5,cricketMarks=5); p=a.p; a.click('#cfg-reset-btn'); check('fragt nach',a.vis('#confirm-action-modal') and 'X01' in a.text('#confirm-action-modal')); a.click('#cancel-confirm-action-btn'); check('Abbrechen',a.state()['cfg']['bot']=='60'); a.click('#cfg-reset-btn'); a.click('#confirm-action-btn'); c=a.state()['cfg']
    check('X01 Standard',[c[k] for k in('mode','x01Start','x01Out','x01In','bot','handicap','starts','inputStyle','setsToWin','legsPerSet')]==['501','501','double','straight','0',False,{},'numpad',1,3],c); check('Cricket unberührt',c['cricketMarks']==5); check('Anzeige',a.text('#setup-summary')=='501, Double Out, 3 Gewinnlegs, Einzelmatch' and p.input_value('#cfg-legs')=='3',a.text('#setup-summary')); check('ganz unten',p.evaluate("document.querySelector('.setup-more-body').lastElementChild.id")=='cfg-reset-btn'); a.close()
    for m,cfg,key,want in(('cricket',dict(cricketMarks=5,cricketNumbers='custom',cricketCustom=[1,2]),'cricketMarks',3),('bulljagd',dict(bullTarget=50),'bullTarget',30),('chaos',dict(chaosRounds=20),'chaosRounds',10),('challenger',dict(challengerLimit=5),'challengerLimit',3),('killer',dict(killerNumbers={'Nico':17,'Alex':4}),'killerNumbers',{'Nico':1,'Alex':2})):
        a=go(m,start=False,**cfg); 
        if m=='chaos': a.p.locator('#cfg-reset-btn').scroll_into_view_if_needed(); a.p.evaluate("scrollTo(0,9999)"); shot(a)
        a.click('#cfg-reset-btn'); a.click('#confirm-action-btn'); check(f'Reset {m}',a.state()['cfg'][key]in(want,{}),a.state()['cfg'][key]); check(f'Reset {m} fehlerfrei',not a.errors); a.close()
    s=base_state(leagueEnabled=True,leagueFormat='single'); s['players']=['Nico','Alex','Max']; a=App(b,url,state=s); a.mode('chaos'); a.click('#start-match-btn')
    for _ in range(10): a.click('[data-chaos="1"]'); a.click('[data-chaos="0"]')
    a.click('#winner-ok-btn'); check('Liga läuft',sum(x['wins'] for x in a.state()['league'].values())==1); n=a.state()['league']; a.click('#nav-setup-btn'); a.mode('chaos'); a.click('#cfg-reset-btn'); a.click('#confirm-action-btn'); check('Ligaergebnisse bleiben',a.state()['league']==n and a.state()['cfg']['leagueFormat']=='single' and not a.state()['cfg']['leagueEnabled']); a.close()
    # Chaos
    a=go('chaos',legsPerSet=1); p=a.p; g=G(a); T=g['chaosTasks']; check('erst alle 16',sorted(T[:16])==list(range(16)) and all(x!=y for x,y in zip(T,T[1:]))); t1=a.text('.task-card h3'); shot(a); a.click('[data-chaos="1"]'); check('gleiche Aufgabe für alle',a.text('.task-card h3')==t1 and G(a)['activeIdx']==1); p.dblclick('[data-chaos="0"]') if False else a.click('[data-chaos="0"]'); check('neue Aufgabe',a.text('.task-card h3')!=t1 and G(a)['round']==2); t2=a.text('.task-card h3'); a.click('#undo-btn'); a.click('[data-chaos="0"]'); check('Zurück lost nicht neu',a.text('.task-card h3')==t2); p.wait_for_timeout(750); p.dblclick('[data-chaos="1"]'); check('Doppeltipp',G(a)['activeIdx']==1); p.reload(); check('Neustart',a.text('.task-card h3')==t2)
    a.click('[data-chaos="1"]')
    for r in range(8): a.click('[data-chaos="0"]'); a.click('[data-chaos="1"]' if r==0 else '[data-chaos="0"]')
    g=G(a); check('Gleichstand: Stechen',g['tiebreak']==[0,1] and not g['finished'] and [x['score'] for x in g['players']]==[2,2],[x['score'] for x in g['players']]); shot(a); a.click('[data-chaos="1"]'); a.click('[data-chaos="1"]'); check('weiter Stechen',not G(a)['finished']); a.click('[data-chaos="0"]'); a.click('[data-chaos="1"]'); check('Sieger Alex',G(a)['finished'] and G(a)['winner']=='Alex'); a.p.wait_for_timeout(400); a.click('#winner-rematch-btn'); check('Revanche neue Aufgaben',G(a)['chaosTasks']!=T); check('fehlerfrei',not a.errors,a.errors); a.close()
    for n in(15,20):
        a=go('chaos',['Nico'],start=False); a.p.select_option('#cfg-chaos-rounds',str(n)); check(f'{n} Runden',f'{n} Runden' in a.text('#setup-summary')); a.click('#start-match-btn')
        for _ in range(n-1): a.click('[data-chaos="0"]')
        check('noch offen',not G(a)['finished']); a.click('[data-chaos="0"]'); check(f'{n} fertig',G(a)['finished']); a.close()
    a=go('chaos',legsPerSet=2); T=G(a)['chaosTasks']
    for _ in range(10): a.click('[data-chaos="1"]'); a.click('[data-chaos="0"]')
    g=G(a); check('Leg 2',g['players'][0]['legs']==1 and g['round']==1 and g['chaosTasks']!=T and g['activeIdx']==1); s=a.state(); a.close(); s['activeGame']['chaosTasks']=[99]; a=App(b,url,state=s); check('kaputte Aufgaben',a.game() is None and not a.errors,a.errors); a.close()
    # Herausforderer
    def th(a,v):
        for d in str(v): a.click(f'#input-special-panel [data-num="{d}"]')
        a.click('[data-challenge-ok]')
    a=App(b,url,state=dict(base_state(),players=['Nico'])); a.mode('challenger'); a.click('#start-match-btn'); check('allein nicht',G(a) is None and 'zwei Spieler' in a.text('#toast-banner')); a.close()
    a=go('challenger',['Nico','Alex','Max']); p=a.p; shot(a); a.click('[data-challenge-ok]'); check('leer geht nicht',G(a)['activeIdx']==0 and G(a)['challenge'] is None); th(a,179); check('unmöglich',G(a)['activeIdx']==0 and 'nicht möglich' in a.text('#toast-banner')); a.click('[data-num-clear]')
    X=lambda a:([x['penalties'] for x in G(a)['players']],G(a)['activeIdx'],G(a)['challenge'],G(a)['bonusTask'])
    th(a,45); check('Vorgabe',X(a)==([0,0,0],1,45,None)); check('Mindestens 45','45' in a.text('.challenge-row')); th(a,60); check('übertroffen',X(a)==([0,0,0],2,60,None)); th(a,60); x=X(a); check('genau: Zusatzaufgabe',x[:3]==([0,0,0],0,60) and x[3] in(0,1,2) and a.vis('.bonus-card') and 'Nico' in a.text('#toast-banner'),x); shot(a); th(a,59); check('Strafpunkt, Aufgabe weg',X(a)==([1,0,0],1,59,None) and 'Strafpunkt' in a.text('#toast-banner')); a.click('#undo-btn'); check('Zurück',X(a)==x); th(a,0) if False else (a.click('[data-num-clear]'),th(a,0)); check('0',X(a)==([1,0,0],1,0,None)); th(a,0); check('0=0 ohne Zusatz',X(a)==([1,0,0],2,0,None)); p.reload(); check('Neustart',X(a)==([1,0,0],2,0,None))
    th(a,100); th(a,1); th(a,100); th(a,1); th(a,100) if False else None
    g=X(a); check('Zwischenstand',g[0]==[2,0,1],g); th(a,0); check('Nico raus',G(a)['players'][0]['eliminated'] and G(a)['activeIdx']==1); shot(a); th(a,50); th(a,1); check('raus wird übersprungen',X(a)[1]==1 and X(a)[0]==[3,0,2],X(a)); th(a,50); th(a,1); check('letzter gewinnt',G(a)['finished'] and G(a)['winner']=='Alex'); check('fehlerfrei',not a.errors,a.errors); a.close()
    a=go('challenger',legsPerSet=2,start=False); a.p.select_option('#cfg-challenger-limit','5'); check('5','aus nach 5' in a.text('#setup-summary')); a.click('#start-match-btn')
    for _ in range(5): th(a,60); th(a,1)
    g=G(a); check('Leg zurückgesetzt',g['players'][0]['legs']==1 and [x['penalties'] for x in g['players']]==[0,0] and g['challenge'] is None and g['activeIdx']==1,X(a)); s=a.state(); a.close(); s['activeGame']['challenge']='<img src=x>'; a=App(b,url,state=s); check('kaputte Vorgabe',a.game() is None); a.close()
    for m in('chaos','challenger'):
        for k in('league','ko'):
            a=go(m,start=False); a.p.select_option('#cfg-tournament',k); a.click('#start-match-btn'); check(f'{m} {k}',G(a) is not None and G(a)['cfg']['mode']==m and not a.errors); a.close()
    R="[...document.querySelectorAll('#input-special-panel button')].map(e=>{const r=e.getBoundingClientRect();return [r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&e.scrollWidth<=e.clientWidth+1,Math.round(r.height)]})"
    for m,(ps,w,h,t) in itertools.product(('chaos','challenger'),((P8[:2],320,568,'dark'),(P8,390,844,'light'),(P8,375,553,'dark'),(P8[:2],844,390,'dark'),(P8,667,331,'light'),(P8,820,1180,'dark'),(P8[:2],1280,800,'light'))):
        a=go(m,ps,w,h,theme=t)
        if m=='chaos': 
            i=12; a.p.evaluate("([k,i])=>{const s=JSON.parse(localStorage.getItem(k));s.activeGame.chaosTasks.fill(i);localStorage.setItem(k,JSON.stringify(s))}",[KEY,i]); a.p.reload(); f=a.p.evaluate("(()=>{const e=document.querySelector('.task-card');return e.scrollHeight-e.clientHeight})()"); check(f'Aufgabe passt {w}',f<=0,f)
        else: th(a,60); th(a,60); a.p.wait_for_timeout(100)
        r=a.p.evaluate(R); check(f'{m} {len(ps)} {w}x{h}',all(x[0] for x in r) and min(x[1] for x in r)>=30,r); w<1200 and shot(a); a.close()
    # Cricket Tablet
    for n,(w,h) in itertools.product((5,6,8),((768,1024),(820,1180),(1024,1366),(1180,820))):
        a=go('cricket',P8[:n],w,h); d=a.p.evaluate("Math.round(document.querySelector('[data-special-ok]').getBoundingClientRect().bottom)-innerHeight"); check(f'Cricket Tablet {n} {w}x{h}',d<=0,d); (n,w)==(8,820) and shot(a); a.close()
    for w,h,t in((320,568,'dark'),(390,844,'light'),(820,1180,'dark'),(844,390,'dark')):
        a=App(b,url,state=base_state(theme=t),w=w,h=h); shot(a); check(f'Übersicht {w}',a.p.evaluate('document.documentElement.scrollWidth<=innerWidth')); a.p.click('[data-category="party"]'); check(f'Party {w}',a.p.evaluate("document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('[data-games=party] *')].every(e=>e.scrollWidth<=e.clientWidth+1||e.closest('svg'))")); w in(390,820) and shot(a); a.close()
    b.close()
def sheet(I,o):
    s=Image.new('RGB',(sum(i.width+10 for i in I),max(i.height for i in I)),'#777'); x=0
    for i in I: s.paste(i,(x,0)); x+=i.width+10
    s.save(o)
print(len(ims)); [sheet(ims[i:i+7],f'bilder/k{i//7}.png') for i in range(0,len(ims),7)]
print(sum(r for _,r in results),len(results))
