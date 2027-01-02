#!/usr/bin/env python3
"""Baut die App und testet sie.

python3 testen.py            nur die Tests, die zu den geänderten Dateien gehören
python3 testen.py --alles    alle Tests (vor jeder Veröffentlichung mit größeren Änderungen)
python3 testen.py --liste    zeigt, welche Tests laufen würden
python3 testen.py cricket    alle Tests, deren Name „cricket“ enthält
"""
import concurrent.futures, hashlib, json, pathlib, re, subprocess, sys, time
import bauen
HIER = pathlib.Path(__file__).parent
STAND = HIER / 'tests' / 'stand.json'      # Prüfsummen der zuletzt erfolgreich getesteten Dateien
# Läuft immer: spielt jeden Modus komplett durch und rechnet die Statistik nach
IMMER = ['durchspielen', 'x01_regeln']
MODI = ['first9', 'statistik_modi', 'cricket_zahlen', 'bullseye_jagd', 'party_kategorien', 'randfaelle']
MATCHES = ['match_archiv', 'match_abgleich', 'match_statistik']
OPTIK = ['geraete', 'layout_match', 'tablet', 'bildschirmrand', 'hell_dunkel']
WOLKE = ['first9', 'sicherung_gaeste', 'datenbank', 'gruppencode', 'neue_spieler', 'gast', 'profil_modi']
PROFIL = ['first9', 'profil_x01', 'profil_modi', 'statistik_modi']
# Welche Datei braucht welche Tests? '*' = alle
KARTE = {
    'design.css': OPTIK + ['match_statistik'] + ['bedienung', 'profil_modi'], 'tailwind.css': [], 'kopf.html': ['startanimation', 'training_offline', 'hell_dunkel'], 'ende.html': [],
    'startanimation.js': ['startanimation'], 'seite.html': '*',
    '01-grundlagen': MODI, '02-spielstand': '*', '03-fenster': ['bedienung', 'randfaelle', 'gruppencode', 'liga_turnier'],
    '04-auswahl': ['bedienung', 'liga_turnier', 'gast', 'neue_spieler', 'party_kategorien', 'cricket_zahlen', 'statistik_modi', 'geraete'],
    '05-liga': ['liga_turnier', 'liga_rangliste', 'sicherung_gaeste'], '06-match': MODI + ['liga_turnier', 'liga_rangliste', 'layout_match', *MATCHES], '07-aufzeichnung': MODI + PROFIL,
    '08-datenbank': WOLKE + MATCHES, '09-statistik': WOLKE + PROFIL + MODI + MATCHES, '10-profil': PROFIL + MATCHES,
    '10a-matcharchiv': WOLKE + MATCHES, '10b-matchauswertung': MATCHES, '12a-verlauf': MATCHES, '12b-matchliste': MATCHES, '12c-vergleich': MATCHES, '11-training': ['training_offline', 'doppel_ueben', 'profil_modi'],
    '12-profilseite': PROFIL + MATCHES + ['training_offline'], '13-abschluss': ['liga_turnier', 'liga_rangliste', 'statistik_modi', 'datenbank', *MATCHES], '14-computer': ['liga_turnier', 'randfaelle', 'bedienung'],
    '15-app-technik': ['training_offline', 'gruppencode'], '16-ligatabelle': ['liga_turnier', 'liga_rangliste'], '17-ton-farben': ['ton', 'hell_dunkel', 'bildschirmrand'],
    '18-spielregeln': MODI + MATCHES + ['liga_turnier', 'randfaelle'], '19-uboot': ['uboot'], '20-eingabe': MODI + MATCHES + ['bedienung', 'ton', 'uboot', 'layout_match'],
    '21-spezialspiele': MODI + ['layout_match', 'tablet', 'geraete'], '22-matchanzeige': ['bedienung', 'layout_match', 'tablet', 'geraete', 'randfaelle'],
    '23-ligaseite': ['liga_turnier', 'liga_rangliste'], '24-turnier': ['liga_turnier'], '25-bedienung': '*',
}

def quellen():
    dateien = [*(HIER / 'src').glob('*.*'), *(HIER / 'src' / 'js').glob('*.js')]
    # Eine neue Versionsnummer allein braucht keine weiteren Tests
    lies = lambda p: re.sub(r"APP_VERSION = '[\d.]+'", '', p.read_text(encoding='utf-8'))
    return {p.stem if p.parent.name == 'js' else p.name: hashlib.sha1(lies(p).encode()).hexdigest()[:12] for p in dateien}

def alle():
    return sorted(p.stem[5:] for p in (HIER / 'tests').glob('test_*.py'))

def auswahl(args, jetzt):
    if '--alles' in args: return alle()
    worte = [a for a in args if not a.startswith('--')]
    if worte: return [t for t in alle() if any(w in t for w in worte)]
    alt = json.loads(STAND.read_text()) if STAND.exists() else {}
    neu = [n for n, h in jetzt.items() if alt.get(n) != h]
    if not neu: return []
    print('Geändert:', ', '.join(neu))
    # Unbekannte Datei: lieber alles testen
    if any(KARTE.get(n, '*') == '*' for n in neu): return alle()
    return sorted(set(IMMER).union(*(KARTE[n] for n in neu)))

def lauf(name):
    start = time.time()
    try:
        r = subprocess.run([sys.executable, f'test_{name}.py'], cwd=HIER / 'tests', capture_output=True, text=True, timeout=1500)
        text = r.stdout + r.stderr
    except subprocess.TimeoutExpired as e:
        return name, False, 'Zeitüberschreitung', '', time.time() - start
    (HIER / 'tests' / 'bilder' / f'{name}.log').write_text(text, encoding='utf-8')
    zahl = re.findall(r'Ergebnis (\d+ von \d+)', text)
    fehler = [z[:220] for z in text.splitlines() if z.startswith('FAIL') or 'Error:' in z]
    return name, r.returncode == 0 and not fehler, zahl[-1] if zahl else 'abgebrochen', '\n'.join(fehler[:12]), time.time() - start

if __name__ == '__main__':
    args = sys.argv[1:]
    jetzt = quellen()
    tests = auswahl(args, jetzt)
    if '--liste' in args: sys.exit(print('\n'.join(tests) or 'Nichts geändert.'))
    if not tests: sys.exit(print('Nichts geändert, keine Tests nötig.'))
    bauen.bauen()
    (HIER / 'tests' / 'bilder').mkdir(exist_ok=True)
    rot = 0
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        for name, ok, zahl, fehler, sek in pool.map(lauf, tests):
            rot += not ok
            print(f"{'ok    ' if ok else 'FEHLER'} {name:20} {zahl:12} {sek:4.0f} s" + (f'\n{fehler}' if fehler else ''), flush=True)
    print(f'{len(tests) - rot} von {len(tests)} Testdateien in Ordnung')
    if not rot and not [a for a in args if a != '--alles']: STAND.write_text(json.dumps(jetzt, indent=1))
    sys.exit(rot > 0)
