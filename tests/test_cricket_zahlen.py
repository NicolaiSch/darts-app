from helfer import *
from PIL import Image
url=serve(8991)
with sync_playwright() as pw:
    b=pw.chromium.launch(); ims=[]
    def shot(a): a.p.mouse.move(0,0); a.p.wait_for_timeout(250); a.p.screenshot(path='bilder/t_cricket_zahlen.png'); ims.append(Image.open('bilder/t_cricket_zahlen.png').convert('RGB').copy())
    F=lambda a:a.game()['cfg']['cricketFields']
    a=App(b,url,state=base_state(),w=390,h=844); a.mode('cricket'); check('Standard',a.p.input_value('#cfg-cricket-numbers')=='standard' and not a.vis('#cfg-cricket-pick')); a.click('#start-match-btn'); check('Standardzahlen',F(a)==[15,16,17,18,19,20,25]); a.click('#match-exit-btn'); a.click('#confirm-leave-btn')
    a.mode('cricket'); a.p.select_option('#cfg-cricket-numbers','random'); check('Zufall Hinweis',a.vis('#cricket-pick-text') and a.p.locator('[data-cricket-pick]').count()==0 and '7 zufällige' in a.text('#setup-summary')); a.p.evaluate("document.getElementById('cfg-cricket-pick').scrollIntoView({block:'center'})"); shot(a)
    seen=set()
    for i in range(12):
        a.click('#start-match-btn'); f=F(a); seen.add(tuple(f)); ok=len(set(f))==7 and f==sorted(f) and all(x in [*range(1,21),25] for x in f); rows=a.p.evaluate("[...document.querySelectorAll('.cricket-field-title')].map(e=>e.textContent.trim())")
        if not ok or rows!=[('Bull' if x==25 else str(x)) for x in f]: check('Zufall',False,(f,rows))
        if i==0: check('Hinweis Auslosung','Ausgelost' in a.text('#toast-banner')); shot(a)
        a.click('#match-exit-btn'); a.click('#confirm-leave-btn'); a.mode('cricket')
    check('jedes Mal andere',len(seen)>10,len(seen))
    a.p.select_option('#cfg-cricket-numbers','custom'); check('21 Tasten, 7 an',a.p.locator('[data-cricket-pick]').count()==21 and a.p.locator('[data-cricket-pick][aria-pressed=true]').count()==7)
    a.click('[data-cricket-pick="3"]'); check('8. abgelehnt','schon 7' in a.text('#toast-banner') and len(a.state()['cfg']['cricketCustom'])==7)
    for n in(15,16,18,19,25): a.click(f'[data-cricket-pick="{n}"]')
    check('Text','noch 5 Zahlen' in a.text('#cricket-pick-text') and '2 von 7' in a.text('#setup-summary'),a.text('#setup-summary')); a.click('#start-match-btn'); check('unvollständig startet nicht',a.game() is None and 'zuerst 7' in a.text('#toast-banner') and a.vis('#cricket-pick-grid')); shot(a)
    for n in(3,7,1,12,25): a.click(f'[data-cricket-pick="{n}"]')
    a.p.wait_for_timeout(2700); shot(a); a.p.reload(); a.mode('cricket'); check('gespeichert',a.text('#setup-summary').startswith('Zahlen 1 3 7 12 17 20 Bull'),a.text('#setup-summary')); a.p.select_option('#cfg-sets','2') if False else a.p.fill('#cfg-legs','2'); a.p.press('#cfg-legs','Tab')
    a.click('#start-match-btn'); check('eigene Zahlen',F(a)==[1,3,7,12,17,20,25])
    a.click('[data-cricket-field="3"][data-cricket-marks="3"]'); a.click('[data-cricket-field="3"][data-cricket-marks="3"]'); check('Punkte 3×3=9',a.game()['players'][0]['score']==9); shot(a)
    a.click('#undo-btn'); a.click('#undo-btn'); check('Undo',a.game()['players'][0]['marks']=={str(k):0 for k in(1,3,7,12,17,20,25)})
    a.p.reload(); check('Neustart behält Zahlen',F(a)==[1,3,7,12,17,20,25])
    def leg():
        for i,n in enumerate((1,3,7,12,17,20)):
            a.click(f'[data-cricket-field="{n}"][data-cricket-marks="3"]')
            if i%3==2: a.special_ok(); a.special_ok()
        a.click('[data-cricket-field="25"][data-cricket-marks="2"]'); a.click('[data-cricket-field="25"][data-cricket-marks="1"]')
    leg(); g=a.game(); check('Leg gewonnen, zurückgesetzt',g['players'][0]['legs']==1 and set(g['players'][0]['marks'].values())=={0} and F(a)==[1,3,7,12,17,20,25],g['players'][0]); a.special_ok(); leg(); check('Match gewonnen',a.vis('#winner-modal')); a.click('#winner-rematch-btn'); check('Revanche gleiche Zahlen',F(a)==[1,3,7,12,17,20,25]); check('fehlerfrei',not a.errors,a.errors); a.close()
    # KO/Liga
    for k in('league','ko'):
        a=App(b,url,state=base_state(cricketNumbers='random')); a.mode('cricket'); a.p.select_option('#cfg-tournament',k); a.click('#start-match-btn'); check(k,len(F(a))==7); a.close()
    # altes laufendes Match ohne Zahlen, kaputte Werte
    a=App(b,url,state=base_state()); a.mode('cricket'); a.click('#start-match-btn'); s=a.state(); del s['activeGame']['cfg']['cricketFields']; a.close(); a=App(b,url,state=s); check('altes Match',a.p.locator('.cricket-field').count()==7 and not a.errors); a.close()
    s['activeGame']['cfg']['cricketFields']=['<img>']; s['cfg'].update(cricketNumbers='x',cricketCustom=[3,3,99,'a']); a=App(b,url,state=s); c=a.state()['cfg']; check('kaputte Werte',a.game() is None and not a.errors); a.mode('cricket'); check('Standard danach',a.p.input_value('#cfg-cricket-numbers')=='standard'); a.close()
    a=App(b,url,state=base_state(cricketNumbers='custom',theme='light'),w=320,h=568); a.mode('cricket'); a.p.evaluate("document.getElementById('cfg-cricket-pick').scrollIntoView({block:'start'})"); check('320 passt',a.p.evaluate("document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('[data-cricket-pick]')].every(e=>e.scrollWidth<=e.clientWidth)")); shot(a); a.close()
    b.close()
x=0; s=Image.new('RGB',(sum(i.width+10 for i in ims),844),'#777')
for i in ims: s.paste(i,(x,0)); x+=i.width+10
s.save('bilder/c1.png'); print(sum(r for _,r in results),len(results))
