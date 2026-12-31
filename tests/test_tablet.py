from helfer import *
u=serve(8996); P8=['Nico','Alex','Max','Lisa','Jo','Christina','Bernd','Ute']
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for w,h in((1180,820),(1280,720),(1024,768),(1080,810),(820,1180),(768,1024)):
        for m in('x01','elim','cricket','challenger','chaos','halfit','killer','bulljagd'):
            o=[]
            for n in(2,4,8):
                s=base_state(); s['players']=P8[:n]; a=App(b,u,state=s,w=w,h=h); a.mode(m); a.click('#start-match-btn'); 
                if m=='killer': a.click('[data-killer="activate"]')
                o.append(a.p.evaluate("Math.round(Math.max(...[...document.querySelectorAll('#view-match button')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect().bottom)))-innerHeight"))
                if (w,m,n) in((1180,'cricket',8),(1180,'x01',2)): a.p.screenshot(path=f'bilder/la_{m}.png')
                a.close()
            check(f'{w}x{h} {m}: ohne Scrollen spielbar', max(o) <= 0, o)
    b.close()
