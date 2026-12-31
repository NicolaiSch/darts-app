"""Sicherung mit neuen Werten, Gäste in Liga und Turnier, Zurück nach dem Sieg."""
from helfer import *
url = serve()
with sync_playwright() as pw:
    b = pw.chromium.launch()
    a = App(b, url, state=base_state(mode='bulljagd'), w=390, h=844); a.mode('bulljagd'); a.click('#start-match-btn')
    hit = lambda n=3: [a.click('#input-special-panel [data-bull-hit="bull"]') for _ in range(n)]
    hit(); a.p.wait_for_timeout(200); a.click('#winner-undo-btn'); check('Zurück nach dem Sieg: nichts gezählt', a.state()['stats'] == {} and a.game()['players'][0]['score'] == 20)
    hit(1); a.p.wait_for_timeout(200); a.click('#winner-ok-btn'); m = a.state()['stats']['Nico']['modes']['bulljagd']; check('danach genau einmal gezählt', (m['m'], m['w'], m['darts'], m['pts']) == (1, 1, 3, 30), m)
    before = a.state()['stats']
    a.p.click('#settings-btn')
    with a.p.expect_download() as d: a.p.click('#export-data-btn')
    path = str(HIER / 'bilder' / 'sicherung.json'); d.value.save_as(path); a.close()
    a = App(b, url, state=base_state(), w=390, h=844); a.p.click('#settings-btn'); a.p.set_input_files('input[type=file]', path); a.p.wait_for_timeout(500)
    if a.vis('#confirm-action-btn'): a.p.click('#confirm-action-btn')
    a.p.wait_for_timeout(800); check('Sicherung bringt Werte je Modus zurück', a.state()['stats'] == before, a.state()['stats']); check('Sicherung fehlerfrei', not a.errors, a.errors); a.close()
    for kind in ('league', 'ko'):
        s = base_state(mode='501', handicap=True, leagueFormat='single', leagueEnabled=kind == 'league', koEnabled=kind == 'ko', starts={n: 40 for n in ('Nico', 'Gast', 'Tom (Gast)')}); s['players'] = ['Nico', 'Gast', 'Tom (Gast)']; s['roster'] = ['Nico']
        a = App(b, url, state=s, w=390, h=844)
        for _ in range(4):
            if a.vis('#champion-modal'): break
            a.p.evaluate("document.querySelector('#nav-setup-btn').click()"); 
            if not a.vis('#start-match-btn'): a.mode('x01')
            a.click('#start-match-btn'); a.p.wait_for_timeout(100); a.click('#checkout-bar [data-co="1"]'); a.p.wait_for_timeout(200); a.click('#winner-ok-btn'); a.p.wait_for_timeout(200)
        check(f'{kind}: mit Gästen bis zur Siegerehrung', a.vis('#champion-modal')); st = a.state()['stats']; check(f'{kind}: nur Nico in der Statistik', set(st) <= {'Nico'}, list(st)); check(f'{kind}: fehlerfrei', not a.errors, a.errors); a.close()
    b.close()
