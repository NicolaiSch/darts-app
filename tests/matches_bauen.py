"""Baut zufällige X01-Matches und rechnet ihre Werte unabhängig von der App aus."""
import random
FINISH = {s for s in range(2, 171) if s not in (159, 162, 163, 165, 166, 168, 169)}
def possible(s): return 1 if s == 50 or (s <= 40 and s % 2 == 0) else 2 if s <= 110 and any((s - a) == 50 or (s - a) in range(2, 41, 2) for a in {m * n for m in (1, 2, 3) for n in range(1, 21)} | {25, 50}) else 3
def add(t, **k):
    for a, v in k.items(): t[a] = t.get(a, 0) + v
def match(rnd, names, end, game='501', legs=2, sets=1, skill=(60, 50), out='double', **more):
    n = len(names); T = [dict(pts=0, darts=0, f9p=0, f9d=0, co=0, coTry=0, coHit=0, h100=0, h140=0, h171=0, h180=0, best=0) for _ in names]
    won = [0] * n; now = [0] * n; st = [0] * n; out_legs = []; starter = 0; nr = 0
    while max(st) < sets:
        left = [int(game)] * n; thrown = [0] * n; i = starter; v = []
        while True:
            t = T[i]; chance = out == 'double' and left[i] in FINISH
            if left[i] in FINISH and rnd.random() < skill[i] / 200:
                d = possible(left[i]); pts = left[i]; v.append([i, pts, d] if d < 3 else [i, pts]); fin = True
            else:
                fin = False; d = 3
                pts = rnd.choice([180, 177, 140, 135, 100, 100, 95, 85, 60, 60, 45, 41, 26]) if rnd.random() < skill[i] / 90 else rnd.choice([60, 45, 41, 26, 11, 7])
                if left[i] - pts < 2: v.append([i, -pts]); pts = 0
                else: v.append([i, pts])
            add(t, pts=pts, darts=d, coTry=int(chance), coHit=int(chance and fin)); t['best'] = max(t['best'], pts)
            if thrown[i] < 9: add(t, f9p=pts, f9d=d)
            if pts >= 100: add(t, **{'h180' if pts == 180 else 'h171' if pts > 170 else 'h140' if pts >= 140 else 'h100': 1})
            left[i] -= pts; thrown[i] += d
            if fin: t['co'] = max(t['co'], pts); break
            i = (i + 1) % n
        out_legs.append({**({'s': starter} if starter else {}), 'v': v}); won[i] += 1; now[i] += 1; nr += 1
        if now[i] == legs: st[i] += 1; now = [0] * n
        starter = (starter + 1) % n
    m = {'v': 1, 'id': f'{end:x}-{rnd.randrange(16**6):06x}'[-19:], 'e': end, 'dur': 60 * nr, 'g': game, 'c': {'sets': sets, 'legs': legs, 'out': out}, 'p': list(names), 'l': out_legs, **more}
    return m, {'t': dict(zip(names, T)), 'won': names[i], 'legs': won, 'sets': st}
