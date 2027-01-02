"""First-9-Average: spielt zufällige X01-Matches und vergleicht mit einer unabhängigen Rechnung (die ersten drei Aufnahmen je Leg, bei Double In ab dem Start-Doppel)."""
from helfer import *
url = serve()
SPIEL = r'''([seed, cfg, names]) => {
    let r = seed; const rnd = n => { r = (r * 1103515245 + 12345) % 2147483648; return Math.floor(r / 65536) % n; };
    state.stats = {};
    buildGame(names, { ...state.cfg, ...cfg });
    // Eigenes Protokoll: fertige Legs, laufendes Leg je Spieler [Punkte, Darts], offene Pfeile
    let m = { done: [], leg: names.map(() => []), turn: [] }; const stack = [];
    const seen = { undo: 0, abort: 0, bust: 0, short: 0, swap: 0, clear: 0, zero: 0, wait: 0, never: 0 };
    const act = fn => { const before = JSON.stringify(m), n = undoStack.length, last = undoStack[n - 1]; fn(); const grew = undoStack[undoStack.length - 1] !== last || undoStack.length !== n; if (grew) { stack.push(before); if (stack.length > 60) stack.shift(); } return grew; };
    const visit = (i, pts, darts, end) => { m.leg[i].push([pts, darts]); m.turn = []; if (end) { if (darts + 3 * (m.leg[i].length - 1) < 9) seen.short++; m.done.push(m.leg); m.leg = names.map(() => []); } };
    for (let step = 0; step < 4000 && !game.finished; step++) {
        const i = game.activeIdx, p = game.players[i], rest = p.score, dbl = game.cfg.x01Out === 'double';
        const left = 3 - game.turnDarts.length, sum = m.turn.reduce((a, b) => a + b, 0), k = rnd(100);
        if (k < 5 && undoStack.length) {
            const style = game.cfg.inputStyle; m = JSON.parse(stack.pop()); doUndo(); seen.undo++;
            if (style === 'numpad') m.turn = [];
        } else if (k < 6) { act(() => document.getElementById('new-leg-btn').click()); m.leg = names.map(() => []); m.turn = []; seen.abort++; }
        else if (k < 11) { toggleInput(); if (game.cfg.inputStyle === 'numpad') m.turn = []; numpadBuffer = ''; seen.swap++; }
        else if (k < 70 && minDarts(rest, dbl) && minDarts(rest, dbl) <= left && !(game.cfg.x01In === 'double' && rest === p.start)) {
            const min = minDarts(rest, dbl), d = min + rnd(left - min + 1);
            act(() => checkout(d)); visit(i, sum + rest, m.turn.length + d, true);
        } else if (game.cfg.inputStyle === 'numpad') {
            const v = rnd(8) ? 40 + rnd(141) : 0; if (v === rest) continue;
            numpadBuffer = String(v);
            if (act(() => submitNumpadTurn())) { const bust = rest - v < 0 || (dbl && rest - v === 1); if (bust) seen.bust++; visit(i, bust ? 0 : v, 3); }
            numpadBuffer = '';
        } else if (m.turn.length && k > 96) { act(() => document.getElementById('darts-clear-turn-btn').click()); m.turn = []; seen.clear++; }
        else if (m.turn.length === 3 || k > 93) { act(confirmDartsTurn); visit(i, sum, 3); }
        else {
            const mult = 1 + rnd(3), val = rnd(6) ? 15 + rnd(6) : 0;
            const pts = game.cfg.x01In !== 'double' || rest < p.start || mult === 2 ? mult * val : 0, next = rest - pts;
            act(() => addSingleDart(mult, val));
            if (next < 0 || (dbl && (next === 1 || (next === 0 && mult !== 2)))) { seen.bust++; visit(i, 0, 3); }
            else { m.turn.push(pts); if (next === 0) visit(i, m.turn.reduce((a, b) => a + b, 0), m.turn.length, true); }
        }
    }
    const finished = game.finished; commitResult();
    const add = list => list.reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
    const first = list => { const from = game.cfg.x01In === 'double' ? list.findIndex(v => v[0] > 0) : 0; if (from > 0) seen.wait++; if (from < 0) seen.never++; return from < 0 ? [] : list.slice(from, from + 3); };
    const rows = names.map((name, i) => {
        const a = state.stats[name] || {}, legs = m.done.filter(leg => leg[i].length);
        const f9 = add(legs.flatMap(leg => first(leg[i]))), all = add(legs.flatMap(leg => leg[i]));
        const per = legs.map(leg => { const [s, d] = add(first(leg[i])); if (!d) return null; if (!s) seen.zero++; return Math.round(s / d * 300) / 100; });
        return { want: [...f9, ...all, per], got: [a.f9pts || 0, a.f9darts || 0, a.pts || 0, a.darts || 0, (a.hist || []).map(leg => leg.f ?? null)] };
    });
    closeModal('winner-modal', false); game = null; undoStack = [];
    return { finished, rows, seen };
}'''
# Die App kapselt ihre Funktionen. Nur für diesen Test kommt ein Zugang dazu.
SEITE = pathlib.Path(ROOT, 'index.html').read_text(encoding='utf-8')
STELLE = SEITE.rindex('    })();\n    </script>')
OFFEN = SEITE[:STELLE] + 'window.pruefen = (code, arg) => eval(code)(arg);\n' + SEITE[STELLE:]
def oeffnen(a):
    a.p.route('**/index.html', lambda r: r.fulfill(body=OFFEN, content_type='text/html; charset=utf-8')); a.p.reload()
    return lambda code, arg=None: a.p.evaluate('([code, arg]) => pruefen(code, arg)', [code, arg])
