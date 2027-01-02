"""Spielt jeden Modus mit zufälligen Eingaben bis zum Sieg und rechnet danach die Statistik nach."""
import random
from helfer import *
url = serve()
MODES = ['301', 'cricket', 'chaos', 'challenger', 'killer', 'elim', 'halfit', 'atc', 'shanghai', 'catch40', 'bulljagd']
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
