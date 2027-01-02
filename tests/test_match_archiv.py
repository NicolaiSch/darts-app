"""Spielt jeden Modus mit zufälligen Eingaben, auch mit „Zurück“, Neuladen und abgebrochenen Legs,
und vergleicht das aus den Aufnahmen nachgerechnete Match mit dem, was die App live gezählt hat."""
import random, sys
from helfer import *
url = serve()
NAMES = 'replayMatch allMatches cleanMatch loadMatches keepMatch flushMatches entriesOf commitResult matchesWaiting'
MODES = ['301', 'cricket', 'chaos', 'challenger', 'killer', 'elim', 'halfit', 'atc', 'shanghai', 'catch40', 'bulljagd']
LAST = '''() => { const m = T.allMatches().at(-1); if (!m) return null; const r = T.replayMatch(m);
    return { m, n: T.allMatches().length, winner: r.winner, legsWon: r.legsWon, sets: r.sets, total: r.total, legs: r.legs.map(l => ({ winner: l.winner, score: l.score, tally: l.tally, visits: l.visits.length })), clean: JSON.stringify(T.cleanMatch(JSON.parse(JSON.stringify(m)))) === JSON.stringify(m) }; }'''
SCORE = {'killer': 'lives', 'challenger': 'penalties', 'atc': 'atcTarget'}

def new_app(b, s, **k):
    a = App(b, url, w=390, h=844, **k); open_up(a.ctx, NAMES)
    a.p.evaluate('([k, v]) => localStorage.setItem(k, v)', [KEY, json.dumps(s)]); a.p.reload(); return a