with sync_playwright() as pw:
    b = pw.chromium.launch()
    a = App(b, url, state=base_state()); pruefen = oeffnen(a)
    a.mode('x01')
    total, n = {}, 0
    for mode in ('301', '501', '701'):
        for out in ('double', 'single'):
            for inn in ('straight', 'double'):
                falsch = []
                for seed in range(1, 9):
                    names = [['Nico'], ['Nico', 'Alex'], ['Nico', 'Alex', 'Max']][seed % 3]
                    cfg = {'mode': mode, 'x01Out': out, 'x01In': inn, 'legsPerSet': 1 + seed % 3, 'setsToWin': 1 + seed % 2, 'bot': '0', 'inputStyle': ['numpad', 'darts'][seed // 2 % 2],
                           'handicap': seed % 4 == 0, 'starts': {'Nico': 170, 'Alex': 40}}
                    r = pruefen(SPIEL, [seed * 7919, cfg, names]); n += 1
                    for k, v in r['seen'].items(): total[k] = total.get(k, 0) + v
                    if not r['finished'] or any(x['want'] != x['got'] for x in r['rows']): falsch.append((seed, r))
                check(f'{mode}, {out} out, {inn} in: First 9 wie nachgerechnet', not falsch, str(falsch)[:600])
    print(n, 'Matches', total)
    check('Alle Sonderfälle kamen vor', all(total[k] for k in ('undo', 'abort', 'bust', 'short', 'swap', 'clear', 'zero', 'wait', 'never')), total)
    check('keine Seitenfehler', not a.errors, a.errors); a.close()

    # Checkout übers Numpad: nach der Zahl der Darts fragen, wenn sie nicht feststeht
    a = App(b, url, state=base_state(mode='301', x01Start='301')); a.mode('x01'); a.click('#start-match-btn')
    for v in (180, 0, 81, 0): a.enter(v)
    a.enter(40)
    check('40 getippt: Leg läuft noch, Hinweis erscheint', not a.vis('#winner-modal') and 'wie vielen Darts' in a.text('#toast-banner') and a.game()['players'][0]['score'] == 40)
    a.click('#checkout-bar [data-co="1"]'); a.click('#winner-ok-btn')
    n = a.state()['stats']['Nico']
    check('301 in 7 Darts: First 9 = 301 mit 7 Darts', (n['f9pts'], n['f9darts'], n['hist'][0]['f']) == (301, 7, 129), n)
    a.mode('x01'); a.click('#start-match-btn')
    for v in (180, 0, 121): a.enter(v)
    check('121 geht nur mit drei Darts: keine Nachfrage', a.vis('#winner-modal'))
    check('keine Seitenfehler (Checkout)', not a.errors, a.errors); a.close()

    # Double In: Fehlversuche vor dem Start-Doppel zählen nicht, danach neun Darts
    a = App(b, url, state=base_state(mode='301', x01Start='301', x01In='double')); a.mode('x01'); a.click('#start-match-btn')
    for v in (0, 0, 60, 0, 60, 0, 60, 0): a.enter(v)
    a.enter(81); a.enter(0); a.click('#checkout-bar [data-co="1"]'); a.click('#winner-ok-btn')
    st = a.state()['stats']; n, x = st['Nico'], st['Alex']
    check('Double In: 0, 60, 60, 60 ergibt First 9 = 60', (n['f9pts'], n['f9darts'], n['hist'][0]['f'], n['darts']) == (180, 9, 60, 16), n)
    check('Nie im Spiel: kein First 9, Darts zählen im Average', (x['f9pts'], x['f9darts'], x['darts'], 'f' in x['hist'][0]) == (0, 0, 15, False), x)
    check('keine Seitenfehler (Double In)', not a.errors, a.errors); a.close()

    # Ein Leg mit First 9 = 0 ist ein echter Wert, ein altes Leg ohne den Wert nicht
    s = base_state()
    t = 1767000000000
    s['stats'] = {'Nico': {'matches': 1, 'wins': 0, 'tracked': 1, 'pts': 360, 'darts': 27, 'f9pts': 180, 'f9darts': 18, 'freq': {}, 'hist': [
        {'a': 50, 'd': 30, 'w': 1, 't': t, 'm': '501'},
        {'a': 60, 'd': 9, 'w': 0, 't': t + 1, 'm': '501', 'f': 60, 'b': 100},
        {'a': 0, 'd': 9, 'w': 0, 't': t + 2, 'm': '501', 'f': 0, 'b': 0}]}}
    a = App(b, url, state=s); pruefen = oeffnen(a)
    check('Abgleich behält 0 und ergänzt nichts', pruefen('() => cleanStat(state.stats.Nico).hist.map(l => ["f" in l, l.f ?? null, "b" in l])') == [[False, None, False], [True, 60, True], [True, 0, True]])
    a.click('#nav-profile-btn'); a.p.click('.mode-row [data-profile-mode="x01"]')
    a.click('#profile-body [data-metric="f"]')
    check('Verlauf zeigt das Leg mit 0, das alte Leg nicht', a.p.locator('#avg-table tr').count() == 3 and 'im Schnitt 30.0' in a.text('#avg-trend'), a.text('#avg-trend'))
    check('Kachel: 180 Punkte mit 18 Darts = 30.0', '30.0' in a.p.locator('#profile-body .stat-tile', has_text='First 9 Average').inner_text())
    check('keine Seitenfehler (Profil)', not a.errors, a.errors); a.close()
    b.close()
