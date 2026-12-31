from helfer import *
url = serve(8761)
with sync_playwright() as pw:
    b = pw.chromium.launch()

    # Start und Version
    a = App(b, url)
    check(f'Version {VERSION} sichtbar', f'v{VERSION}' in a.text('header'))
    # Punkt 1
    a.mode('x01'); a.click('#start-match-btn'); a.p.set_viewport_size({'width': 900, 'height': 900})
    a.click('#nav-rules-btn'); a.click('#rules-back-btn')
    check('1: Regeln -> Zurück fragt nach', a.vis('#leave-match-modal'))
    a.click('#cancel-leave-btn')
    check('1: Abbrechen behält Match', a.game() is not None and a.vis('#view-rules'))
    a.click('#nav-profile-btn'); a.click('#nav-setup-btn')
    check('1: Setup aus Profil fragt nach', a.vis('#leave-match-modal'))
    a.click('#confirm-leave-btn')
    check('1: Verlassen beendet Match', a.game() is None and a.vis('#view-setup'))
    a.click('#nav-rules-btn'); a.click('#rules-back-btn')
    check('1: ohne Match keine Rückfrage', not a.vis('#leave-match-modal') and a.vis('#view-setup'))

    # Punkt 8
    a.mode('x01')
    a.p.fill('#new-player-name', 'Berta'); a.p.press('#new-player-name', 'Enter')
    check('8: Enter fügt Spieler hinzu', 'Berta' in a.state()['players'])
    a.p.fill('#new-player-name', 'computer'); a.p.press('#new-player-name', 'Enter')
    check('8: Name Computer reserviert', 'computer' not in a.state()['players'])
    # Punkt 9
    a.click('[data-roster-delete="Robin"]')
    check('9: Löschen fragt nach', a.vis('#confirm-action-modal'))
    a.click('#cancel-confirm-action-btn')
    check('9: Abbrechen behält Spieler', 'Robin' in a.state()['roster'])
    a.click('[data-roster-delete="Robin"]'); a.click('#confirm-action-btn')
    check('9: Bestätigen löscht', 'Robin' not in a.state()['roster'])
    # Punkt 10
    for field, key in (('#cfg-legs', 'legsPerSet'), ('#cfg-sets', 'setsToWin')):
        for typed, want in (('0', 1), ('999', 15), ('-4', 1), ('', 1), ('5', 5)):
            a.p.fill(field, typed); a.p.dispatch_event(field, 'change')
            check(f'10: {key} "{typed}" -> {want}', a.state()['cfg'][key] == want and a.p.input_value(field) == str(want), a.p.input_value(field))
    a.close()
    s = base_state(legsPerSet=999, setsToWin=0)
    a = App(b, url, state=s); a.mode('x01')
    check('10: gespeicherte 999/0 werden begrenzt', a.p.input_value('#cfg-legs') == '15' and a.p.input_value('#cfg-sets') == '1')
    a.close()

    # Punkt 4
    s = base_state(mode='killer', killerNumbers={'Nico': 7, 'Alex': 7, 'Berta': 1}); s['players'] = ['Nico', 'Alex', 'Berta', 'Carl']
    a = App(b, url, state=s); a.mode('killer')
    nums = [a.p.input_value(f'[data-killer-player="{n}"]') for n in s['players']]
    check('4: Setup vergibt eindeutige Zahlen', len(set(nums)) == 4 and nums[0] == '7' and nums[2] == '1', nums)
    a.p.fill('[data-killer-player="Alex"]', '7'); a.p.dispatch_event('[data-killer-player="Alex"]', 'change')
    check('4: belegte Zahl wird abgelehnt', a.p.input_value('[data-killer-player="Alex"]') == nums[1] and 'gehört schon' in a.text('#toast-banner'))
    a.p.fill('[data-killer-player="Alex"]', '20'); a.p.dispatch_event('[data-killer-player="Alex"]', 'change')
    check('4: freie Zahl geht', a.state()['cfg']['killerNumbers']['Alex'] == 20)
    a.click('#start-match-btn')
    g = a.game(); ks = [p['killerNum'] for p in g['players']]
    check('4: im Spiel eindeutig', len(set(ks)) == 4, ks)
    # Punkt 6
    card = a.p.locator('#scoreboard-grid > div').first
    check('6: Herzen statt 0', card.locator('.score-lives').inner_text().count('♥') == 3 and 'Erst D' in card.inner_text() and 'Aktiv' not in card.inner_text(), card.inner_text())
    a.click('#input-special-panel [data-killer="activate"]')
    check('6: nach Aktivierung Killer', 'Killer · D' in a.p.locator('#scoreboard-grid > div.player-active').inner_text())
    a.click('#input-special-panel [data-killer="self"]')
    check('6: verlorenes Leben ausgegraut', a.p.locator('#scoreboard-grid > div.player-active .score-lives .lost').count() == 1)
    a.p.screenshot(path='bilder/killer.png')
    a.close()

    # Punkt 5
    a = App(b, url, state=base_state(mode='halfit'))
    a.mode('halfit'); a.click('#start-match-btn')
    for _ in range(4): a.special_ok()
    def typed(v):
        a.click('#input-special-panel [data-num-clear]')
        for d in str(v): a.click(f'#input-special-panel [data-num="{d}"]')
    def shown(): return a.text('#input-special-panel .numpad-value')
    typed(7); check('5: Anzeige', shown() == '7')
    a.click('#input-special-panel [data-num-clear]'); check('5: C löscht wieder', shown() == '0', shown())
    for v in (7, 1, 142, 148, 151, 180):
        typed(v); before = a.game()['players'][0]['score']; a.click('#input-special-panel [data-halfit-numpad-ok]')
        g = a.game(); check(f'5: Double lehnt {v} ab', g['activeIdx'] == 0 and g['players'][0]['score'] == before)
    typed(150); a.click('#input-special-panel [data-halfit-numpad-ok]')
    check('5: Double 150 gültig', a.game()['players'][0]['score'] == 10 + 150, a.game()['players'][0]['score'])
    typed(52); a.click('#input-special-panel [data-halfit-numpad-ok]')
    check('5: Double 52 gültig', a.game()['players'][1]['score'] == 10 + 52, a.game()['players'][1]['score'])
    for _ in range(4): a.special_ok()     # Runden 4 und 5
    for v in (4, 50, 179):
        typed(v); a.click('#input-special-panel [data-halfit-numpad-ok]'); g = a.game()
        check(f'5: Triple lehnt {v} ab', g['activeIdx'] == 0 and g['round'] == 6, g['round'])
    typed(180); a.click('#input-special-panel [data-halfit-numpad-ok]')
    check('5: Triple 180 gültig', a.game()['activeIdx'] == 1)
    check('5: keine Seitenfehler', not a.errors, a.errors); a.close()

    # Punkt 3: Shanghai-Stechen mit 3 Spielern, zwei führen
    s = base_state(mode='shanghai'); s['players'] = ['A', 'B', 'C']
    a = App(b, url, state=s); a.mode('shanghai'); a.click('#start-match-btn')
    for rnd in range(1, 8):
        for i in range(3):
            if rnd == 1 and i in (0, 1): a.click('#input-special-panel [data-shanghai="1"]')
            a.special_ok()
    g = a.game()
    check('3: Shanghai Gleichstand -> Stechen', g['tiebreak'] == [0, 1] and g['activeIdx'] == 0 and g['round'] == 8 and not g['finished'], (g.get('tiebreak'), g['round']))
    check('3: Anzeige Stechen', 'Stechen' in a.text('#match-round-badge') and 'Ziel: 8' in a.text('#input-special-panel'))
    check('3: Dritter ausgegraut', 'opacity-50' in a.p.locator('#scoreboard-grid > div').nth(2).get_attribute('class'))
    a.p.screenshot(path='bilder/stechen.png')
    a.special_ok(); check('3: Dritter wird übersprungen (1)', a.game()['activeIdx'] == 1)
    a.special_ok(); g = a.game()
    check('3: nochmals gleich -> nächste Stechrunde', g['activeIdx'] == 0 and g['round'] == 9 and g['tiebreak'] == [0, 1], g['round'])
    a.special_ok(); a.click('#input-special-panel [data-shanghai="2"]'); a.special_ok()
    check('3: Stechen entscheidet für B', a.vis('#winner-modal') and a.text('#winner-name') == 'B', a.vis('#winner-modal'))
    a.click('#winner-undo-btn'); g = a.game()
    check('3: Undo nach Stechen', not g['finished'] and g['tiebreak'] == [0, 1] and g['activeIdx'] == 1)
    check('3: keine Seitenfehler', not a.errors, a.errors); a.close()

    # Half-It: alle daneben -> Stechen auf Bull, Mehrfach-Legs setzen zurück
    a = App(b, url, state=base_state(mode='halfit', legsPerSet=2))
    a.mode('halfit'); a.click('#start-match-btn')
    for rnd in range(1, 8):
        for i in range(2):
            if rnd in (3, 6): a.click('#input-special-panel [data-halfit-numpad-ok]')
            else: a.special_ok()
    g = a.game()
    check('3: Half-It Stechen auf Bull', g['tiebreak'] == [0, 1] and 'Ziel: BULL' in a.text('#input-special-panel') and 'Stechen' in a.text('#input-special-panel'))
    a.click('#input-special-panel [data-halfit-hits="1"]'); a.special_ok(); a.special_ok()
    g = a.game()
    check('3: Sieger nach Stechen, neues Leg ohne Stechen', g['players'][0]['legs'] == 1 and g['tiebreak'] is None and g['round'] == 1, (g['players'][0]['legs'], g['tiebreak']))
    check('3: keine Seitenfehler', not a.errors, a.errors); a.close()

    # Catch 40
    s = base_state(mode='catch40')
    a = App(b, url, state=s); a.mode('catch40'); a.click('#start-match-btn')
    for stage in range(40):
        for i in range(2):
            a.click('#input-special-panel [data-catch-darts="3"]')
            if not (stage == 39 and i == 1): a.special_ok()
    g = a.game()
    check('3: Catch 40 Gleichstand -> Stechen ab 101', g['tiebreak'] == [0, 1] and 'Ziel: 101' in a.text('#input-special-panel') and g['activeIdx'] == 0, (g.get('tiebreak'), a.text('#input-special-panel')[:60]))
    a.click('#input-special-panel [data-catch-darts="3"]'); a.special_ok()
    a.click('#input-special-panel [data-catch-darts="0"]')
    check('3: Catch 40 Stechen entschieden', a.vis('#winner-modal') and a.text('#winner-name') == 'Nico')
    check('3: keine Seitenfehler', not a.errors, a.errors); a.close()

    # Punkt 11
    a = App(b, url, state=base_state(legsPerSet=3, mode='501'))
    a.mode('x01'); a.click('#start-match-btn')
    a.enter(60); a.enter(45)
    a.click('#new-leg-btn'); g = a.game()
    check('11: erstes Leg abgebrochen -> Set-Ø leer', all(p['setDarts'] == 0 and p['setPoints'] == 0 and not p.get('st') for p in g['players']), [(p['setPoints'], p['setDarts'], p.get('st')) for p in g['players']])
    for v in (180, 26, 180, 26): a.enter(v)
    a.p.locator('#checkout-bar [data-co]').last.click()      # Nico beendet Leg 1
    g = a.game(); ref = [(p['setPoints'], p['setDarts'], p['st']['pts'], p['st']['darts']) for p in g['players']]
    a.enter(140); a.enter(100); a.click('#new-leg-btn'); g = a.game()
    now = [(p['setPoints'], p['setDarts'], p['st']['pts'], p['st']['darts']) for p in g['players']]
    check('11: Abbruch in Leg 2 stellt Stand von Legbeginn her', now == ref, (ref, now))
    a.click('#undo-btn'); g = a.game()
    check('11: Undo holt abgebrochenes Leg zurück', [p['legDarts'] for p in g['players']] == [3, 3])
    check('11: keine Seitenfehler', not a.errors, a.errors); a.close()
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
