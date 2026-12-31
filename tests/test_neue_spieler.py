from helfer import *
from datenbank_nachbau import Fire
import time
url=serve(8971)
with sync_playwright() as pw:
    b=pw.chromium.launch(); f=Fire()
    def phone(who):
        a=App(b,url,state=base_state(),w=390,h=844); a.ctx.route('https://firestore.googleapis.com/**',lambda r:f.handle(who,r)); a.p.click('#settings-btn'); a.p.fill('#cloud-input','TESTCODE2345'); a.p.click('#cloud-connect-btn'); a.p.wait_for_function("document.getElementById('cloud-status').textContent.startsWith('Verbunden')"); a.p.click('#settings-close-btn'); return a
    def add(a,n): a.p.fill('#new-player-name',n); a.click('#add-player-btn')
    def wait(a,n,st='attached',ms=14000):
        t=time.time()
        try: a.p.wait_for_selector(f'[data-roster-toggle="{n}"]',state=st,timeout=ms); return round(time.time()-t,1)
        except Exception: return None
    A=phone('A'); B=phone('B'); A.mode('x01'); B.mode('cricket')
    B.p.fill('#new-player-name','halb getippt'); add(A,'Tom'); d=wait(B,'Tom'); check('erscheint von selbst auf B',d is not None,d); print('Sekunden',d); check('Eingabe auf B bleibt',B.p.input_value('#new-player-name')=='halb getippt'); check('nicht automatisch ausgewählt','Tom' not in B.state()['players']); check('Regeln auf B unverändert',B.text('#setup-title')=='Cricket')
    B.p.click('[data-roster-toggle="Tom"]'); check('auswählbar','Tom' in B.state()['players']); B.p.click('[data-roster-toggle="Tom"]')
    B.p.fill('#new-player-name',''); add(B,'Eva'); check('auch umgekehrt',wait(A,'Eva') is not None)
    A.click('[data-roster-delete="Eva"]'); A.p.click('#confirm-action-btn'); A.p.wait_for_timeout(1200); A.p.click('#roster-edit-btn'); check('ausgewählter Spieler bleibt auf B',(B.p.wait_for_timeout(11000),'Eva' in B.state()['players'])[1])
    A.click('[data-roster-delete="Tom"]'); A.p.click('#confirm-action-btn'); check('Tippfehler verschwindet auch auf B',wait(B,'Tom','detached') is not None); A.p.click('#roster-edit-btn'); A.p.wait_for_timeout(800); add(A,'Tom'); check('neu angelegt kommt wieder',wait(B,'Tom') is not None)
    B.click('#start-match-btn'); B.p.wait_for_timeout(1500); f.log.clear(); B.p.wait_for_timeout(11500); check('im Match kein Nachsehen',not [x for x in f.log if x[0]=='B'],f.log)
    f.log.clear(); A.p.wait_for_timeout(21000); n=len([x for x in f.log if x[0]=='A' and x[1]=='GET']); check('nicht zu oft',n<=9,n); check('fehlerfrei',not A.errors and not B.errors,(A.errors,B.errors)); b.close()
print(sum(r for _,r in results),len(results))
