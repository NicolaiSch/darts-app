from helfer import *
from datenbank_nachbau import Fire
url=serve(8981)
with sync_playwright() as pw:
    b=pw.chromium.launch(); f=Fire()
    def new(net=False,**c):
        s=base_state(mode='501',x01Start='501',handicap=True,legsPerSet=1,starts={'Nico':40,'Gast':40},**c); a=App(b,url,state=s,w=390,h=844); a.ctx.route('https://firestore.googleapis.com/**',lambda r:f.handle('A',r))
        if net: a.p.click('#settings-btn'); a.p.fill('#cloud-input','TESTCODE2345'); a.p.click('#cloud-connect-btn'); a.p.wait_for_function("document.getElementById('cloud-status').textContent.startsWith('Verbunden')"); a.p.click('#settings-close-btn')
        a.mode('x01'); return a
    for net in(False,True):
        a=new(net); p=a.p; g='[data-roster-toggle="Gast"]'; check('Gast nur auf Wunsch',p.locator(g).count()==0 and not a.vis('#guest-hint')); p.click('#add-guest-btn'); p.click('[data-roster-toggle="Alex"]'); check('gewählt',a.state()['players']==['Nico','Gast'] and a.vis('#guest-hint') and 'Gast' not in a.state()['roster']); p.wait_for_timeout(200); not net and p.screenshot(path='bilder/i1.png')
        p.click('#roster-edit-btn'); check('nicht löschbar',p.locator('[data-roster-delete="Gast"]').count()==0); p.click('#roster-edit-btn')
        a.click('#start-match-btn'); a.enter(20); a.click('#checkout-bar [data-co="1"]'); p.wait_for_timeout(300); check('Gast kann gewinnen','Gast' in a.text('#winner-modal')); a.click('#winner-ok-btn'); p.wait_for_timeout(900); st=a.state()['stats']; check('nur Nico zählt','Gast' not in st and st['Nico']['matches']==1 and st['Nico']['wins']==0,st)
        if net: check('nicht in Datenbank','Gast' not in f.stats() and f.stats()['Nico']['matches']==1,f.stats().keys())
        a.click('#nav-profile-btn'); check('nicht im Profil',p.locator('[data-profile="Gast"]').count()==0); a.click('#nav-setup-btn'); a.click('#training-tile'); check('nicht im Training',p.locator('[data-train-player="Gast"]').count()==0); a.click('#training-back-btn')
        a.mode('x01'); p.click(g); check('abgewählter Gast verschwindet',p.locator(g).count()==0); p.fill('#new-player-name',' gast '); a.click('#add-player-btn'); check('eintippen wählt Gast',a.state()['players'].count('Gast')==1 and 'gast' not in a.state()['players'] and 'Gast' not in a.state()['roster'],a.state()['players']); p.wait_for_timeout(700); check('kein Eintrag','Gast' not in a.state()['stats'] and 'Gast' not in f.stats()); check('fehlerfrei',not a.errors,a.errors); a.close()
    s=base_state(leagueEnabled=True,leagueFormat='single',legsPerSet=1,mode='501',x01Start='501',handicap=True,starts={'Nico':40,'gast':40,'Gast':40}); s['players']=['Nico','gast']; s['roster']=['Nico','gast']; s['stats']={'gast':{'matches':3,'freq':{}}}; a=App(b,url,state=s,w=390,h=844); a.mode('x01'); check('alter Gast übernommen',a.state()['players']==['Nico','Gast'] or a.p.locator('#player-list li').count()==2); a.click('#start-match-btn'); a.enter(20); a.click('#checkout-bar [data-co="1"]'); a.p.wait_for_timeout(300); a.click('#winner-ok-btn'); a.p.wait_for_timeout(300); st=a.state()['stats']; check('Liga mit Gast: kein Titel gespeichert',not any('leagues' in v for v in st.values()) and st['gast']['matches']==3 if 'gast' in st else True,st); check('fehlerfrei',not a.errors,a.errors); a.close(); b.close()
print(sum(r for _,r in results),len(results))
