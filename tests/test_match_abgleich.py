"""Matches zwischen zwei Handys über die nachgebaute Datenbank: nichts doppelt, nichts verloren."""
from helfer import *
from datenbank_nachbau import Fire
from matches_bauen import match
import random, datetime
url = serve(); CODE = 'TESTCODE2345'; rnd = random.Random(3)
NAMES = 'allMatches syncStats loadMatches matchesWaiting pushMatches'
with sync_playwright() as pw:
    b = pw.chromium.launch(); f = Fire()
    def phone(who, n=0):
        s = base_state(mode='501', x01Start='501', legsPerSet=1, sub26=False); s['players'] = ['Nico', 'Kai']; s['roster'] = ['Nico', 'Kai']
        s['unsaved'] = [{'scope': '', 'm': match(rnd, ['Nico', 'Kai'], 1785000000000 + i)[0]} for i in range(n)]
        a = App(b, url, w=390, h=844); open_up(a.ctx, NAMES); a.ctx.route('https://firestore.googleapis.com/**', lambda r: f.handle(who, r))
        a.p.evaluate('([k,v])=>localStorage.setItem(k,v)', [KEY, json.dumps(s)]); a.p.reload(); a.who = who; a.p.wait_for_timeout(150); return a
    def join(a): a.p.click('#settings-btn'); a.p.fill('#cloud-input', CODE); a.p.click('#cloud-connect-btn'); a.p.wait_for_function("!document.getElementById('cloud-connect-btn').disabled"); a.p.click('#settings-close-btn'); a.p.wait_for_timeout(200)
    sync = lambda a: a.p.evaluate('T.syncStats(true)')
    ids = lambda a: a.p.evaluate('T.allMatches().map(m=>m.id)')
    db = lambda: sorted(m['id'] for m in f.matches())
    wins = lambda: {n: s['wins'] for n, s in f.stats().items()}
    def play(a, first='Nico'):
        a.click('#nav-setup-btn'); a.mode('x01'); a.click('#start-match-btn')
        for v in (180, 60, 180, 60, 101, 60): a.enter(v) if v != 101 else None
        a.p.wait_for_timeout(50)
        while not a.vis('#winner-modal'): a.p.locator('#checkout-bar [data-co]').last.click() if a.vis('#checkout-bar [data-co]') else a.enter(60)
        a.click('#winner-ok-btn'); a.p.wait_for_timeout(700)
    A = phone('A', 3); B = phone('B')
    check('Eigene Matches vor dem Verbinden', len(ids(A)) == 3)
    join(A); join(B); check('Gemeinsam beginnt leer, eigene bleiben auf dem Handy', ids(A) == [] and db() == [])
    play(A); check('Match in der Datenbank', len(db()) == 1 and ids(A) == db()); sync(B); check('B bekommt es', ids(B) == db())
    check('B: gleiche Ansicht', B.p.evaluate('JSON.stringify(T.allMatches())') == A.p.evaluate('JSON.stringify(T.allMatches())'))
    play(B); play(B); sync(A); check('A bekommt zwei neue', sorted(ids(A)) == db() and len(db()) == 3)
    check('Ein Match, eine Statistik', f.stats()['Nico']['matches'] == 3 and {h['t'] for h in f.stats()['Nico']['hist']} == {m['e'] for m in f.matches()})
    B.p.click('#nav-profile-btn'); B.p.click('#profile-players [data-profile="Nico"]'); B.p.click('[data-profile-tab="matches"]'); check('Kein Match doppelt aus dem alten Verlauf', B.p.locator('[data-open-match]').count() == 3)
    # Offline, Neustart, später
    f.off = {'A'}; play(A); play(A); check('Offline gemerkt', len(ids(A)) == 5 and len(db()) == 3 and A.p.evaluate('T.matchesWaiting()')); A.p.reload(); A.p.wait_for_timeout(300); check('Offline nach Neustart noch da', len(ids(A)) == 5)
    play(B); f.off = set(); sync(A); sync(B); check('Nachgereicht, beide gleich', len(db()) == 6 and sorted(ids(A)) == sorted(ids(B)) == db() and not A.p.evaluate('T.matchesWaiting()'), (len(db()), len(ids(A)), len(ids(B))))
    # Antwort verloren: erst Statistik, dann Match
    n = len(db()); f.off = {'A'}; play(A); f.off = set(); f.lose = 1; sync(A); f.lose = 1; sync(A); sync(A); sync(A); check('Antwort verloren: einmal in Datenbank und Statistik', len(db()) == n + 1 and sorted(ids(A)) == db() and f.stats()['Nico']['matches'] == n + 1 and not A.p.evaluate('T.matchesWaiting()'), (len(db()), f.stats()['Nico']['matches']))
    # Zwei Fenster
    q = A.ctx.new_page(); q.goto(url); q.wait_for_timeout(300); A.p.bring_to_front(); play(A); q.evaluate('T.syncStats(true)'); sync(A); q.evaluate('T.loadMatches()'); q.wait_for_timeout(200); check('Zwei Fenster: einmal', len(db()) == n + 2 == len(ids(A)) == q.evaluate('T.allMatches().length'), (len(db()), len(ids(A)), q.evaluate('T.allMatches().length'))); q.close()
    # Wenig Lesezugriffe: nur Neues wird geholt
    sync(B); [d['fields']['hochgeladen'].update(timestampValue='2026-12-31T10:00:00.000000Z') for d in f.db.values() if 'hochgeladen' in d['fields']]
    sync(B); f.read = 0; sync(B); sync(B); print('gelesen', f.read)
    C0 = len(ids(B)); check('Nur Neues wird gelesen', f.read == 0, f.read)
    # Viele Matches in Seiten, gleiche Uploadzeit
    f.page = 200; NOW = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%fZ')
    D = 'projects/darts-by-nico/databases/(default)/documents/gruppen/' + CODE + '/ergebnisse/m_'
    for i in range(450):
        m = match(rnd, ['Nico', 'Kai'], 1786000000000 + i)[0]; f.db[D + m['id']] = {'fields': {'daten': {'stringValue': json.dumps(m)}, 'hochgeladen': {'timestampValue': NOW}}}; f.stamp(f.db[D + m['id']])
    f.db[D + 'kaputt'] = {'fields': {'daten': {'stringValue': '{"v":1,"id":"<b>"}'}, 'hochgeladen': {'timestampValue': NOW}}}
    sync(B); total = n + 2 + 450; check('450 auf einmal, Kaputtes übersprungen', len(ids(B)) == total, (len(ids(B)), total)); del f.db[D + 'kaputt']
    for d in f.db.values():
        if 'hochgeladen' in d['fields']: d['fields']['hochgeladen']['timestampValue'] = '2026-12-31T10:00:00.000000Z'
    C = phone('C'); join(C); check('Neues Handy bekommt alles', len(ids(C)) == total); f.read = 0; sync(C); 
    # Zurücksetzen für alle, B hat noch ein Match offline
    f.off = {'B'}; play(B); f.off = set()
    A.click('#nav-setup-btn'); A.p.evaluate("document.getElementById('setup-stats').open=true"); A.click('#reset-stats-btn'); check('Warnung nennt Matches', 'gespeicherten Matches' in A.text('#confirm-action-modal')); A.p.click('#confirm-action-btn'); A.p.wait_for_timeout(2500)
    check('Zurückgesetzt: Datenbank und A leer', db() == [] and ids(A) == [], (len(db()), len(ids(A)), A.text('#toast-banner')))
    sync(C); check('C auch leer', ids(C) == [], len(ids(C))); sync(B); sync(A); check('Noch nicht übertragenes Match von B bleibt', len(db()) == 1 and ids(B) == db() == ids(A), (len(db()), len(ids(B)), len(ids(A))))
    # Trennen
    A.click('#settings-btn'); A.p.click('#cloud-leave-btn'); A.p.click('#confirm-action-btn'); A.p.wait_for_timeout(300); check('Getrennt: eigene Matches zurück', len(ids(A)) == 3, len(ids(A))); join(A); check('Wieder verbunden', ids(A) == db())
    # Ohne Archiv (privates Fenster): Match bleibt im Spielstand
    P = App(b, url, w=390, h=844); P.ctx.add_init_script("Object.defineProperty(window,'indexedDB',{value:{open(){const r={};setTimeout(()=>{r.error=new Error('nein');r.onerror()});return r}}})"); open_up(P.ctx, NAMES); s = base_state(mode='501', legsPerSet=1, sub26=False); s['players'] = ['Nico', 'Kai']; P.p.evaluate('([k,v])=>localStorage.setItem(k,v)', [KEY, json.dumps(s)]); P.p.reload(); play(P); P.p.reload(); P.p.wait_for_timeout(200)
    check('Ohne Archiv nicht verloren', len(P.state()['unsaved']) == 1); P.p.click('#nav-profile-btn'); P.p.click('[data-profile-tab="matches"]'); check('Ohne Archiv sichtbar', P.p.locator('[data-open-match]').count() == 1)
    # Alte Version mitten im Match: kein Mitschrieb, das Match zählt als älteres
    O = phone('O'); O.mode('x01'); O.click('#start-match-btn'); O.enter(100); O.p.evaluate("k=>{const s=JSON.parse(localStorage[k]);for(const x of ['log','id','startedAt','lastAt'])delete s.activeGame[x];s.activeUndoStack=s.activeUndoStack.map(t=>{const u=JSON.parse(t);delete u.cut;return JSON.stringify(u)});localStorage[k]=JSON.stringify(s)}", KEY); O.p.reload(); O.p.click('#undo-btn')
    while not O.vis('#winner-modal'): O.p.locator('#checkout-bar [data-co]').last.click() if O.vis('#checkout-bar [data-co]') else O.enter(60)
    O.click('#winner-ok-btn'); O.p.click('#nav-profile-btn'); O.p.click('#profile-players [data-profile="Nico"]'); O.p.click('[data-profile-tab="matches"]'); O.p.click('[data-open-match]'); check('Match aus alter Version: Werte je Leg und Hinweis', 'vor der Match-Historie' in O.text('#profile-body') and ids(O) == [])
    # Pause macht die Dauer unzuverlässig
    O.click('#nav-setup-btn'); O.p.clock.install(); O.mode('x01'); O.click('#start-match-btn'); O.enter(60); O.p.clock.fast_forward(700000); O.enter(60)
    for _ in range(40):
        if O.vis('#winner-modal'): break
        O.p.clock.fast_forward(2000); O.p.locator('#checkout-bar [data-co]').last.click() if O.vis('#checkout-bar [data-co]') else O.enter(60)
    O.click('#winner-ok-btn'); m = O.p.evaluate('T.allMatches()[0]'); check('Lange Pause: keine Dauer', 'dur' not in m, m.get('dur'))
    for x in (A, B, C, P, O): check('fehlerfrei ' + getattr(x, 'who', 'P'), not x.errors, x.errors)
    b.close()
