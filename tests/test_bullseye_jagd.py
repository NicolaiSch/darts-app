from helfer import *
from PIL import Image
url=serve(8995)
P8=['Nico','Alex','Maximilian-Alexander','Lisa','Jo','Christina','Bernd','Ute']
with sync_playwright() as pw:
    b=pw.chromium.launch(); ims=[]
    def shot(a): a.p.mouse.move(0,0); a.p.wait_for_timeout(250); a.p.screenshot(path='bilder/t_bullseye_jagd.png'); ims.append(Image.open('bilder/t_bullseye_jagd.png').convert('RGB').copy())
    def go(ps=None,w=390,h=844,**c):
        s=base_state(**c); s['players']=ps or s['players']; a=App(b,url,state=s,w=w,h=h); a.mode('bulljagd'); return a
    hit=lambda a,k:a.click(f'[data-bull-hit="{k}"]'); S=lambda a:[p['score'] for p in a.game()['players']]
    a=App(b,url,state=base_state(),w=390,h=844); shot(a); a.close()
    a=go(legsPerSet=2); check('Titel',a.text('#setup-title')=='Bullseye-Jagd'); check('Vorgabe 30','bis 30 Punkte' in a.text('#setup-summary') and a.vis('#cfg-bull-target') and not a.vis('#cfg-x01-out')); a.p.evaluate("scrollTo(0,9999)"); shot(a); a.click('#start-match-btn'); shot(a)
    hit(a,'bull'); hit(a,'outer'); hit(a,'triple'); check('10+5+3',S(a)==[18,0]); check('4. Pfeil gesperrt',a.p.locator('[data-bull-hit]:not([disabled])').count()==0); check('Summe',a.text('#turn-sum')=='18' and 'Noch 12' in a.text('#scoreboard-grid')); shot(a)
    a.click('#undo-btn'); check('Zurück',S(a)==[15,0]); hit(a,'double'); check('Double 2',S(a)==[17,0]); a.p.dblclick('[data-special-ok]'); check('Doppeltipp',a.game()['activeIdx']==1); check('Zuletzt','Bull 25 Double' in a.text('#scoreboard-grid'))
    hit(a,'miss'); a.special_ok(); check('weniger als 3 Darts, Runde 2',S(a)==[17,0] and a.game()['round']==2)
    a.p.reload(); check('Neustart',S(a)==[17,0]); hit(a,'triple'); check('20',S(a)==[20,0]); hit(a,'bull'); g=a.game(); check('genau 30: Leg sofort',g['players'][0]['legs']==1 and S(a)==[0,0] and g['activeIdx']==1 and not g['turnDarts'] and g['round']==1)
    a.click('#undo-btn'); check('Leg zurücknehmbar',S(a)==[20,0] and a.game()['players'][0]['legs']==0); hit(a,'bull'); a.special_ok()
    for _ in range(2): hit(a,'bull')
    hit(a,'triple'); check('23',S(a)==[23,0]); a.special_ok(); a.special_ok(); hit(a,'bull'); a.p.wait_for_timeout(500); check('über 30 gewinnt, Match',a.vis('#winner-modal') and a.game()['players'][0]['score']==33); shot(a); a.click('#winner-ok-btn'); st=a.state()['stats']; check('Statistik',st['Nico']['wins']==1 and st['Alex']['matches']==1); a.click('#nav-profile-btn'); check('Profil','NaN' not in a.text('#profile-body')); check('fehlerfrei',not a.errors,a.errors); a.close()
    a=go(legsPerSet=1); a.p.select_option('#cfg-bull-target','50'); check('50','bis 50 Punkte' in a.text('#setup-summary')); a.click('#start-match-btn')
    for k in range(3): hit(a,'bull')
    check('30 reicht nicht',not a.game()['finished']); a.special_ok(); a.special_ok(); hit(a,'bull'); check('40',S(a)==[40,0]); hit(a,'bull'); check('50 gewinnt',a.game()['finished']); a.p.wait_for_timeout(400); a.click('#winner-rematch-btn'); check('Revanche 50',a.game()['cfg']['bullTarget']==50 and S(a)==[0,0]); a.close()
    for k in('league','ko'):
        a=go(); a.p.select_option('#cfg-tournament',k); a.click('#start-match-btn'); hit(a,'bull'); check(k,S(a)[0]==10); a.close()
    a=go(bullTarget=77); check('kaputter Wert',a.p.input_value('#cfg-bull-target')=='30'); a.close()
    for ps,w,h,t in((P8[:2],320,568,'dark'),(P8,390,844,'light'),(P8,375,553,'dark'),(P8[:2],844,390,'dark'),(P8,667,331,'light'),(P8,820,1180,'dark')):
        a=go(ps,w,h,theme=t); a.click('#start-match-btn'); hit(a,'bull'); r=a.p.evaluate("[...document.querySelectorAll('[data-bull-hit],[data-special-ok]')].map(e=>{const r=e.getBoundingClientRect();return [r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1,Math.round(r.height)]})"); check(f'{len(ps)} {w}x{h}',all(x[0] for x in r) and min(x[1] for x in r)>=36,r); shot(a) if w<800 or h<500 else 0; a.close()
    b.close()
x=0; s=Image.new('RGB',(sum(i.width+10 for i in ims),844),'#777')
for i in ims: s.paste(i,(x,0)); x+=i.width+10
s.save('bilder/j1.png'); print(sum(r for _,r in results),len(results))
