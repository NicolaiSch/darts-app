from helfer import *
url = serve(8771)
def fx(i,h,a,w,ht=None,at=None,done=True,sc='1:0'):
    f={'id':f'f{i}','home':h,'away':a,'leg':1,'round':i,'matchNumber':i,'completed':done}
    if done: f.update(winner=w,legsScore=sc)
    if ht: f.update(homeThrows=ht,awayThrows=at)
    return f
def st(players,fix,**c):
    s=base_state(mode='301',x01Start='301',leagueEnabled=True,leagueFormat='double',handicap=True,starts={n:40 for n in players},**c)
    s['players']=[p for p in players if p!='Computer']; s['roster']=s['players']
    L={n:dict(played=0,wins=0,legsFor=0,legsAgainst=0,points=0) for n in players}
    for f in fix:
        if not f['completed']: continue
        l=f['away'] if f['winner']==f['home'] else f['home']; w,x=map(int,f['legsScore'].split(':'))
        for n,a,b,p in ((f['winner'],w,x,1),(l,x,w,0)):
            r=L[n]; r['played']+=1; r['wins']+=p; r['points']+=p; r['legsFor']+=a; r['legsAgainst']+=b
    s['league']=L; s['leagueSchedule']={'format':'double','players':players,'fixtures':fix}; return s
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def rank(name,players,fix,order,notes,champ=None,shot=None,w=375):
        a=App(b,url,state=st(players,fix),w=w,h=800); a.mode('x01'); a.click('#setup-league-btn')
        got=a.p.locator('#league-table-body .league-name').all_inner_texts(); n=a.p.locator('#league-table-body .league-note').all_inner_texts()
        check(name+': Reihenfolge',got==order,got); check(name+': Hinweis',n==notes,n)
        if champ: check(name+': Meister',a.text('#league-season-text').endswith('Meister: '+champ),a.text('#league-season-text'))
        o=a.p.evaluate("(()=>{const e=document.querySelector('#league-table-body').closest('div');return e.scrollWidth-e.clientWidth})()")
        check(name+': Tabelle passt in die Breite',o<=0,o)
        if shot: a.p.screenshot(path='bilder/'+shot)
        check(name+': keine Fehler',not a.errors,a.errors); a.close()
    N,A,M='Nico','Alex','Max'; hi,lo=[900,36],[600,36]
    # Nico 2:0 gegen Alex, Alex 2 Siege gegen Max, Max 1:1 gegen Nico -> Nico 3, Alex 2, Max 1
    rank('Eindeutig',[A,N,M],[fx(1,N,A,N,lo,hi),fx(2,A,N,N,hi,lo),fx(3,A,M,A,hi,lo),fx(4,M,A,A,lo,hi),fx(5,M,N,M,lo,lo),fx(6,N,M,N,lo,lo)],[N,A,M],[],'Nico')
    # nur Hinspiele-artig: Nico schlägt Alex, beide 2 Punkte; Alex hat besseren Average und bessere Legs
    f=[fx(1,N,A,N,lo,hi),fx(2,A,M,A,hi,lo,sc='3:0'),fx(3,'Lisa',A,A,lo,hi,sc='3:0'),fx(4,N,M,N,lo,lo),fx(5,'Lisa',N,'Lisa',lo,lo),fx(6,M,'Lisa',M,lo,lo)]
    rank('Direkter Vergleich',[A,N,M,'Lisa'],f,[N,A,M,'Lisa'],['Punktgleich, vor Alex: direkter Vergleich 1:0','Punktgleich, vor Lisa: direkter Vergleich 1:0'],'Nico','liga_direkt.png')
    rank('Average',[A,N],[fx(1,N,A,N,hi,lo),fx(2,A,N,A,lo,hi,sc='3:0')],[N,A],['Punktgleich, vor Alex: besserer Average'],'Nico','liga_avg.png')
    rank('Leg-Differenz ohne Averages',[N,A],[fx(1,N,A,N),fx(2,A,N,A,sc='3:0')],[A,N],['Punktgleich, vor Nico: bessere Leg-Differenz'],'Alex')
    rank('Völlig gleich',[N,A],[fx(1,N,A,N,hi,hi),fx(2,A,N,A,hi,hi)],[N,A],[],'Nico & Alex')
    rank('Dreikampf im Kreis',[N,A,M],[fx(1,N,A,N,lo,hi),fx(2,A,M,A,hi,[700,36]),fx(3,M,N,M,[700,36],lo)],[A,M,N],['Punktgleich, vor Max: besserer Average','Punktgleich, vor Nico: besserer Average'],'Alex')
    rank('Dreikampf, Rest erneut direkt',[A,M,N,'Lisa'],[fx(1,N,A,N),fx(2,N,M,N),fx(3,A,M,A),fx(4,M,'Lisa',M),fx(5,M,'Lisa',M),fx(6,A,'Lisa',A)],[N,A,M,'Lisa'],['Punktgleich, vor Alex: direkter Vergleich 2:1 Siege unter den Punktgleichen','Punktgleich, vor Max: direkter Vergleich 1:0 Siege unter den Punktgleichen'],'Nico')
    rank('Noch nichts gespielt',[N,A],[fx(1,N,A,None,done=False)],[N,A],[])
    rank('Lange Namen, 320px',['Christopher-Maximilian','Alexandra Müller'],[fx(1,'Christopher-Maximilian','Alexandra Müller','Christopher-Maximilian',hi,lo,sc='15:14')],['Christopher-Maximilian','Alexandra Müller'],[],w=320)
    evil='<img src=x onerror=alert(1)>'
    rank('Sonderzeichen',[N,evil],[fx(1,N,evil,N,hi,lo),fx(2,evil,N,evil,lo,hi)],[N,evil],[f'Punktgleich, vor {evil}: besserer Average'],'Nico')

    # Echt gespielt: Hin und Rück, Average aus den Spielen, Titel nur für einen
    a=App(b,url,state=st([N,A],[fx(1,N,A,None,done=False),fx(2,A,N,None,done=False)]))
    a.mode('x01'); a.click('#start-match-btn'); a.enter(20); a.enter(20); a.click('#checkout-bar [data-co="1"]'); a.click('#winner-ok-btn')
    L=a.state()['leagueSchedule']['fixtures']; check('Gespielt: Würfe gespeichert',(L[0]['homeThrows'],L[0]['awayThrows'])==([40,4],[20,3]),L[0])
    a.p.locator('[data-start-fixture]:has-text("Starten")').first.click() if a.vis('#view-league') else (a.mode('x01'),a.click('#start-match-btn'))
    a.click('#checkout-bar [data-co="1"]'); a.click('#winner-ok-btn')
    check('Gespielt: Meister Alex oder Nico nach Average',a.text('#champion-name')=='Alex' ,a.text('#champion-name')+a.text('#champion-table'))
    check('Gespielt: Info und Ø im Siegerfenster','besserer Average' in a.text('#champion-table') and '45.00' in a.text('#champion-table') and 'Ø' in a.text('#champion-table'),a.text('#champion-table'))
    S=a.state()['stats']; check('Gespielt: nur ein Titel',(S[A].get('leagues',0),S[N].get('leagues',0))==(1,0))
    a.p.screenshot(path='bilder/liga_meister.png'); check('Gespielt: keine Fehler',not a.errors,a.errors); a.close(); b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
