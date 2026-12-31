from helfer import *
url=serve(8953)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    a=App(b,url,state=base_state(mode='501',x01Start='501'),w=390,h=844); p=a.p
    p.click('#mode-tiles [data-mode="x01"]'); check('Regeln zu',not p.evaluate("document.getElementById('setup-more').open")); check('Start ohne Scrollen sichtbar',p.evaluate("document.getElementById('start-match-btn').getBoundingClientRect().bottom<780&&scrollY===0"))
    p.click('[data-roster-toggle="Max"]'); check('Max dabei',a.state()['players']==['Nico','Alex','Max'],a.state()['players'])
    for n in('Max','Alex','Nico'): p.click(f'[data-roster-toggle="{n}"]')
    check('Letzter bleibt',a.state()['players']==['Nico']); check('Hinweis','Mindestens' in p.inner_text('body')); check('Reihenfolge bei 1 weg',not a.vis('#player-order'))
    p.click('[data-roster-toggle="Alex"]'); p.click('[data-move-up="1"]'); check('Reihenfolge',a.state()['players']==['Alex','Nico'])
    p.click('#setup-more summary'); p.select_option('#cfg-x01-out','straight'); p.fill('#cfg-legs','2'); p.press('#cfg-legs','Tab')
    check('Kurzfassung','Straight Out, 2 Gewinnlegs' in a.text('#setup-summary'),a.text('#setup-summary')); check('bleibt offen',p.evaluate("document.getElementById('setup-more').open"))
    p.fill('#new-player-name','<b>Zoë</b>'); p.click('#add-player-btn'); check('Name maskiert',p.locator('#player-list b').count()==0 and '<b>Zoë</b>' in a.text('#player-list'))
    p.click('#roster-edit-btn'); check('kein Umschalten im Bearbeiten',p.locator('[data-roster-toggle]').count()==0); check('Handicap-Feld aus',p.locator('[data-start]').count()==0); a.close()
    # Einzelpfeile
    a=App(b,url,state=base_state(mode='501',x01Start='501',inputStyle='darts',legsPerSet=1),w=390,h=844); p=a.p; a.mode('x01'); a.click('#start-match-btn'); g=lambda:a.game()['turnDarts']
    p.click('#darts-keys [data-mult="3"]'); p.click('[data-dart-val="20"]'); check('T20',g()[0]['pts']==60); check('zurück auf Single',p.get_attribute('#darts-keys','data-mult')=='1')
    p.click('#darts-keys [data-mult="2"]'); p.click('#darts-keys .mult-row [data-mult="2"]'); check('Double wieder aus',p.get_attribute('#darts-keys','data-mult')=='1')
    p.click('#darts-keys [data-mult="3"]'); check('Triple Bull gesperrt',p.is_disabled('.bull-row [data-dart-val="25"]')); p.click('#undo-btn'); check('Undo setzt zurück',p.get_attribute('#darts-keys','data-mult')=='1' and not g())
    p.click('[data-dart-mult="1"][data-dart-val="25"]'); p.click('[data-dart-mult="2"][data-dart-val="25"]'); p.click('[data-dart-mult="0"]'); check('25, 50, 0',[d['pts'] for d in g()]==[25,50,0],g())
    p.click('#darts-ok-btn'); n=a.game()['players'][0]['score']; check('426',n==426,n)
    p.click('#match-menu-btn'); check('Menü',a.vis('#match-exit-btn')); p.mouse.click(5,5); check('daneben schließt',not p.evaluate("document.getElementById('match-menu').open"))
    a.click('#new-leg-btn'); check('Leg neu',a.game()['players'][0]['score']==501 and not p.evaluate("document.getElementById('match-menu').open")); p.click('#undo-btn'); check('Leg neu zurücknehmbar',a.game()['players'][0]['score']==426)
    a.click('#match-exit-btn'); check('Rückfrage',a.vis('#leave-match-modal')); check('fehlerfrei',not a.errors,a.errors); a.close()
    a=App(b,url,state=base_state(mode='501',x01Start='501',legsPerSet=1),w=390,h=844); p=a.p; a.mode('x01'); a.click('#start-match-btn')
    for v in(180,45,180,45,101,45): a.enter(v)
    check('Weg genau einmal',p.locator('body').inner_text().count('D20')==1); p.click('[data-num="8"]'); check('nach Eingabe',' dann ' in a.text('#numpad-live-preview'),a.text('#numpad-live-preview')); p.click('#numpad-clear-btn'); p.click('#checkout-bar [data-co="1"]'); p.wait_for_timeout(500)
    check('Fokus Revanche',p.evaluate("document.activeElement.id")=='winner-rematch-btn'); t=a.text('#winner-stats'); check('Nullzeilen weg','140+' not in t and '180' in t,t); p.click('#winner-rematch-btn'); check('Revanche läuft',a.game()['players'][0]['score']==501); a.close(); b.close()
