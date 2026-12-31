from helfer import *
url=serve(8921)
with sync_playwright() as pw:
    b=pw.chromium.launch(); hit=lambda a,*v:[a.click(f'[data-train-hit="{x}"]') for x in v]
    A=lambda a:a.state()['stats']['Alex']
    a=App(b,url,state=base_state()); a.click('#training-tile'); a.click('[data-train-player="Alex"]'); a.p.screenshot(path='bilder/d1.png',full_page=False)
    a.click('[data-drill="16"]'); check('Auswahl öffnet',a.text('#drill-title')=='D16 üben' and a.p.locator('#drill-options button').count()==4); a.p.wait_for_timeout(150); a.p.screenshot(path='bilder/d2.png')
    a.click('#drill-close-btn'); check('Abbrechen startet nichts',a.state().get('training') is None and not a.vis('#drill-dialog')); a.click('[data-drill="16"]'); a.p.mouse.click(5,100); check('Tippen daneben schließt',not a.vis('#drill-dialog'))
    a.click('[data-drill="16"]'); a.click('[data-drill-limit="10"]'); hit(a,1,0,3); check('Anzeige',a.text('.train-head strong')=='44 %' and '4 von 9' in a.text('.train-head') and 'Runde 4 von 10' in a.text('.train-head') and a.text('.target strong')=='D16',a.text('.train-head'))
    a.p.mouse.move(0,0); a.p.wait_for_timeout(150); a.p.screenshot(path='bilder/d3.png'); a.p.reload(); a.click('#training-tile'); check('überlebt Neuladen','Runde 4 von 10' in a.text('.train-head'))
    a.click('[data-train-undo]'); hit(a,2,*[0]*7); s=A(a); check('Ende nach 10 Runden','3 von 30' in a.text('.stat-hero') and s['drill']=={'16':{'10':3}} and s['dbl']=={'16':[3,30]} and 'bobBest' not in s,s); check('erster Wert','erster Wert' in a.text('#training-body')); a.p.screenshot(path='bilder/d4.png')
    a.click('[data-train-undo]'); s=A(a); check('Rücknahme',s['drill']=={'16':{}} and s['dbl']['16']==[0,0],s); hit(a,1); check('wieder beendet',A(a)['drill']['16']['10']==4)
    a.click('[data-train-again]'); check('Nochmal: gleiches Doppel, gleiche Runden','Runde 1 von 10' in a.text('.train-head') and a.text('.target strong')=='D16'); hit(a,*[1]*10); check('neuer Bestwert','Neuer Bestwert, vorher 4' in a.text('#training-body') and A(a)['drill']['16']['10']==10)
    a.click('[data-train-again]'); hit(a,*[0]*10); check('Bestwert bleibt','bleibt 10' in a.text('#training-body') and A(a)['dbl']['16']==[14,90]); a.click('[data-train-undo]'); check('Rücknahme lässt Bestwert',A(a)['drill']['16']['10']==10)
    a.click('[data-train-stop]'); a.click('#confirm-action-btn'); check('Abbruch zählt Treffer',A(a)['dbl']['16']==[14,87] and A(a)['drill']['16']['10']==10)
    a.click('[data-drill="16"]'); check('Bestwert in der Auswahl','Bestwert 10 Treffer' in a.text('#drill-options')); a.click('#drill-close-btn')
    a.click('[data-drill="25"]'); a.click('[data-drill-limit="0"]'); check('Bull ohne Limit',a.text('.target strong')=='Bull' and 'von' not in a.text('.target')); hit(a,*([1,0]*13)); check('nur letzte Runden, aktuelle markiert',a.p.locator('.train-dots li').count()==20 and a.p.locator('.train-dots .now').count()==1 and 'Runde 27' in a.text('.train-head'))
    a.click('[data-train-stop]'); s=A(a); check('ohne Limit: Ergebnis statt Rückfrage','13 von 78' in a.text('.stat-hero') and s['dbl']['25']==[13,78] and '25' not in s['drill']); a.click('[data-train-undo]'); check('Weiter üben behält Runden','Runde 27' in a.text('.train-head') and A(a)['dbl']['25']==[0,0]); a.click('[data-train-stop]'); a.click('[data-train-close]'); check('zurück bei Alex',a.p.locator('[data-train-player="Alex"]').get_attribute('aria-pressed')=='true' and '17 %' in a.text('[data-drill="25"]'))
    a.click('[data-drill="7"]'); a.click('[data-drill-limit="20"]'); a.click('[data-train-stop]'); check('sofort beendet: nichts gezählt','7' not in A(a)['dbl'] and a.vis('[data-train-start]'))
    a.click('[data-train-start]'); hit(a,1); check("Bob's 27 unverändert",a.text('.train-head strong')=='29'); a.click('[data-train-stop]'); a.click('#confirm-action-btn'); a.click('[data-train-reset]'); a.click('#confirm-action-btn'); check('Zurücksetzen löscht auch Einzelwerte','drill' not in A(a) and 'dbl' not in A(a))
    a.click('#nav-profile-btn'); check('Profil: Felder nicht antippbar',a.p.locator('#profile-body [data-drill]').count()==0); check('keine Fehler',not a.errors,a.errors); a.close()
    for bad in({'drill':21,'limit':10,'hits':[]},{'drill':'<b>','limit':0,'hits':[]},{'drill':5,'limit':7,'hits':[]},{'drill':5,'limit':10,'hits':[1]*11}):
        s=base_state(); s['training']={'player':'Nico',**bad}; a=App(b,url,state=s); a.click('#training-tile'); check(f'kaputt verworfen {bad["drill"]}/{bad["limit"]}',a.vis('[data-train-start]') and not a.errors,a.errors); a.close()
    for w,h in((320,568),(375,667),(390,844),(874,402),(1180,820)):
        for th in('dark','light'):
            a=App(b,url,state=base_state(theme=th),w=w,h=h); a.click('#training-tile'); a.click('[data-drill="20"]'); d=a.p.locator('#drill-dialog').bounding_box(); check(f'{w}/{th}: Auswahl passt',d['x']>=0 and d['y']>=0 and d['y']+d['height']<=h,d); a.click('[data-drill-limit="30"]'); hit(a,*[3]*16)
            a.p.evaluate('scrollTo(0,0)'); k=a.p.locator('[data-train-hit="3"]').bounding_box(); lim=a.p.locator('#main-nav').bounding_box()['y'] if w<=640 else h; o=a.p.evaluate("[...document.querySelectorAll('.train-head small, .train-head strong')].some(e=>e.offsetHeight>70||e.scrollWidth>e.clientWidth)")
            check(f'{w}/{th}: Tasten sichtbar, Text passt',k['y']+k['height']<=lim and not o and a.p.evaluate('document.documentElement.scrollWidth')<=w,(k,lim,o)); a.p.mouse.move(0,0); a.p.wait_for_timeout(150); a.p.screenshot(path=f'bilder/d_{w}_{th}.png'); a.close()
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
from PIL import Image
I=[Image.open(f'bilder/{x}.png').convert('RGB') for x in('d1','d2','d3','d4','d_320_dark','d_390_light')]; s=Image.new('RGB',(sum(i.width+10 for i in I),874),'#777'); x=0
for i in I: s.paste(i,(x,0)); x+=i.width+10
s.save('bilder/c.png')
