from helfer import *
import re
from PIL import Image
url=serve(8981)
P8=['Nico','Alex','Maximilian-Alexander','Lisa','Jo','Christina','Bernd','Ute']
with sync_playwright() as pw:
    b=pw.chromium.launch(); ims=[]
    def shot(a): a.p.wait_for_timeout(200); a.p.screenshot(path='bilder/t_randfaelle.png'); ims.append(Image.open('bilder/t_randfaelle.png').convert('RGB').copy())
    def go(m,ps=None,w=390,h=844,**c):
        s=base_state(**c); s['players']=ps or s['players']; a=App(b,url,state=s,w=w,h=h); a.mode(m); a.click('#start-match-btn'); return a
    G=lambda a:a.game()
    a=go('x01'); 
    for d in '60': a.click(f'[data-num="{d}"]')
    a.p.dblclick('#numpad-ok-btn'); g=G(a); check('1 X01 doppelt',g['activeIdx']==1 and g['round']==1); a.p.wait_for_timeout(750); a.click('#numpad-ok-btn'); check('1 leeres Next danach geht',G(a)['round']==2); a.p.wait_for_timeout(750); a.p.dblclick('#numpad-noscore-btn'); check('1 No Score doppelt',G(a)['activeIdx']==1); a.enter(45); check('1 schnelle Eingabe geht',G(a)['players'][1]['score']==456); a.close()
    a=go('halfit'); a.click('[data-halfit-hits="3"]'); a.p.dblclick('[data-special-ok]'); check('1 Half-It',[p['score'] for p in G(a)['players']]==[85,40] and G(a)['activeIdx']==1); a.close()
    a=go('x01',inputStyle='darts'); a.click('[data-dart-mult="1"][data-dart-val="20"]'); a.p.dblclick('#darts-ok-btn'); check('1 Einzelpfeile',G(a)['activeIdx']==1); a.close()
    # 2
    for w,h,st in((390,844,'numpad'),(390,844,'darts'),(320,568,'darts'),(375,553,'numpad'),(844,390,'numpad'),(820,1180,'numpad')):
        a=go('x01',w=w,h=h,inputStyle=st,handicap=True,starts={'Nico':30})
        if st=='numpad': a.enter(60)
        else: a.click('[data-dart-mult="3"][data-dart-val="20"]')
        a.p.wait_for_timeout(120)
        ov=a.p.evaluate("(()=>{const t=document.querySelector('#toast-banner').getBoundingClientRect();return [...document.querySelectorAll('#view-match button')].filter(e=>e.offsetWidth).filter(e=>{const r=e.getBoundingClientRect();return r.left<t.right-1&&r.right>t.left+1&&r.top<t.bottom-1&&r.bottom>t.top+1}).map(e=>e.id||e.textContent)})()")
        check(f'2 Toast frei {w}x{h} {st}',ov==[] and a.vis('#toast-banner'),ov); 
        if (w,h) in((390,844),(320,568),(844,390)): shot(a)
        a.p.click('#undo-btn'); check('2 Zurück sofort',G(a)['activeIdx']==0); a.close()
    # 3,4,5
    a=go('killer',['Nico','Alex','Max']); a.click('[data-killer="activate"]'); a.click('[data-killer="self"]'); a.click('[data-killer="self"]'); a.special_ok(); a.special_ok(); a.special_ok(); a.click('[data-killer="self"]'); g=G(a)
    check('3 Aufnahme endet',g['activeIdx']==1 and g['players'][0]['eliminated'] and not g['turnDarts']); a.click('#undo-btn'); check('3 zurücknehmbar',G(a)['activeIdx']==0 and G(a)['players'][0]['lives']==1); a.close()
    a=App(b,url,state=dict(base_state(),players=['Nico'])); a.mode('killer'); a.click('#start-match-btn'); check('4 Killer solo',G(a) is None and 'zwei Spieler' in a.text('#toast-banner')); a.close()
    for ps,w,h in((P8[:2],390,844),(P8[:4],390,844),(P8,390,844),(P8,320,568),(P8,844,390),(P8,820,1180),(P8[:2],320,568),(P8,375,553),(P8,667,331)):
        a=go('killer',ps,w,h); a.click('[data-killer="activate"]'); r=a.p.evaluate("[...document.querySelectorAll('[data-killer-hit],[data-killer],[data-special-ok]')].map(e=>{const r=e.getBoundingClientRect();return [r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0,Math.round(r.height)]})")
        check(f'5 Killer {len(ps)} {w}x{h}',all(x[0] for x in r) and min(x[1] for x in r)>=36 and a.p.evaluate("(()=>{const e=[...document.querySelectorAll('#input-special-panel button')].map(x=>x.getBoundingClientRect());return e.every((p,i)=>e.every((q,j)=>i===j||p.right<=q.left+1||q.right<=p.left+1||p.bottom<=q.top+1||q.bottom<=p.top+1))})()"),r)
        if w<800 or h==390: shot(a)
        a.click('[data-killer-hit="1"]'); check('5 Treffer',G(a)['players'][1]['lives']==2); a.close()
    # 6
    a=go('x01'); a.enter(60); a.enter(60); a.click('#input-toggle-btn'); a.click('#undo-btn'); check('6 bleibt Einzelpfeile',G(a)['cfg']['inputStyle']=='darts' and a.vis('#darts-keys') and G(a)['activeIdx']==1); a.close()
    a=go('x01',inputStyle='darts'); 
    for _ in range(2): a.click('[data-dart-mult="1"][data-dart-val="20"]')
    a.click('#darts-ok-btn'); a.click('#input-toggle-btn'); a.click('#undo-btn'); p=G(a)['players'][0]; check('6 Pfeile als Summe',a.text('#numpad-display')=='40' and p['score']==501 and p['legDarts']==0 and p['legPoints']==0,(a.text('#numpad-display'),p['score'])); a.click('#numpad-ok-btn'); check('6 weiter',G(a)['players'][0]['score']==461); a.close()
    # 8, 9
    a=go('x01',['Nico'],handicap=True,starts={'Nico':40}); a.click('#checkout-bar [data-co="1"]'); a.click('#winner-ok-btn'); st=a.state()['stats']['Nico']; check('8 solo',not st['wins'] and not st['matches'] and st['darts']==1 and len(st['hist'])==1,st); a.click('#nav-profile-btn'); check('8 Profil ok','NaN' not in a.text('#profile-body') and not a.errors); a.close()
    a=go('atc'); sc=lambda:a.p.locator('.score-num').first.inner_text(); check('9 Start 1',sc()=='1'); a.click('[data-atc="hit"]'); check('9 dann 2',sc()=='2'); shot(a)
    for k in range(7):
        while len(G(a)['turnDarts'])<3 and not G(a)['finished'] and G(a)['players'][0]['atcTarget']<21: a.click('[data-atc="triple"]')
        if G(a)['players'][0]['atcTarget']>=21: break
        a.special_ok(); a.special_ok()
    check('9 Bull',sc()=='Bull',sc()); a.close()
    # 10
    a=App(b,url,state=base_state()); q=a.ctx.new_page(); q.goto(url); a.mode('x01'); a.p.fill('#new-player-name','Tab1'); a.click('#add-player-btn'); q.wait_for_timeout(200); q.click('#mode-tiles [data-mode="x01"]'); check('10 im anderen Fenster',q.locator('[data-roster-toggle="Tab1"]').count()==1); q.click('#setup-more summary'); q.select_option('#cfg-x01-out','straight'); a.p.wait_for_timeout(200); check('10 bleibt erhalten','Tab1' in a.state()['players'] and a.state()['cfg']['x01Out']=='straight' and a.p.input_value('#cfg-x01-out')=='straight')
    a.click('#start-match-btn'); a.enter(60); q.wait_for_timeout(200); q.click('#nav-match-btn') if q.is_visible('#nav-match-btn') else None; check('10 Match drüben',q.inner_text('#scoreboard-grid .score-num >> nth=0')=='441'); a.click('#match-exit-btn'); a.click('#confirm-leave-btn'); q.wait_for_timeout(300); check('10 Ende drüben',not q.is_visible('#view-match') and not a.errors,a.errors)
    n=a.p.evaluate("new Promise(r=>{let n=0;addEventListener('storage',()=>n++);setTimeout(()=>r(n),1200)})"); check('10 kein Ping-Pong',n==0,n); a.close()
    s=base_state(bot='60'); s['players']=['Nico']; a=App(b,url,state=s); q=a.ctx.new_page(); q.goto(url); a.p.bring_to_front(); a.mode('x01'); a.click('#start-match-btn'); a.enter(60); a.p.wait_for_timeout(1800); g=G(a); check('10 Computer wirft einmal',g['activeIdx']==0 and g['round']==2 and g['players'][1]['legDarts']==3); a.close()
    # 11-15
    a=go('x01',inputStyle='darts'); [a.click('[data-dart-mult="1"][data-dart-val="20"]') for _ in range(4)]; check('11','Next' in a.text('#toast-banner')); a.close()
    s=base_state(leagueEnabled=True); s['players']=P8; a=App(b,url,state=s); a.mode('x01'); check('12 deckend',re.match(r'rgb\(',a.p.evaluate("getComputedStyle(document.querySelector('#setup-league-btn')).backgroundColor"))); shot(a); a.close()
    for ps,w,h in((P8,390,844),(P8,375,667),(P8[:4],390,844),(P8[:4],320,568)):
        a=go('cricket',ps,w,h); r=a.p.evaluate("(()=>{const r=document.querySelector('[data-special-ok]').getBoundingClientRect(),p=document.querySelector('#input-special-panel');return [r.bottom<=p.getBoundingClientRect().bottom+.5,p.scrollHeight-p.clientHeight]})()"); check(f'13 {len(ps)} {w}',r[0] and r[1]<=0,r); 
        if w==390 and len(ps)==8: shot(a)
        a.close()
    a=go('x01',inputStyle='darts',handicap=True,starts={'Nico':130,'Alex':121}); a.click('[data-dart-mult="1"][data-dart-val="20"]'); check('14 110 mit zwei','T20 · Bull' in a.text('#checkout-bar'),a.text('#checkout-bar')); a.click('#darts-ok-btn'); a.click('[data-dart-mult="1"][data-dart-val="20"]'); check('14 101 mit zwei','T17 · Bull' in a.text('#checkout-bar')); a.click('#darts-ok-btn'); check('14 110 mit drei','T20 · 18 · D16' in a.text('#checkout-bar')); a.close()
    s=base_state(); s['stats']={'Émile':{'matches':1,'wins':1,'freq':{}}}; a=App(b,url,state=s); a.mode('x01')
    for n in('nico',' MAX','émile','Neu  Er'): a.p.fill('#new-player-name',n); a.click('#add-player-btn')
    check('15 Namen',a.state()['players']==['Nico','Alex','Max','Émile','Neu Er'],a.state()['players']); check('fehlerfrei',not a.errors,a.errors); a.close(); b.close()
s=Image.new('RGB',(sum(i.width+10 for i in ims[:7]),844),'#777'); x=0
for i in ims[:7]: s.paste(i,(x,0)); x+=i.width+10
s.save('bilder/z1.png'); s=Image.new('RGB',(sum(i.width+10 for i in ims[7:]),874),'#777'); x=0
for i in ims[7:]: s.paste(i,(x,0)); x+=i.width+10
s.save('bilder/z2.png'); print(sum(r for _,r in results),len(results))
