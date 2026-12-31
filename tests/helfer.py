import atexit, functools, http.server, json, os, pathlib, re, threading
from playwright.sync_api import sync_playwright

HIER = pathlib.Path(__file__).resolve().parent
ROOT = str(HIER.parent)          # hier liegt die gebaute index.html mit Tönen und Symbolen
os.chdir(HIER)
(HIER / 'bilder').mkdir(exist_ok=True)
VERSION = re.search(r"APP_VERSION = '([\d.]+)'", pathlib.Path(ROOT, 'index.html').read_text(encoding='utf-8'))[1]
NEXT = re.sub(r'\d+$', lambda m: str(int(m[0]) + 1), VERSION)
KEY = 'darts_by_nico_v1'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except ConnectionError: pass
def serve(port=0):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{s.server_address[1]}/index.html'

results = []
# Ein roter Punkt lässt die Testdatei fehlschlagen
atexit.register(lambda: (print(f'Ergebnis {sum(r for _, r in results)} von {len(results)}', flush=True), os._exit(1)) if not results or not all(r for _, r in results) else print(f'Ergebnis {len(results)} von {len(results)}', flush=True))
def check(name, cond, extra=''):
    results.append((name, bool(cond)))
    print(('OK   ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))

from playwright.sync_api import Browser as _B
_new = _B.new_context
def _quiet(self, **k):
    c = _new(self, **k)
    c.add_init_script("try{sessionStorage.setItem('darts_start',String(Date.now()-2995));sessionStorage.setItem('darts_code_asked','1')}catch{}")
    return c
_B.new_context = _quiet
class App:
    def __init__(self, browser, url, w=402, h=874, state=None, **ctx):
        self.ctx = browser.new_context(viewport={'width': w, 'height': h}, **({'service_workers': 'block'} | ctx))
        self.ctx.route(lambda u: not u.startswith('http://127.0.0.1'), lambda r: r.abort())
        self.p = self.ctx.new_page()
        self.errors = []
        self.p.on('pageerror', lambda e: self.errors.append(str(e)))
        self.p.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and self.errors.append(m.text))
        self.p.goto(url)
        if state is not None:
            self.p.evaluate('([k, v]) => localStorage.setItem(k, v)', [KEY, json.dumps(state)])
            self.p.reload()
    def state(self): return json.loads(self.p.evaluate(f'localStorage.getItem("{KEY}")') or '{}')
    def game(self): return self.state().get('activeGame')
    def click(self, sel):
        if self.p.query_selector('#sub26-scene:not(.hidden)'): self.p.click('#sub26-scene')
        import re
        if sel in ('#new-leg-btn', '#match-exit-btn'): self.p.click('#match-menu-btn', timeout=4000)
        m = re.match(r'\[data-dart-mult="([23])"\]\[data-dart-val="(\d+)"\]', sel)
        if m and m[2] != '25': self.p.click(f'#darts-keys [data-mult="{m[1]}"][aria-pressed="false"]', timeout=4000)
        if 'data-roster-delete' in sel and not self.p.is_visible(sel): self.p.click('#roster-edit-btn', timeout=4000)
        if any(k in sel for k in ('halfit-numpad-ok','darts-ok','noscore','numpad-ok','challenge-ok','data-chaos')):
            s = self.state()
            if not (s.get('activeGame') or {}).get('turnDarts') and not s.get('activeNumpadBuffer'): self.p.wait_for_timeout(720)
        if sel == '#training-tile': self.open_game('drill')
        self.p.click(sel, timeout=4000)
    def vis(self, sel): return self.p.is_visible(sel)
    def text(self, sel): return self.p.inner_text(sel, timeout=4000)
    def enter(self, value):
        for d in str(value): self.click(f'#input-numpad-panel [data-num="{d}"]')
        self.click('#numpad-ok-btn')
    def open_game(self, m):
        tile = f'#mode-tiles [data-mode="{m}"]' if m != 'drill' else '#training-tile'
        if not self.p.query_selector('#category-page') or self.p.is_visible(tile): return
        if self.p.is_visible('#category-page'): self.p.click('#category-back-btn')
        if m != 'x01': self.p.click(f'[data-category="{self.p.evaluate("t => document.querySelector(t).closest(`[data-games]`).dataset.games", tile)}"]')
    def mode(self, m):
        self.open_game(m)
        self.click(f'#mode-tiles [data-mode="{m}"]')
        self.p.evaluate("{const e=document.getElementById('setup-more'); if(e) e.open=true}")
    def special_ok(self):
        if not (self.game() or {}).get('turnDarts'): self.p.wait_for_timeout(720)
        self.click('#input-special-panel [data-special-ok]')
    def close(self): self.ctx.close()

def base_state(**cfg):
    c = {'mode': '501', 'x01Out': 'double', 'cricketMarks': 3, 'killerNumbers': {}, 'inputStyle': 'numpad', 'setsToWin': 1, 'legsPerSet': 1,
         'x01Start': '501', 'leagueEnabled': False, 'leagueFormat': 'double', 'x01In': 'straight', 'bot': '0', 'handicap': False, 'starts': {}, 'koEnabled': False}
    c.update(cfg)
    return {'cfg': c, 'players': ['Nico', 'Alex'], 'roster': ['Nico', 'Alex', 'Max', 'Lisa'], 'league': {}, 'stats': {}, 'defaultsV': 2, 'rosterV': 2,
            'leagueSchedule': {'format': 'double', 'players': [], 'fixtures': []}, 'activeGame': None, 'activeUndoStack': [], 'activeNumpadBuffer': ''}

def play_x01_leg(a, limit=60):
    """Spielt das laufende X01-Match zu Ende: Menschen checken aus, sobald möglich, sonst 100 bzw. 60."""
    for _ in range(limit):
        if a.vis('#winner-modal'): return True
        if a.p.evaluate('document.body.classList.contains("bot-turn")'):
            a.p.wait_for_timeout(250); continue
        if a.vis('#checkout-bar [data-co]'):
            a.p.locator('#checkout-bar [data-co]').last.click(); continue
        g = a.game(); p = g['players'][g['activeIdx']]
        a.enter(100 if p['score'] > 140 else (p['score'] - 40 if p['score'] > 40 else 0))
    return a.vis('#winner-modal')
