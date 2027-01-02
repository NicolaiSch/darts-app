"""Verlauf, Rekorde, Match-Liste und Vergleich mit vielen Matches. Die Sollwerte rechnet matches_bauen.py unabhängig aus."""
import random
from helfer import *
from matches_bauen import match
url = serve(); rnd = random.Random(7); DAY = 86400000; T0 = 1785000000000
many = [match(rnd, ['Nico', 'Kai'], T0 + i * DAY, skill=(45 + i // 5, 55)) for i in range(120)]
fun = [match(rnd, ['Nico', 'Kai', 'Marki'], T0 + i * DAY + 5000, '301', skill=(60, 50, 40)) for i in range(4)]
other = [match(rnd, ['Kai', 'Nico'], T0 + 130 * DAY + i, out='single') for i in range(2)] + [match(rnd, ['Robin', 'Computer'], T0 + 131 * DAY + i) for i in range(3)]
handicap = match(rnd, ['Nico', 'Kai'], T0 + 140 * DAY); handicap[0]['c']['starts'] = [501, 501]
solo = match(rnd, ['Nico'], T0 + 141 * DAY)
sets = match(rnd, ['Nico', 'Kai'], T0 + 142 * DAY, '301', sets=3, legs=2, k='liga')
# Ältere Zeit: nur Werte je Leg
OLD = T0 - 10 * DAY
def old(avgs, won): return [{'a': a, 'd': 18, 'w': w, 't': OLD, 'm': '501', 'f': a + 10, 'b': 140} for a, w in zip(avgs, won)]
everything = many + fun + other + [handicap, solo, sets]
def start(b, extra=(), w=390, h=844, **cfg):
    s = base_state(mode='501', x01Start='501', **cfg); s['players'] = ['Nico', 'Kai']; s['roster'] = ['Nico', 'Kai', 'Marki', 'Robin', 'Pasi']
    s['stats'] = {'Nico': {'matches': 9, 'wins': 4, 'freq': {}, 'best': 180, 'co': 170, 'hist': old([60, 70, 50], [1, 1, 0][::-1])}, 'Kai': {'matches': 9, 'wins': 4, 'freq': {}, 'vs': {'x01|nico': [3, 8]}, 'hist': old([55, 45, 40], [1, 0, 0])}, 'Marki': {'matches': 4, 'freq': {}}, 'Robin': {'matches': 3, 'freq': {}}}
    s['unsaved'] = [{'scope': '', 'm': m} for m, _ in [*everything, *extra]]
    a = App(b, url, state=s, w=w, h=h); a.p.click('#nav-profile-btn'); a.p.click('#profile-players [data-profile="Nico"]'); return a
def pool(list_, name):
    t = {}
    for m, x in list_:
        for k, v in x['t'][name].items(): t[k] = max(t.get(k, 0), v) if k in ('best', 'co') else t.get(k, 0) + v
    return t
avg = lambda t: f"{3 * t['pts'] / t['darts']:.1f}"
f9 = lambda t: f"{3 * t['f9p'] / t['f9d']:.1f}"
with sync_playwright() as pw:
    b = pw.chromium.launch(); a = start(b); p = a.p
    tab = lambda t: p.click(f'[data-profile-tab="{t}"]')
    head = lambda k: p.inner_text(f'[data-trend="{k}"] .trend-head strong')
    check('Werte wie bisher', p.get_attribute('[data-profile-tab="values"]', 'aria-pressed') == 'true' and p.is_visible('.stat-hero'))
    tab('trend')
    nico501 = sorted([x for x in everything if 'Nico' in x[0]['p'] and x[0]['g'] == '501'], key=lambda x: x[0]['e'])
    nico = sorted([x for x in everything if 'Nico' in x[0]['p']], key=lambda x: x[0]['e'])
    for n in (10, 30, 50, 100, 0):
        p.click(f'[data-trend-count="{n}"]')
        part = nico[-n:] if n else nico; t = pool(part, 'Nico')
        full = dict(t)
        if not n: full['pts'] += 1080; full['darts'] += 54; full['f9p'] += 630; full['f9d'] += 27
        check(f'Letzte {n}: Average', head('avg') == avg(full), (head('avg'), avg(full)))
        check(f'Letzte {n}: First 9', head('f9') == f9(full), (head('f9'), f9(full)))
        check(f'Letzte {n}: Checkout-Quote', head('co') == f"{100 * t['coHit'] / t['coTry']:.0f} %", (head('co'), t['coHit'], t['coTry']))
        r = [x for x in part if len(x[0]['p']) > 1]; w = sum(x['won'] == 'Nico' for _, x in r) + (not n); q = f'{100 * w / (len(r) + (not n)):.0f} %'
        check(f'Letzte {n}: Gewinnquote ohne Alleinspiel', head('win') == q, (head('win'), q))
        check(f'Letzte {n}: High Scores', p.eval_on_selector_all('.trend-legend b', 'e=>e.map(x=>+x.textContent)') == [t[k] for k in ('h100', 'h140', 'h171', 'h180')], t)
        check(f'Letzte {n}: höchstens 15 Säulen', p.evaluate("new Set([...document.querySelectorAll('[data-trend=high] svg path')].map(e=>e.getAttribute('d').split(' ')[0])).size") <= 15)
        check(f'Letzte {n}: Zahl der Matches', p.inner_text('#trend-range').startswith(f'{len(part) + (not n)} Matches'), p.inner_text('#trend-range'))
        check(f'Letzte {n}: Hinweis nur mit älterem Match', p.locator('.info-note').count() == (0 if n else 1))
    p.screenshot(path='bilder/verlauf_alle.png', full_page=True)
    p.click('[data-trend-count="30"]'); p.screenshot(path='bilder/verlauf_30.png', full_page=True)
    p.click('[data-trend-start="301"]'); p.click('[data-trend-count="0"]'); only = [x for x in nico if x[0]['g'] == '301']; check('Nur 301', head('avg') == avg(pool(only, 'Nico')), head('avg'))
    rec = lambda: dict(p.eval_on_selector_all('.record-list li', "e=>e.map(x=>[x.querySelector('span').firstChild.textContent,x.querySelector('strong').textContent])"))
    check('Rekorde nur 301', 'Kürzestes Leg 501' not in rec() and rec()['Höchstes Checkout'] == str(pool(only, 'Nico')['co']), rec())
    p.click('[data-trend-start=""]'); R = rec(); t = pool(nico, 'Nico')
    check('Rekord aus älterer Zeit ohne Datum', R['Höchstes Checkout'] == str(max(170, t['co'])) , R)
    best = max((3 * x['t']['Nico']['pts'] / x['t']['Nico']['darts'] for _, x in nico)); check('Bester Match-Average', R['Bester Match-Average'] == f'{best:.1f}', (R, best))
    check('Meiste 180er', R['Meiste 180er in einem Match'] == str(max(x['t']['Nico']['h180'] for _, x in nico)), R)
    run = top = 0
    for m, x in [(None, {'won': 'Nico'}), *nico]:
        if m and len(m['p']) < 2: continue
        run = run + 1 if x['won'] == 'Nico' else 0; top = max(top, run)
    check('Siegesserie', R['Längste Siegesserie'] == f'{top} Matches', (R.get('Längste Siegesserie'), top))
    svg = p.locator('[data-trend="avg"] svg'); svg.scroll_into_view_if_needed(); box = svg.bounding_box(); p.mouse.move(box['x'] + 60, box['y'] + 60)
    tip = p.inner_text('[data-trend="avg"] .chart-tip'); check('Anzeige beim Antippen', 'Dieses Match' in tip and '2026' not in tip and '.26' in tip, tip)
    p.mouse.move(2, 2); svg.focus(); p.keyboard.press('Home'); tip = p.inner_text('[data-trend="avg"] .chart-tip'); check('Pfeiltasten: erstes Match, Schnitt aus einem', 'Schnitt aus 1 Match' in tip and '60.0' in tip, tip)
    svg.evaluate('e=>e.blur()')
    p.locator('.record-list button').first.click(); check('Rekord öffnet das Match', p.is_visible('[data-match-back]') and f'{best:.1f}' in a.text('#profile-body')); p.click('[data-match-back]')
    # Liste
    check('Liste zeigt 20, neueste zuerst', p.locator('[data-open-match]').count() == 20 and '301' in p.locator('[data-open-match]').first.inner_text(), p.locator('[data-open-match]').first.inner_text())
    while p.is_visible('[data-match-more]'): p.click('[data-match-more]')
    check('Alle Matches genau einmal', p.locator('[data-open-match]').count() == len(nico) + 1 == len(set(p.eval_on_selector_all('[data-open-match]', 'e=>e.map(x=>x.dataset.openMatch)'))))
    bad = []
    for m, x in rnd.sample(nico, 12):
        p.click(f'[data-open-match="{m["id"]}"]'); i = m['p'].index('Nico'); t = x['t']['Nico']
        row = dict(p.eval_on_selector_all('.duel-table', f"e=>[...e[0].rows].slice(1).map(r=>[r.cells[0].textContent,r.cells[{i + 1}].textContent])")); res = p.eval_on_selector_all('.result-list strong', 'e=>e.map(x=>+x.textContent)')
        if row['Average'] != avg(t) or row['First 9 Average'] != f9(t) or res != (x['sets'] if m['c']['sets'] > 1 else x['legs']): bad.append((m['id'], row, res, x))
        if p.locator('[data-match-leg]').count() != len(m['l']): bad.append('Legs')
        for k, leg in enumerate(m['l']):
            p.click(f'[data-match-leg="{k}"]')
            for s in range(len(m['p'])):
                left = int(m['g']); want = []
                for v in [v for v in leg['v'] if v[0] == s]: left -= max(0, v[1]); want.append(str(left))
                got = p.eval_on_selector_all('.visit-table tbody tr', f'e=>e.slice(1).map(r=>r.cells[{s + 1}].querySelector("em")?.textContent).filter(Boolean)')
                if got != want: bad.append((m['id'], k, got, want))
        p.click('[data-match-back]')
    check('12 Matches: Ergebnis, Werte und jeder Punktestand stimmen', not bad, bad[:2])
    p.click(f'[data-open-match="{sets[0]["id"]}"]'); txt = a.text('#profile-body'); check('Sets und Wettbewerb', 'S1 L1' in txt and 'Liga' in txt and 'Std' not in txt and sets[0]['id'].upper() in txt); p.click('[data-match-leg="3"]'); p.screenshot(path='bilder/match_sets.png', full_page=True); p.click('[data-match-back]')
    p.click(f'[data-open-match="alt-{OLD}"]'); txt = a.text('#profile-body'); check('Älteres Match: Gegner, Ergebnis und Hinweis', 'Kai' in txt and 'vor der Match-Historie' in txt and p.eval_on_selector_all('.result-list strong', 'e=>e.map(x=>+x.textContent)') in ([2, 1], [1, 2]), txt); p.screenshot(path='bilder/match_alt.png', full_page=True); p.click('[data-match-back]')
    # Vergleich
    tab('versus'); rows = lambda: {r[1]: (r[0], r[2], r[3]) for r in p.eval_on_selector_all('.versus-table > [role=row]:not(.versus-head)', "e=>e.map(x=>[x.children[0].querySelector('strong').firstChild.textContent,x.children[1].textContent,x.children[2].querySelector('strong').firstChild.textContent,[x.children[0].className,x.children[2].className].join('|')])")}
    check('Vergleich wählt Kai und 501 Double Out', p.input_value('#versus-name') == 'Kai' and p.input_value('#versus-key') == '501|straight|double')
    p.click('[data-trend-count="0"]'); V = rows(); tn, tk = pool(many + [solo], 'Nico'), pool(many, 'Kai')
    check('Vergleich: Average ohne Handicap und andere Regeln', V['Average'][:2] == (avg(tn), avg(tk)), (V['Average'], avg(tn), avg(tk))) if 'Average' in V else check('Vergleich', False, V)
    check('Vergleich: First 9, Checkout', V['First 9 Average'][:2] == (f9(tn), f9(tk)) and V['Höchstes Checkout'][:2] == (str(tn['co']), str(tk['co'])), V)
    wins = sum(x['won'] == 'Nico' for _, x in many); check('Vergleich: direkte Begegnungen', V['Direkte Begegnungen'][:2] == (str(wins), str(120 - wins)), V)
    better = 'lead|' if 3 * tn['pts'] / tn['darts'] > 3 * tk['pts'] / tk['darts'] else '|lead'; check('Vergleich: besserer Wert markiert', V['Average'][2] == better, V['Average'])
    p.screenshot(path='bilder/vergleich.png', full_page=True)
    p.select_option('#versus-key', '301|straight|double'); p.select_option('#versus-name', 'Marki'); V = rows(); check('Zu wenige Daten: niemand liegt vorn', all('lead' not in v[2] for k, v in V.items() if k != 'Direkte Begegnungen') and 'erst 4 von 5' in a.text('.versus-table'), V); p.screenshot(path='bilder/vergleich_wenig.png', full_page=True)
    p.select_option('#versus-name', 'Robin'); V = rows(); check('Spiele gegen den Computer zählen nicht zur Quote', V['Gewinnquote'][1] == '–', V)
    p.select_option('#versus-name', 'Pasi'); check('Ohne gemeinsame Daten kein Vergleich', p.locator('.versus-table').count() == 0 and 'nicht fair vergleichen' in a.text('#profile-body'))
    p.click('#profile-players [data-profile="Pasi"]')
    for t in ('trend', 'matches'): tab(t); check(f'Spieler ohne Matches: {t}', 'noch kein Match' in a.text('#profile-body'))
    p.click('#profile-players [data-profile="Robin"]'); tab('trend'); check('Wechsel des Spielers', head('avg') == avg(pool(other[2:], 'Robin')))
    # Sicherung: alles kommt mit, nichts doppelt
    p.click('#settings-btn')
    with p.expect_download() as d: p.click('#export-data-btn')
    data = json.loads(pathlib.Path(d.value.path()).read_text(encoding='utf-8')); check('Sicherung enthält alle Matches', len(data['matches']) == len(everything) and not data['data'].get('unsaved'), len(data['matches']))
    def load(app, d):
        app.p.set_input_files('#import-data-file', {'name': 'x.json', 'mimeType': 'application/json', 'buffer': json.dumps(d).encode()}); app.p.click('#confirm-action-btn'); app.p.wait_for_timeout(600)
    size = lambda app: app.p.evaluate("new Promise(r=>{indexedDB.open('darts_by_nico_matches').onsuccess=e=>{e.target.result.transaction('matches').objectStore('matches').count().onsuccess=x=>r(x.target.result)}})")
    load(a, data); check('Import auf demselben Handy verdoppelt nichts', size(a) == len(everything), size(a))
    c = App(b, url, state=base_state()); evil = dict(data['matches'][0], id='zzzzzzz-zzzzz', p=['<img src=x onerror=alert(1)>', 'Nico']); data['matches'] += [evil, {'v': 1}, None, dict(evil, id='"><b>'), dict(evil, id='zzzzzzz-yyyyy', l=[{'v': [[9, 1]]}]), dict(evil, id='zzzzzzz-xxxxx', l=evil['l'][:1])]
    load(c, data); check('Import auf neuem Handy, Kaputtes bleibt draußen', size(c) == len(everything) + 1, size(c)); c.p.click('#nav-profile-btn'); c.p.click('[data-profile-tab="matches"]'); [c.p.click('[data-match-more]') for _ in range(10) if c.p.is_visible('[data-match-more]')]; check('Fremde Namen bleiben Text', c.p.locator('#profile-body img').count() == 0 and '<img' in c.text('#profile-body')); check('fehlerfrei (Import)', not c.errors, c.errors); c.close()
    p.click('#nav-profile-btn')
    for w, h, theme in ((320, 568, 'light'), (768, 1024, 'dark'), (1280, 800, 'light'), (390, 844, 'light')):
        p.set_viewport_size({'width': w, 'height': h}); p.evaluate("t=>document.documentElement.dataset.theme=t", theme); p.click('#profile-players [data-profile="Nico"]')
        for t in ('trend', 'matches', 'versus'):
            tab(t)
            if t == 'versus': p.select_option('#versus-name', 'Kai')
            if t == 'trend': p.click('[data-trend-count="50"]')
            check(f'{w}px {t}: kein seitliches Scrollen', p.evaluate('document.documentElement.scrollWidth') <= w); p.screenshot(path=f'bilder/neu_{w}_{t}.png', full_page=True)
        tab('matches'); p.click(f'[data-open-match="{sets[0]["id"]}"]'); check(f'{w}px Match: kein seitliches Scrollen', p.evaluate('document.documentElement.scrollWidth') <= w); p.screenshot(path=f'bilder/neu_{w}_match.png', full_page=True)
    check('fehlerfrei', not a.errors, a.errors); b.close()