def darts_turn(a, rnd):
    """X01 mit einzelnen Pfeilen, mit Bust, Wechsel der Eingabe und unvollständigen Aufnahmen."""
    p, g = a.p, a.game()
    if rnd.random() < .05 and p.is_enabled('#undo-btn'): return p.click('#undo-btn')
    if rnd.random() < .04: return p.click('#input-toggle-btn')
    if g['cfg']['inputStyle'] == 'numpad': return turn(a, rnd)
    if a.vis('#checkout-bar [data-co]') and rnd.random() < .4: return p.locator('#checkout-bar [data-co]').last.click()
    if len(g['turnDarts']) >= 3 or (g['turnDarts'] and rnd.random() < .08): return a.click('#darts-ok-btn')
    left = g['players'][g['activeIdx']]['score']
    if left <= 40 and left % 2 == 0 and rnd.random() < .5: return a.click(f'[data-dart-mult="2"][data-dart-val="{left // 2}"]')
    m, v = rnd.choice([(3, 20), (3, 19), (1, 20), (2, 16), (1, 5), (2, 20)])
    return a.click(f'[data-dart-mult="{m}"][data-dart-val="{v}"]') if m > 1 else a.click(f'#darts-keys [data-dart-val="{v}"]')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    cases = [(m, i, n, {}) for m in MODES for i, n in enumerate((['Nico', 'Kai'], ['Nico', 'Tom (Gast)', 'Kai']))]
    cases += [('301', i, n, c) for i, n, c in ((10, ['Nico', 'Kai'], dict(inputStyle='darts')), (11, ['Nico', 'Kai'], dict(inputStyle='darts', x01In='double')), (12, ['Kai', 'Nico'], dict(inputStyle='darts', x01Out='single')),
              (13, ['Nico', 'Kai'], dict(setsToWin=2, legsPerSet=2)), (14, ['Nico', 'Kai'], dict(handicap=True, starts={'Nico': 401, 'Kai': 201})), (15, ['Nico'], dict(inputStyle='darts')), (16, ['Nico', 'Kai'], dict(x01In='double')))]
    only = sys.argv[1:]
    for mode, seed, names, cfg in cases:
        if only and mode not in only: continue
        rnd = random.Random(f'archiv{mode}{seed}')
        s = base_state(**({'mode': mode, 'x01Start': '301', 'legsPerSet': 2, 'sub26': False} | cfg)); s['players'] = names; s['roster'] = ['Nico', 'Kai']
        a = new_app(b, s); a.mode('x01' if mode in X01 else mode); a.click('#start-match-btn')
        steps = 0
        while not a.vis('#winner-modal') and steps < 1500 and not a.errors:
            (darts_turn if cfg.get('inputStyle') == 'darts' else turn)(a, rnd); steps += 1
            if steps == 15: a.p.reload()
            if steps == 25 and not a.vis('#winner-modal'): a.click('#new-leg-btn')
            if steps == 30 and not a.vis('#winner-modal'): a.click('#new-leg-btn'); a.p.click('#undo-btn')
        tag = f'{mode}/{seed}'
        check(f'{tag}: fertig gespielt', a.vis('#winner-modal'), (steps, a.errors))
        if not a.vis('#winner-modal'): a.close(); continue
        # Ende zurücknehmen und noch einmal beenden darf nichts verdoppeln
        g = a.game(); a.p.wait_for_timeout(60); a.click('#winner-ok-btn'); a.p.wait_for_timeout(150)
        r = a.p.evaluate(LAST); st = a.state()['stats']; key = 'x01' if mode in X01 else mode
        bad = []
        if r['m']['id'] != g['id'] or r['n'] != 1: bad.append(('Anzahl', r['n']))
        if not r['clean']: bad.append('Prüfung lehnt das Match ab')
        if g['players'][r['winner']]['name'] != g['winner']: bad.append(('Sieger', r['winner'], g['winner']))
        if [l for l in r['legsWon']] != [g['matchLegs'].get(p['name'], 0) for p in g['players']] and len(names) < 3: bad.append(('Legs', r['legsWon'], g['matchLegs']))
        if r['sets'] != [p['sets'] for p in g['players']]: bad.append('Sets')
        final = [p[SCORE.get(mode, 'score')] for p in g['players']]
        if r['legs'][-1]['score'] != final: bad.append(('Endstand', r['legs'][-1]['score'], final))
        if 'Tom' in json.dumps(r['m']) or ('Gast' in json.dumps(r['m'])) != ('Tom (Gast)' in names): bad.append('Gastname')
        for i, p in enumerate(g['players']):
            if 'Gast' in p['name']: continue
            t, want, x = r['total'][i], st[p['name']], st[p['name']]['modes'][key]
            if key == 'x01':
                for k in ('pts', 'darts', 'f9pts', 'f9darts', 'coTry', 'coHit', 'best'):
                    if t[k] != want.get(k, 0): bad.append((p['name'], k, t[k], want.get(k)))
                if t['co'] != want.get('co', 0) or t['bust'] != x.get('bust', 0) or t['turns'] != x['turns']: bad.append((p['name'], 'Checkout, Bust, Aufnahmen', t, want))
                if (t['h180'], t['h171'] + t['h140'], t['h100']) != (want.get('t180', 0), want.get('t140', 0), want.get('t100', 0)): bad.append((p['name'], 'High Scores'))
                if t['bl'] != want.get('bl301', 0): bad.append((p['name'], 'bestes Leg', t['bl'], want.get('bl301')))
            else:
                for k, v in (('darts', x.get('darts', 0)), ('turns', x.get('turns', 0))):
                    if t[k] != v: bad.append((p['name'], k, t[k], v))
                points = {'cricket': 'marks'}.get(mode, 'pts')
                if mode != 'killer' and t[points] != x.get('pts', 0): bad.append((p['name'], points, t[points], x.get('pts')))
                if mode == 'challenger' and t['pen'] != x.get('pen', 0): bad.append('Strafpunkte')
                if mode == 'killer' and t['hits'] != x.get('hit', 0): bad.append('Leben')
                if mode not in ('killer', 'chaos', 'catch40') and t['best'] != x.get('maxTurn', 0): bad.append((p['name'], 'beste Aufnahme', t['best'], x.get('maxTurn')))
            if [l['tally'][i]['darts'] for l in r['legs'] if l['tally'][i]['darts']] != [h['d'] for h in want['hist']]: bad.append((p['name'], 'Darts je Leg'))
            if {h['t'] for h in want['hist']} != {r['m']['e']}: bad.append('Zeit')
        check(f'{tag}: nachgerechnet wie gezählt', not bad, bad[:4])
        check(f'{tag}: klein gespeichert', len(json.dumps(r['m'], separators=(',', ':'))) < 250 + 24 * sum(l['visits'] for l in r['legs']), len(json.dumps(r['m'])))
        a.p.reload(); a.p.click('#nav-profile-btn'); a.p.click('#profile-players [data-profile="Nico"]'); a.p.click('[data-profile-tab="matches"]'); a.p.wait_for_selector('[data-open-match]')
        check(f'{tag}: nach Neustart da, im Spielstand nichts übrig', a.p.locator('[data-open-match]').count() == 1 and not a.state().get('unsaved'))
        a.p.click('[data-open-match]'); text = a.text('#profile-body')
        for i in range(a.p.locator('[data-match-leg]').count()): a.p.click(f'[data-match-leg="{i}"]'); text += a.text('#leg-card')
        check(f'{tag}: Ansicht ohne Lücken', r['m']['id'].upper() in text and not any(x in text for x in ('NaN', 'undefined', 'Infinity', 'null')), text[:300])
        check(f'{tag}: kein seitliches Scrollen', a.p.evaluate('document.documentElement.scrollWidth') <= 390)
        if seed in (0, 1, 13): a.p.screenshot(path=f'bilder/match_{mode}_{seed}.png', full_page=True)
        check(f'{tag}: fehlerfrei', not a.errors, a.errors); a.close()
    b.close()
