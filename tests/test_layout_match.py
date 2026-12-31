from helfer import *
import helfer as h, random, functools, http.server, threading
url = serve(8764)
class Q(h.Quiet): pass
# Als .txt abgelegt, damit niemand die alte App versehentlich im Browser öffnet
(HIER / 'bilder' / 'alt').mkdir(exist_ok=True)
(HIER / 'bilder' / 'alt' / 'index.html').write_bytes((HIER / 'alte_version.txt').read_bytes())
old = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory='bilder/alt'))
threading.Thread(target=old.serve_forever, daemon=True).start()
oldurl = f'http://127.0.0.1:{old.server_address[1]}/index.html'
NAMES = ['Nico', 'Alex', 'Max', 'Lisa', 'Christopher', 'Bo']

def start(a, mode, inp):
    a.mode('x01' if mode in ('301', '501') else mode); a.click('#start-match-btn')

def reachable(a, sel):
    return a.p.evaluate('''sel => { const e = [...document.querySelectorAll(sel)].find(x => x.offsetParent); if (!e) return 'fehlt';
        const r = e.getBoundingClientRect(), y = r.top + r.height / 2, x = r.left + r.width / 2;
        if (r.bottom > innerHeight + 1 || r.top < 0 || r.right > innerWidth + 1) return `außerhalb ${Math.round(r.top)}-${Math.round(r.bottom)}/${innerHeight}`;
        const t = document.elementFromPoint(x, y); return e === t || e.contains(t) ? 'ok' : 'verdeckt durch ' + (t && (t.id || t.className)); }''', sel)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    fails = []; total = 0
    for w, hh in [(320, 568), (874, 402), (667, 375), (932, 430), (402, 874), (375, 667)]:
        for mode in ['501', 'elim', 'cricket', 'atc', 'shanghai', 'halfit', 'killer', 'catch40', 'bulljagd', 'chaos', 'challenger']:
            for n in (2, 6):
                s = base_state(mode=mode, x01Start='501'); s['players'] = NAMES[:n]; s['roster'] = NAMES
                a = App(b, url, state=s, w=w, h=hh, has_touch=True)
                start(a, mode, None)
                a.p.wait_for_timeout(100)
                sels = [s_ for s_ in ('#numpad-ok-btn', '#darts-ok-btn', '#input-special-panel [data-special-ok]', '#input-special-panel [data-chaos="1"]', '#input-special-panel [data-challenge-ok]') if a.vis(s_)]
                total += 1
                res = reachable(a, sels[0]) if sels else 'kein OK'
                over = a.p.evaluate('document.documentElement.scrollWidth') > w
                if res != 'ok' or over or a.errors: fails.append((w, hh, mode, n, res, over, a.errors[:2]))
                if n == 6 and mode in ('501', 'elim', 'cricket', 'killer') and (w, hh) in [(874, 402), (667, 375), (375, 667)]:
                    a.p.screenshot(path=f'bilder/{w}x{hh}_{mode}.png')
                if mode == '501' and n == 2:
                    a.p.screenshot(path=f'bilder/{w}x{hh}_{mode}_2.png')
                    if a.vis('#input-toggle-btn'):
                        a.click('#input-toggle-btn'); total += 1
                        r2 = reachable(a, '#darts-ok-btn' if a.vis('#darts-ok-btn') else '#numpad-ok-btn')
                        if r2 != 'ok': fails.append((w, hh, mode, n, 'Darts-Eingabe: ' + r2))
                a.close()
    check(f'{total} Layouts ohne Problem', not fails, fails)
    for f in fails: print('  ', f)

    # Migration: Stand aus 2.5.2 (mitten im Match) in 2.6.0 weiterspielen
    for mode in ['501', 'elim', 'cricket', 'atc', 'shanghai', 'halfit', 'killer', 'catch40']:
        s = base_state(mode=mode); s.pop('ko', None); s['cfg'].pop('koEnabled')
        o = App(b, oldurl, state=s); start(o, mode, None)
        if mode == '501': o.enter(100); o.enter(60)
        elif o.vis('#input-special-panel'): o.p.locator('#input-special-panel button:enabled').first.click()
        elif o.vis('#numpad-ok-btn'): o.enter(20)
        saved = o.state(); o.close()
        a = App(b, url, state=saved)
        g = a.game()
        check(f'Migration {mode}: Match läuft weiter', g and a.vis('#view-match') and len(g['players']) == 2, g is None)
        if mode == '501':
            check('Migration: Stände erhalten', [p['score'] for p in g['players']] == [401, 441])
            a.p.locator('#undo-btn').click(); check('Migration: Undo aus alter Version', a.game()['players'][1]['score'] == 501)
            a.click('#new-leg-btn'); a.click('#confirm-action-btn') if a.vis('#confirm-action-btn') else None
            check('Migration: Neues Leg', a.game()['players'][0]['score'] == 501)
            check('Migration: Leg zu Ende', play_x01_leg(a)); a.click('#winner-ok-btn')
        else:
            if a.vis('#input-special-panel'): a.p.locator('#input-special-panel button:enabled').first.click()
            elif a.vis('#numpad-ok-btn'): a.enter(20)
        check(f'Migration {mode}: keine Fehler', not a.errors, a.errors[:3]); a.close()

    # Zufälliges Durchspielen aller Modi (mit Computer, Liga, KO)
    random.seed(7)
    JS = '''() => { const modal = [...document.querySelectorAll('[id$="-modal"]')].find(m => m.offsetParent || getComputedStyle(m).display !== 'none');
        const root = modal || document.querySelector('#view-match:not(.hidden), #view-bracket:not(.hidden), #view-league:not(.hidden)');
        if (!root) return [];
        return [...root.querySelectorAll('button')].filter(e => e.offsetParent && !e.disabled).map(e => { e.dataset.fz = Math.random().toString(36).slice(2); return [e.dataset.fz, e.id, e.textContent.trim().slice(0, 12)]; }); }'''
    for run in range(11):
        mode = ['501', 'elim', 'cricket', 'atc', 'shanghai', 'halfit', 'killer', 'catch40', 'bulljagd', 'chaos', 'challenger'][run % 11]
        t = ['none', 'league', 'ko'][(run // 8) % 3]
        n = random.choice([2, 3, 4, 6])
        s = base_state(mode=mode, x01Start='501', leagueEnabled=t == 'league', koEnabled=t == 'ko', bot=random.choice(['0', '60']), legsPerSet=random.choice([1, 2]), setsToWin=1,
                       handicap=mode == '501', starts={x: 40 for x in NAMES})
        s['players'] = NAMES[:n]; s['roster'] = NAMES
        a = App(b, url, state=s, w=random.choice([402, 874]), h=800)
        a.mode('x01' if mode == '501' else mode)
        if a.vis('#start-match-btn'): a.click('#start-match-btn')
        last = []
        for step in range(220):
            if a.errors: break
            btns = a.p.evaluate(JS)
            if not btns:
                if a.p.evaluate('document.body.classList.contains("bot-turn")'): a.p.wait_for_timeout(200); continue
                if a.vis('#nav-match-btn') and a.game(): a.click('#nav-match-btn'); continue
                if a.vis('#mode-tiles'):
                    a.mode('x01' if mode == '501' else mode)
                    if a.vis('#start-match-btn'): a.click('#start-match-btn')
                    continue
                break
            avoid = {'match-exit-btn', 'match-menu-btn', 'new-leg-btn', 'undo-btn', 'winner-undo-btn', 'regenerate-league-btn', 'reset-league-btn', 'ko-random-btn', 'confirm-leave-btn'}
            pool = [x for x in btns if x[1] not in avoid]
            if random.random() < 0.02: pool = btns
            ok = [x for x in pool if x[1].endswith('ok-btn') or x[2] in ('OK', 'Next', 'Weiter')]
            x = random.choice(ok) if ok and random.random() < 0.35 else random.choice(pool or btns)
            last.append(x[1] or x[2])
            try: a.p.click(f'[data-fz="{x[0]}"]', timeout=800)
            except Exception: pass
        if a.errors: print('FEHLER Lauf', run, mode, t, n, a.errors[:2], last[-6:])
        check(f'Zufall {run} {mode}/{t}/{n}', not a.errors)
        a.close()
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
