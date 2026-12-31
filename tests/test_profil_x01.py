from helfer import *
url = serve(8763)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    a = App(b, url, state=base_state(mode='301', x01Start='301', legsPerSet=2))
    a.mode('x01'); a.click('#start-match-btn')
    def co(d): a.click(f'#checkout-bar [data-co="{d}"]')
    # Leg 1 (Nico beginnt)
    a.enter(100); a.enter(60); a.enter(140); a.enter(26); co(2)
    # Leg 2 (Alex beginnt)
    a.enter(180); a.enter(45); co(3)
    # Leg 3 (Nico beginnt)
    a.enter(180); a.enter(100); a.enter(140); a.enter(1); a.enter(81); a.enter(0); co(1)
    check('Match beendet', a.vis('#winner-modal') and a.text('#winner-name') == 'Nico')
    a.click('#winner-ok-btn')
    s = a.state()['stats']
    n, x = s['Nico'], s['Alex']
    want_n = dict(pts=647, darts=21, f9pts=607, f9darts=20, best=180, t180=1, t140=1, t100=1, coTry=4, coHit=2, co=61, legsWon=2, wins=1, matches=1, tracked=1)
    want_x = dict(pts=488, darts=21, f9pts=488, f9darts=21, best=180, t180=1, t140=0, t100=2, coTry=1, coHit=1, co=121, legsWon=1, wins=0, matches=1)
    for name, got, want in (('Nico', n, want_n), ('Alex', x, want_x)):
        diff = {k: (got.get(k), v) for k, v in want.items() if got.get(k) != v}
        check(f'Statistik {name} stimmt', not diff, diff)
    check('Leg-Verlauf Nico', [(h['a'], h['d'], h['w'], h['m']) for h in n['hist']] == [(112.88, 8, 1, '301'), (45, 3, 0, '301'), (90.3, 10, 1, '301')], n['hist'])

    # Profilseite
    a.p.click('#nav-profile-btn')
    check('Profil öffnet', a.vis('#view-profile') and a.p.locator('#profile-players .profile-chip').count() == 4)
    ov = dict(a.p.eval_on_selector_all('#profile-body .stat-tile', 'els => els.map(e => [e.querySelector("dt").textContent, e.querySelector("dd").textContent])'))
    check('Übersicht: Titel', (ov['Ligen'], ov['Turniere'], ov['Matches']) == ('0', '0', '1'), ov)
    X = lambda: a.p.click('.mode-row [data-profile-mode="x01"]')
    X()
    def tiles():
        return dict(a.p.eval_on_selector_all('#profile-body .stat-tile', 'els => els.map(e => [e.querySelector("dt").textContent, e.querySelector("dd").textContent])'))
    t = tiles()
    hero = a.text('#profile-body .stat-hero')
    check('Profil: 3-Dart-Average', hero == '92.4', hero)
    want = {'First 9 Average': ('91.0', '91.1'), 'Höchste Aufnahme': ('180',), 'Checkout-Quote': ('50 %',), 'Höchstes Checkout': ('61',), '180er': ('1',), '140+': ('1',), '100+': ('1',), 'Geworfene Darts': ('21',), 'Legs': ('2',), 'Matches': ('1',)}
    for label, values in want.items():
        check(f'Profil: {label}', t.get(label) in values, t.get(label))
    check('Diagramm: 3 Punkte und Linie', a.p.locator('#avg-chart circle.dot').count() == 4 and a.p.locator('#avg-chart path.series').count() == 1)
    a.p.screenshot(path='bilder/profil_mobil.png', full_page=True)
    box = a.p.locator('#avg-chart svg').bounding_box()
    a.p.locator('#avg-chart svg').scroll_into_view_if_needed(); box = a.p.locator('#avg-chart svg').bounding_box()
    a.p.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    tip = a.text('#avg-chart .chart-tip')
    check('Diagramm: Tooltip beim Überfahren', 'Ø 45.0' in tip and 'Leg 2' in tip and 'verloren' in tip, tip)
    a.p.screenshot(path='bilder/profil_tooltip.png')
    a.p.mouse.move(box['x'] + box['width'] - 2, box['y'] + box['height'] / 2)
    check('Diagramm: Tooltip letztes Leg', 'Leg 3' in a.text('#avg-chart .chart-tip') and 'gewonnen' in a.text('#avg-chart .chart-tip'))
    a.p.mouse.move(5, 5)
    check('Diagramm: Tooltip verschwindet', not a.vis('#avg-chart .chart-tip'))
    a.p.focus('#avg-chart svg'); a.p.keyboard.press('ArrowLeft'); a.p.keyboard.press('ArrowLeft'); a.p.keyboard.press('ArrowLeft')
    check('Diagramm: Pfeiltasten', 'Leg 1' in a.text('#avg-chart .chart-tip') and 'Ø 112.9' in a.text('#avg-chart .chart-tip'), a.text('#avg-chart .chart-tip'))
    a.click('#profile-body details summary')
    check('Diagramm: Tabelle', a.p.locator('#avg-table tr').count() == 4)
    a.click('#profile-players [data-profile="Lisa"]')
    check('Profil ohne Daten', a.text('#profile-body .stat-hero') == '–' and 'noch nicht gespielt' in a.text('#profile-body') and tiles()['Checkout-Quote'] == '–')
    a.click('#profile-back-btn')
    check('Zurück zum Setup', a.vis('#view-setup'))
    a.click('#setup-select summary'); a.click('#stats-table [data-profile="Alex"]')
    check('Name in Übersicht öffnet Profil', a.vis('#view-profile') and a.p.locator('#profile-players [aria-pressed="true"]').inner_text() == 'Alex')
    a.click('#profile-back-btn'); a.mode('x01'); a.click('#start-match-btn'); a.p.set_viewport_size({'width': 900, 'height': 900})
    a.click('#nav-profile-btn'); a.click('#profile-back-btn')
    check('Profil während Match -> zurück zum Match', a.vis('#view-match'))
    check('keine Seitenfehler', not a.errors, a.errors); a.close()

    # Viele Legs, alte Daten, Sonderzeichen im Namen
    evil = '<img src=x onerror=alert(1)> & "Q"'
    s = base_state(koEnabled=True); s['players'] = [evil, 'Alex']; s['roster'] = [evil, 'Alex']
    hist = [{'a': 40 + (i * 7) % 45, 'd': 30, 'w': i % 2, 't': 1767000000000 + i * 3600000, 'm': '501'} for i in range(300)]
    s['stats'] = {evil: {'matches': 130, 'wins': 60, 'tracked': 100, 'pts': 50000, 'darts': 2700, 'f9pts': 1000, 'f9darts': 45, 'hist': hist, 'freq': {}, 'legsWon': 150, 'best': 180, 'co': 120}}
    a = App(b, url, state=s); dialogs = []; a.p.on('dialog', lambda d: (dialogs.append(d.message), d.dismiss()))
    a.click('#nav-profile-btn')
    check('Sonderzeichen: kein HTML ausgeführt', not dialogs and a.p.locator('#view-profile img').count() == 0 and evil in a.text('#profile-players'))
    check('Hinweis auf ältere Matches', '130 ältere Matches lassen' in a.text('#profile-body')); a.p.click('.mode-row [data-profile-mode="x01"]')
    check('50 Legs vorausgewählt, Nummern stimmen', a.p.locator('#profile-body [data-range="50"]').get_attribute('aria-pressed') == 'true' and 'Leg 251' in a.p.locator('#avg-chart svg').text_content() and 'Leg 300' in a.p.locator('#avg-chart svg').text_content())
    a.click('#profile-body [data-range="0"]')
    check('Alle Legs: nur Linie, keine Punktwolke', a.p.locator('#avg-chart circle.dot').count() == 2)
    a.p.screenshot(path='bilder/profil_300.png', full_page=True)
    a.p.set_viewport_size({'width': 1100, 'height': 900}); a.p.wait_for_timeout(200)
    check('Diagramm passt sich der Breite an', a.p.locator('#avg-chart svg').bounding_box()['width'] > 800)
    a.p.screenshot(path='bilder/profil_desktop.png', full_page=True)
    a.p.set_viewport_size({'width': 360, 'height': 740}); a.p.wait_for_timeout(200)
    check('Profil: kein seitliches Scrollen bei 360px', a.p.evaluate('document.documentElement.scrollWidth') <= 360, a.p.evaluate('document.documentElement.scrollWidth'))
    a.click('#profile-back-btn'); a.click('#nav-setup-btn'); a.mode('x01'); a.click('#setup-league-btn')
    check('Sonderzeichen im Turnierbaum', not dialogs and a.p.locator('#view-bracket img').count() == 0 and a.p.locator('#ko-tree select').count() == 2)
    check('keine Seitenfehler (Sonderzeichen)', not a.errors, a.errors); a.close()
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
