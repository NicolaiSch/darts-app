from helfer import *
url = serve(8762)
with sync_playwright() as pw:
    b = pw.chromium.launch()

    # Punkte 7 und 12: Liga mit Computergegner
    s = base_state(mode='301', x01Start='301', bot='40', handicap=True, starts={'Nico': 40, 'Alex': 40})
    a = App(b, url, state=s); a.mode('x01')
    check('7: Hinweis Computer spielt mit', 'Computer' in a.text('#bot-hint'))
    a.p.select_option('#cfg-tournament', 'league')
    st = a.state()
    check('7: Computer im Spielplan', sorted(st['leagueSchedule']['players']) == ['Alex', 'Computer', 'Nico'] and len(st['leagueSchedule']['fixtures']) == 6, st['leagueSchedule']['players'])
    a.p.select_option('#cfg-bot', '0'); a.click('#setup-league-btn'); a.click('#nav-setup-btn'); a.mode('x01')
    check('7: ohne Computer neu geplant (noch keine Ergebnisse)', len(a.state()['leagueSchedule']['fixtures']) == 2 and list(a.state()['league']) == ['Nico', 'Alex'], a.state()['league'])
    a.p.select_option('#cfg-bot', '40'); a.click('#setup-league-btn'); a.click('#nav-setup-btn'); a.mode('x01')
    check('7: mit Computer wieder 6 Spiele', len(a.state()['leagueSchedule']['fixtures']) == 6)
    played_bot = 0
    for n in range(6):
        a.click('#start-match-btn') if a.vis('#start-match-btn') else a.p.locator('#league-fixtures-list [data-start-fixture]:has-text("Starten")').first.click()
        g = a.game()
        bots = [p['name'] for p in g['players'] if p.get('bot')]
        if 'Computer' in [p['name'] for p in g['players']]:
            played_bot += 1
            check(f'7: Spiel {n+1} Computer gesteuert', bots == ['Computer'], bots)
        check(f'7: Spiel {n+1} endet', play_x01_leg(a))
        a.click('#winner-ok-btn')
    check('7: Computer spielt 4 von 6 Spielen', played_bot == 4, played_bot)
    check('12: Meisterehrung', a.vis('#champion-modal') and a.text('#champion-label').lower() == 'liga-sieger')
    st = a.state()
    check('7: keine Statistik für Computer', 'Computer' not in st['stats'])
    champs = st['leagueSchedule'].get('titled')
    check('Titel: Liga-Sieg gezählt', champs is not None and all(st['stats'][n].get('leagues') == 1 for n in champs), (champs, st['stats']))
    check('Legs/Matches gezählt', sum(st['stats'][n]['legsWon'] for n in ('Nico', 'Alex')) == sum(st['stats'][n]['wins'] for n in ('Nico', 'Alex')))
    a.click('#champion-ok-btn')
    a.p.select_option('#cfg-tournament', 'league') if a.vis('#cfg-tournament') else (a.mode('x01'), a.p.select_option('#cfg-tournament', 'league'))
    a.click('#start-match-btn')
    check('12: Neue Saison wird angeboten', a.vis('#confirm-action-modal') and 'Neue Saison' in a.text('#confirm-action-title'))
    a.click('#cancel-confirm-action-btn')
    check('12: Hinweis in der Liga-Ansicht', a.vis('#league-season-done') and 'Meister' in a.text('#league-season-text'))
    a.p.screenshot(path='bilder/liga_ende.png', full_page=True)
    # Nochmal nach Saisonende: Titel nicht doppelt zählen
    before = {n: a.state()['stats'][n].get('leagues', 0) for n in ('Nico', 'Alex')}
    a.p.locator('#league-fixtures-list [data-start-fixture]').first.click()
    play_x01_leg(a); a.click('#winner-ok-btn')
    if a.vis('#champion-modal'):
        st = a.state(); titled = st['leagueSchedule']['titled']
        total = {n: st['stats'][n].get('leagues', 0) for n in ('Nico', 'Alex')}
        check('Titel: Wiederholung zählt nicht doppelt', all(total[n] == (1 if n in titled else 0) for n in total), (before, total, titled))
        a.click('#champion-ok-btn'); a.mode('x01'); a.p.select_option('#cfg-tournament', 'league'); a.click('#setup-league-btn')
    a.click('#new-season-btn'); a.click('#confirm-action-btn')
    st = a.state()
    check('12: Neue Saison leert Tabelle', all(r['played'] == 0 for r in st['league'].values()) and not any(f['completed'] for f in st['leagueSchedule']['fixtures']) and not a.vis('#league-season-done'))
    check('12: Titel bleiben erhalten', sum(st['stats'][n].get('leagues', 0) for n in ('Nico', 'Alex')) >= 1 or champs == [])
    check('7: keine Seitenfehler', not a.errors, a.errors); a.close()

    # K.-o.-Turnier mit 5 Spielern
    s = base_state(mode='301', x01Start='301', handicap=True, starts={n: 40 for n in ['A', 'B', 'C', 'D', 'E']})
    s['players'] = ['A', 'B', 'C', 'D', 'E']; s['roster'] = s['players']
    a = App(b, url, state=s, w=1100, h=900); a.mode('x01')
    a.p.select_option('#cfg-tournament', 'ko')
    ko = a.state()['ko']
    check('KO: 8er-Baum mit 3 Freilosen', len(ko['slots']) == 8 and ko['slots'].count(None) == 3 and sorted(x for x in ko['slots'] if x) == ['A', 'B', 'C', 'D', 'E'], ko['slots'])
    check('KO: Button heißt Turnierbaum', a.text('#setup-league-btn') == 'Turnierbaum anzeigen' and a.vis('#nav-bracket-btn') and not a.vis('#nav-league-btn'))
    a.click('#setup-league-btn')
    a.click('#ko-order-btn')
    ko = a.state()['ko']
    check('KO: Wie Spielerliste', ko['slots'] == ['A', None, 'B', 'C', 'D', None, 'E', None], ko['slots'])
    a.p.select_option('#ko-tree [data-ko-slot="0"]', 'C')
    ko = a.state()['ko']
    check('KO: Plätze tauschen', ko['slots'] == ['C', None, 'B', 'A', 'D', None, 'E', None], ko['slots'])
    a.p.screenshot(path='bilder/ko_start.png', full_page=True)
    check('KO: Freilose stehen im Halbfinale', 'D' in a.p.locator('#ko-tree .ko-round').nth(1).inner_text() and 'C' in a.p.locator('#ko-tree .ko-round').nth(1).inner_text())
    a.click('#nav-setup-btn'); a.mode('x01'); a.click('#start-match-btn')
    g = a.game()
    check('KO: Match Starten spielt erste offene Paarung', [p['name'] for p in g['players']] == ['B', 'A'] and g['ko'] == [0, 1], g.get('ko'))
    play_x01_leg(a)
    check('KO: keine Revanche, Rundenname', not a.vis('#winner-rematch-btn') and 'Viertelfinale' in a.text('#winner-subtitle'))
    a.click('#winner-ok-btn')
    check('KO: danach Turnierbaum', a.vis('#view-bracket') and not a.vis('#ko-tree select'))
    check('KO: Nochmal möglich solange Folgematch offen', a.p.locator('#ko-tree .ko-again').count() == 1)
    a.p.locator('#ko-tree .ko-again').first.click(); play_x01_leg(a); a.click('#winner-ok-btn')
    n = 0
    while a.vis('#view-bracket') and a.p.locator('#ko-tree .ko-start').count() and n < 5:
        a.p.locator('#ko-tree .ko-start').first.click(); play_x01_leg(a); a.click('#winner-ok-btn'); n += 1
    check('KO: 3 weitere Matches bis zum Sieger', n == 3, n)
    st = a.state()
    champ = st['ko']['titled'][0]
    check('KO: Siegerfenster', a.vis('#champion-modal') and a.text('#champion-name') == champ and 'Turniersieger' in a.text('#champion-label').title().replace('Sieger', 'sieger'), a.text('#champion-label'))
    check('KO: Turniersieg gezählt', st['stats'][champ].get('cups') == 1 and sum(v.get('cups', 0) for v in st['stats'].values()) == 1)
    a.p.screenshot(path='bilder/ko_champion.png')
    a.click('#champion-ok-btn')
    check('KO: danach Startbildschirm, Turniermodus aus', a.vis('#setup-select') and not a.state()['cfg']['koEnabled'])
    a.mode('x01'); a.p.select_option('#cfg-tournament', 'ko'); a.click('#setup-league-btn')
    check('KO: fertiges Turnier wird angezeigt', a.vis('#ko-champion') and champ in a.text('#ko-champion') and a.p.locator('#ko-tree .ko-again').count() >= 1)
    a.p.screenshot(path='bilder/ko_fertig.png', full_page=True)
    a.p.set_viewport_size({'width': 390, 'height': 844}); a.p.screenshot(path='bilder/ko_mobil.png', full_page=True)
    check('KO: kein seitliches Scrollen der Seite (mobil)', a.p.evaluate('document.documentElement.scrollWidth') <= 390, a.p.evaluate('document.documentElement.scrollWidth'))
    a.click('#ko-random-btn')
    check('KO: neues Turnier fragt nach', a.vis('#confirm-action-modal') and 'Neues Turnier' in a.text('#confirm-action-title'))
    a.click('#confirm-action-btn')
    check('KO: neu ausgelost', a.state()['ko']['results'] == {} and a.p.locator('#ko-tree select').count() == 5)
    check('KO: keine Seitenfehler', not a.errors, a.errors); a.close()

    # K.-o. mit Computer, 2 Menschen -> 4er-Baum; Spielerwechsel sperrt laufendes Turnier
    s = base_state(mode='301', x01Start='301', bot='80', koEnabled=True, handicap=True, starts={'Nico': 40, 'Alex': 40})
    a = App(b, url, state=s); a.mode('x01'); a.click('#start-match-btn')
    for n in range(3):
        g = a.game()
        if not g: a.click('#ko-tree .ko-start')
        if a.game() and any(p['name'] == 'Computer' for p in a.game()['players']):
            check('KO: Computer gesteuert', [p['name'] for p in a.game()['players'] if p.get('bot')] == ['Computer'])
        play_x01_leg(a); a.click('#winner-ok-btn')
        if a.vis('#champion-modal'): break
    check('KO: Turnier mit Computer endet', a.vis('#champion-modal') and 'Computer' not in a.state()['stats'])
    check('KO: keine Seitenfehler (Computer)', not a.errors, a.errors); a.close()

    # Sicherung: Export und Import enthalten Turnier und Statistik
    s = base_state(koEnabled=True)
    s['ko'] = {'slots': ['Nico', 'Alex'], 'results': {'0-0': {'winner': 'Nico', 'score': [1, 0]}}, 'titled': ['Nico']}
    s['stats'] = {'Nico': {'matches': 3, 'wins': 2, 'cups': 1, 'pts': 900, 'darts': 45, 'hist': [{'a': 60, 'd': 25, 'w': 1, 't': 1, 'm': '501'}], 'freq': {}}}
    a = App(b, url, state=s, accept_downloads=True)
    with a.p.expect_download() as dl: (a.click('#settings-btn'), a.click('#export-data-btn'))
    path = dl.value.path(); payload = json.load(open(path))
    check('Sicherung enthält Turnier und Statistik', payload['data']['ko']['titled'] == ['Nico'] and payload['data']['stats']['Nico']['cups'] == 1)
    a.p.evaluate('localStorage.clear()'); a.p.reload()
    a.p.set_input_files('#import-data-file', path); a.click('#confirm-action-btn')
    st = a.state()
    check('Import stellt beides wieder her', st['ko']['results']['0-0']['winner'] == 'Nico' and st['stats']['Nico']['hist'][0]['a'] == 60 and st['cfg']['koEnabled'])
    payload['data']['ko'] = {'slots': 'kaputt'}; payload['data']['stats'] = []
    pathlib.Path('bad.json').write_text(json.dumps(payload))
    a.p.set_input_files('#import-data-file', 'bad.json'); a.click('#confirm-action-btn')
    st = a.state()
    check('Import: kaputte Turnierdaten werden verworfen', st['ko'] == {'slots': [], 'results': {}} and st['stats'] == {})
    check('Sicherung: keine Seitenfehler', not a.errors, a.errors); a.close()
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
