"""Spielt jeden Modus mit zufälligen Eingaben bis zum Sieg und rechnet danach die Statistik nach."""
import random
from helfer import *
url = serve()
MODES = ['301', 'cricket', 'chaos', 'challenger', 'killer', 'elim', 'halfit', 'atc', 'shanghai', 'catch40', 'bulljagd']
SPECIAL = '''hit => [...document.querySelectorAll('#input-special-panel button')].filter(b => !b.disabled && !b.matches('[data-num], [data-num-clear], [data-special-ok], .cricket-dead button'))
    .map(b => { b.dataset.t = Math.random().toString(36).slice(2); return b.dataset.t; })'''

def turn(a, rnd):
    """Ein Tipp wie von Hand; nutzt nur Knöpfe, die gerade erlaubt sind."""
    p, g = a.p, a.game(); mode = g['cfg']['mode']; me = g['players'][g['activeIdx']]
    if rnd.random() < .06 and p.is_enabled('#undo-btn'): return p.click('#undo-btn')
    if mode in X01:
        if a.vis('#checkout-bar [data-co]') and rnd.random() < .6: return p.locator('#checkout-bar [data-co]').last.click()
        return a.enter(rnd.choice([0, 26, 45, 60, 85, 100, 140, 180]))
    if mode == 'elim':
        if len(g['turnDarts']) >= 3 or (g['turnDarts'] and rnd.random() < .1): return a.click('#darts-ok-btn')
        rest = 301 - me['score']
        return a.click(f'#darts-keys [data-dart-val="{rest}"]') if rest <= 20 and rnd.random() < .7 else a.click(f'[data-dart-mult="3"][data-dart-val="{rnd.choice([20, 19, 17, 5])}"]')
    if mode == 'challenger' or a.vis('[data-halfit-numpad-ok]'):
        for d in str(rnd.choice([26, 60, 60, 100, 140]) if mode == 'challenger' else rnd.choice([0, 6, 12, 60])): a.click(f'#input-special-panel [data-num="{d}"]')
        return a.click('#input-special-panel [data-challenge-ok]' if mode == 'challenger' else '#input-special-panel [data-halfit-numpad-ok]')
    keys = p.evaluate(SPECIAL)
    if a.vis('#input-special-panel [data-special-ok]') and p.is_enabled('#input-special-panel [data-special-ok]') and (not keys or rnd.random() < .12): return a.special_ok()
    if mode == 'chaos': p.wait_for_timeout(720)
    if keys: p.click(f'[data-t="{rnd.choice(keys)}"]', timeout=3000)
    else: a.special_ok()

X01 = ('301', '501', '701')
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for mode in MODES:
        for seed, names in enumerate((['Nico', 'Kai'], ['Nico', 'Kai', 'Gast'])):
            rnd = random.Random(f'{mode}{seed}')
            s = base_state(mode=mode, x01Start='301', legsPerSet=2 if seed == 0 else 1, inputStyle='numpad', sub26=False)
            s['players'] = names; s['roster'] = ['Nico', 'Kai']
            a = App(b, url, state=s, w=390, h=844); a.mode('x01' if mode in X01 else mode); a.click('#start-match-btn')
            steps = legs_seen = 0; reset = []
            while not a.vis('#winner-modal') and steps < 900 and not a.errors:
                turn(a, rnd); steps += 1
                g = a.game(); done = sum((g or {}).get('matchLegs', {}).values())
                if g and done > legs_seen and not g['finished']:
                    want = {'301': 301, 'halfit': 40}.get(mode, 0)
                    reset += [(done, x) for x in g['players'] if (x['score'], x['lives'], x['penalties'], x['atcTarget'], x['catchStage'], x['eliminated'], sum(x['marks'].values())) != (want, 3, 0, 1, 0, False, 0)]
                legs_seen = done
                if steps == 12: a.p.reload()  # mittendrin neu öffnen
            tag = f'{mode} mit {len(names)}'
            check(f'{tag}: bis zum Sieg gespielt', a.vis('#winner-modal'), (steps, a.errors))
            if not a.vis('#winner-modal'): a.close(); continue
            g = a.game(); a.p.wait_for_timeout(100); a.click('#winner-ok-btn'); st = a.state()['stats']; key = 'x01' if mode in X01 else mode
            check(f'{tag}: jedes Leg beginnt bei null', not reset, reset[:1]); check(f'{tag}: nur echte Spieler in der Statistik', set(st) == {'Nico', 'Kai'}, list(st))
            bad = []
            for n in ('Nico', 'Kai'):
                t, m, legs = st[n], st[n]['modes'][key], st[n].get('hist', [])
                won = 1 if g['winner'] == n else 0
                if (t['matches'], t['wins'], m.get('m'), m.get('w', 0)) != (1, won, 1, won): bad.append((n, 'Match oder Sieg'))
                if m.get('l') != sum(g['matchLegs'].values()) or m.get('lw', 0) != g['matchLegs'].get(n, 0): bad.append((n, 'Legs', m, g['matchLegs']))
                darts = t['darts'] if key == 'x01' else m.get('darts', 0)
                if sum(x['d'] for x in legs) != darts: bad.append((n, 'Darts im Verlauf', sum(x['d'] for x in legs), darts))
                if darts > m.get('turns', 0) * (6 if mode == 'catch40' else 3): bad.append((n, 'zu viele Darts', darts, m))
                if mode not in ('catch40', 'elim', 'killer') and key != 'x01' and not m.get('lw') and darts != 3 * m.get('turns', 0): bad.append((n, 'Darts je Aufnahme', darts, m))
                if key == 'x01' and sum(t['freq'].values()) + g['matchLegs'].get(n, 0) > m['turns']: bad.append((n, 'Aufnahmen'))
                if key == 'elim' and sum(1 for x in legs if x['w']) and m['pts'] < 301: bad.append((n, 'Punkte'))
            check(f'{tag}: Statistik geht auf', not bad, bad)
            a.click('#nav-profile-btn'); a.p.click(f'.mode-row [data-profile-mode="{key}"]'); txt = a.text('#profile-body')
            check(f'{tag}: Profil zeigt die Werte', a.vis('#avg-chart svg') and not any(x in txt for x in ('NaN', 'undefined', 'Infinity')), txt[:200])
            check(f'{tag}: fehlerfrei', not a.errors, a.errors); a.close()
    b.close()
