from helfer import *
from datenbank_nachbau import Fire
import random,time
random.seed(4); T=1767000000000
def legs(m,n,lo,hi,d,**k): return [dict(a=round(random.uniform(lo,hi)+i*(hi-lo)/n/3,2),d=random.randint(*d),w=random.choice([0,1,1]),t=T+i*86400000,m=m,**({} if m not in('301','501') or i<n//3 else dict(f=round(random.uniform(lo,hi+12),2),b=random.choice([100,140,121,95,180])))) for i in range(n)]
def stat(q):
    t={}
    for n in range(1,21): t[f'd{n}']=random.randint(8,40); t[f'h{n}']=int(t[f'd{n}']*random.uniform(.15,.6))
    return dict(matches=31,wins=17,legsWon=52,leagues=2,cups=1,pts=22000*q,darts=1250,best=180,t60=140,t100=61,t140=17,t180=3,f9pts=9000*q,f9darts=480,coTry=90,coHit=31,co=121,bl501=17,bl301=11,tracked=28,
      freq={'26':31,'41':22,'45':38,'60':40,'57':12,'81':14,'85':19,'100':30,'121':4,'140':16,'180':3},hist=legs('501',55,38,62,(17,34))+legs('301',20,40,66,(9,20))+legs('cricket',14,1.1,3.2,(30,60))+legs('atc',5,20,45,(40,70)),
      modes=dict(x01=dict(m=14,w=8,l=48,lw=29,turns=410,bust=22),cricket=dict(m=9,w=5,l=20,lw=11,turns=310,darts=920,pts=690,hs=330,hd=90,ht=60,f20=180,f19=150,f18=110,f17=80,f16=60,f15=50,f25=60,maxTurn=8,maxScore=214,minDarts=34),chaos=dict(m=2,w=2,l=2,lw=2,turns=20,darts=60,pts=11,r0=3,g0=1,r4=2,g4=2,maxScore=6),atc=dict(m=1,l=3,lw=1,solo=4,turns=90,darts=265,hs=70,hd=9,ht=11,minDarts=41,**t)),
      vs={'x01|alex':[6,9],'cricket|alex':[2,5],'x01|kai müller':[2,5]},dbl={'16':[9,30],'20':[11,42]},bobGames=2,bobBest=154)
url=serve(8995)
with sync_playwright() as pw:
    b=pw.chromium.launch(); s0=base_state(); s0['stats']={'Nico':stat(1),'Alex':stat(.8),'Kai Müller':stat(.9)}
    for w,h,th in((390,844,'dark'),(390,844,'light'),(1024,768,'dark')):
        s0['cfg']['theme']=th; a=App(b,url,state=s0,w=w,h=h); p=a.p; tag=f'{w}{th}'; a.p.click('#nav-profile-btn'); M=lambda m:(p.click(f'.mode-row [data-profile-mode="{m}"]'),p.wait_for_timeout(80)); wide=lambda:p.evaluate('document.documentElement.scrollWidth')
        check(tag+' Übersicht',a.text('.stat-hero')=='55 %' and p.locator('.value-bars [data-profile-mode]').count()==4); p.screenshot(path=f'bilder/p-{tag}-all.png',full_page=True)
        d=p.locator('.bars-card',has_text='Direkter Vergleich'); d.locator('button').first.click(); check(tag+' Vergleich je Gegner','X01 6:3' in d.inner_text() and 'Cricket 2:3' in d.inner_text(),d.inner_text())
        p.click('.value-bars [data-profile-mode="cricket"]'); check(tag+' Sprung zu Cricket',a.text('.stat-hero')=='2.23' and p.evaluate('scrollY')==0,a.text('.stat-hero')); p.wait_for_timeout(100); p.screenshot(path=f'bilder/p-{tag}-cricket.png',full_page=True); bad=[]
        for m in ['x01','cricket','chaos','atc','drill','killer','elim','halfit','shanghai','catch40','bulljagd','challenger']:
            M(m); 
            if wide()>w or 'NaN' in a.text('#profile-body') or 'undefined' in a.text('#profile-body'): bad.append(m)
        check(tag+' alle Modi ohne Überlauf',not bad,bad); M('x01'); check(tag+' X01-Average',a.text('.stat-hero')=='52.8',a.text('.stat-hero'))
        p.click('[data-metric="d"]'); check(tag+' Darts','Darts' in a.text('#avg-trend')); 
        p.click('[data-metric="b"]'); p.click('[data-variant="301"]'); p.click('[data-range="0"]'); check(tag+' Filter 301',a.text('#avg-trend').startswith('14 Legs'),a.text('#avg-trend')); check(tag+' Fokus bleibt',p.evaluate('document.activeElement.dataset.range')=='0')
        p.click('[data-variant=""]'); p.click('[data-metric="a"]'); p.click('[data-range="20"]'); check(tag+' Trend','als in den 20 Legs davor' in a.text('#avg-trend'),a.text('#avg-trend'))
        p.click('[data-info]'); check(tag+' Erklärung',a.vis('.tile-note')); p.click('[data-info]'); check(tag+' Erklärung zu',not a.vis('.tile-note'))
        p.select_option('#profile-rival','Kai Müller'); check(tag+' Spielervergleich',p.locator('.rival').count()==12 and 'Kai Müller: 47.5' in a.text('#profile-body'),(p.locator('.rival').count(),)); p.locator('.bars-card',has_text='Deine Aufnahmen').locator('button').nth(1).click(); check(tag+' Aufnahmen','45 (38×)' in a.text('#profile-body')); p.wait_for_timeout(80); p.screenshot(path=f'bilder/p-{tag}-x01.png',full_page=True)
        check(tag+' Knöpfe groß genug',p.evaluate("[...document.querySelectorAll('#profile-body button')].every(b=>b.offsetHeight>=40)")); M('atc'); p.screenshot(path=f'bilder/p-{tag}-atc.png',full_page=True); M('killer'); check(tag+' leerer Modus','noch nicht gespielt' in a.text('#profile-body')); check(tag+' fehlerfrei',not a.errors,a.errors); a.close()
    # Alte Daten ohne Modus und fremde Zeichen
    s0=base_state(); s0['stats']={'Nico':dict(matches=7,wins=3,pts=600,darts=36,freq={},hist=[dict(a=50,d=18,w=1,t=T,m='<b>x')]+[dict(a=50,d=18,w=1,t=T,m='501')],vs={'x01|<img src=x onerror=alert(1)>':[1,2],'quatsch':[1,1],'x01|a':None},modes={'x01':{'m':'2','w':1},'boese':{'m':4}})}; a=App(b,url,state=s0); a.p.click('#nav-profile-btn'); check('ältere Matches genannt','5 ältere Matches' in a.text('#profile-body')); check('kein fremdes HTML',a.p.locator('#profile-body img').count()==0); a.p.click('.mode-row [data-profile-mode="x01"]'); check('alt fehlerfrei',not a.errors and a.text('.stat-hero')=='50.0',a.errors); a.close()
    # Gemeinsame Statistik: Werte je Modus von zwei Handys, entfernte Profile
    f=Fire()
    def phone(who,st,seed=None):
        a=App(b,url,state=st,w=390,h=844); a.ctx.route('https://firestore.googleapis.com/**',lambda r:f.handle(who,r)); a.p.click('#settings-btn'); a.p.fill('#cloud-input','TESTCODE2345'); a.p.click('#cloud-connect-btn'); a.p.wait_for_function("document.getElementById('cloud-status').textContent.startsWith('Verbunden')"); a.p.click('#settings-close-btn'); return a
    A=phone('A',base_state(mode='bulljagd')); B=phone('B',base_state(mode='bulljagd'))
    def play(a): a.mode('bulljagd'); a.click('#start-match-btn'); [a.click('#input-special-panel [data-bull-hit="bull"]') for _ in range(3)]; a.p.wait_for_timeout(200); a.click('#winner-ok-btn'); a.p.wait_for_timeout(900)
    play(A); play(B); play(A); n=f.stats()['Nico']; check('Werte je Modus von beiden Handys addiert',n['modes']['bulljagd']=={'turns':3,'darts':9,'pts':90,'maxTurn':30,'kbull':9,'maxScore':30,'minDarts':3,'m':3,'w':3,'l':3,'lw':3} and n['vs']=={'bulljagd|alex':[3,3]} and len(n['hist'])==3,(n['modes'],n['vs']))
    # Handy A bekommt die neue Spielerliste
    s=A.state(); s.pop('rosterV'); A.p.evaluate('([k,v])=>localStorage.setItem(k,v)',[KEY,json.dumps(s)]); A.p.reload(); A.p.wait_for_timeout(2500); check('Alex aus der Datenbank entfernt','Alex' not in f.stats() and 'Nico' in f.stats(),list(f.stats())); check('und auf A','Alex' not in A.state()['stats'] and 'Kai' in A.state()['roster'] and 'purge' not in A.p.evaluate("localStorage.getItem('darts_by_nico_cloud')"))
    for k,v in f.db.items(): v['createTime']='2027-02-01T00:00:00Z' if k.endswith('alex') else v['createTime']
    A.mode('x01'); A.p.fill('#new-player-name','Alex'); A.click('#add-player-btn'); A.p.wait_for_timeout(900)
    for k,v in f.db.items():
        if 'alex' in k: v['createTime']='2027-02-01T00:00:00Z'
    s=B.state(); s.pop('rosterV'); B.p.evaluate('([k,v])=>localStorage.setItem(k,v)',[KEY,json.dumps(s)]); B.p.reload(); B.p.wait_for_timeout(2500); check('später neu angelegter Alex bleibt','Alex' in f.stats(),list(f.stats())); check('Alex auch auf B wieder da','Alex' in B.state()['roster'],B.state()['roster']); check('Abgleich fehlerfrei',not A.errors and not B.errors,(A.errors,B.errors)); b.close()
print(sum(r for _,r in results),len(results))
