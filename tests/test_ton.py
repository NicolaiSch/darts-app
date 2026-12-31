from helfer import *
url=serve(8795)
SPY='''window.__played=[];const st=AudioBufferSourceNode.prototype.start,sp=AudioBufferSourceNode.prototype.stop;const dec=BaseAudioContext.prototype.decodeAudioData;
AudioBufferSourceNode.prototype.start=function(t){__played.push([Math.round(this.buffer.duration*10)/10,+(t-this.context.currentTime).toFixed(2)]);return st.call(this,t)};
AudioBufferSourceNode.prototype.stop=function(){window.__stops=(window.__stops||0)+1;return sp.call(this)};'''
class SA(App):
    def __init__(s,b,url,state,**k):
        super().__init__(b,url,state=state,**k); s.p.add_init_script(SPY); s.p.reload()
    def played(s):
        s.p.wait_for_timeout(250); r=s.p.evaluate('(()=>{const r=__played;__played=[];return r})()'); return r
import subprocess
D={n:round(float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'{ROOT}/{f}.mp3'])),1) for n,f in dict(sub='uboot',bust='sound-bust',max='sound-180',checkout='sound-checkout',leg='sound-leg',set='sound-set').items()}
def names(r): return [min(D,key=lambda n:abs(D[n]-x[0])) for x in r]
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    a=SA(b,url,base_state(mode='301',x01Start='301',legsPerSet=2,setsToWin=2)); a.mode('x01'); a.p.wait_for_timeout(600); a.click('#start-match-btn'); a.played()
    def ev(what,want):
        r=a.played(); check(f'{what} -> {want}',names(r)==want,(names(r),r)); return r
    a.enter(180); ev('180',['max']); a.enter(60); ev('60',[]); a.enter(26); ev('26',['sub']); a.enter(60); ev('60',[])
    a.enter(180); ev('Bust Numpad',['bust']); a.enter(0); ev('No Score',[])
    a.enter(55); a.enter(0); a.played(); a.click('#checkout-bar [data-co="1"]')
    r=ev('Checkout + Leg',['checkout','leg']); check('Leg setzt nach dem Checkout ein',.9<r[1][1]-r[0][1]<1.1,r)
    a.click('#undo-btn'); check('Undo stoppt den Sound',a.p.evaluate('window.__stops||0')>=2)
    a.click('#checkout-bar [data-co="1"]'); a.played()
    a.enter(0); a.enter(180); a.enter(0); a.enter(81); a.enter(0); a.played(); a.click('#checkout-bar [data-co="1"]'); ev('Checkout + Set',['checkout','set'])
    a.click('#input-toggle-btn')
    for i in range(3): a.click('[data-dart-mult="3"][data-dart-val="20"]')
    a.played(); a.click('#darts-ok-btn'); ev('180 mit Einzelpfeilen',['max'])
    check('keine Fehler',not a.errors,a.errors); a.close()
    a=SA(b,url,base_state(mode='301',x01Start='301',handicap=True,starts={'Nico':40,'Alex':40})); a.mode('x01'); a.p.wait_for_timeout(500); a.click('#start-match-btn'); a.click('#input-toggle-btn'); a.played()
    a.click('[data-dart-mult="3"][data-dart-val="20"]'); ev('Bust Einzelpfeile',['bust']); a.click('[data-dart-mult="2"][data-dart-val="20"]'); ev('Checkout Einzelpfeile + Match',['checkout','set']); a.close()
    a=SA(b,url,base_state(mode='301',x01Start='301',x01Out='straight',handicap=True,starts={'Nico':180,'Alex':40},legsPerSet=2)); a.mode('x01'); a.p.wait_for_timeout(500); a.click('#start-match-btn'); a.played(); a.enter(180); ev('180 als Finish',['max','leg']); a.close()
    a=SA(b,url,base_state(mode='elim')); a.mode('elim'); a.p.wait_for_timeout(500); a.click('#start-match-btn'); a.played()
    for i in range(3): a.click('[data-dart-mult="3"][data-dart-val="20"]')
    a.click('#darts-ok-btn'); ev('Elimination 180',['max']); a.click('#darts-ok-btn')
    for i in range(3): a.click('[data-dart-mult="3"][data-dart-val="20"]')
    ev('Elimination überworfen',['bust']); a.close()
    a=SA(b,url,base_state(mode='301',x01Start='301',bot='80')); a.click('#settings-btn'); a.click('label:has(#cfg-sound)'); a.click('#settings-close-btn'); a.played()
    check('Schalter aus gespeichert',a.state()['cfg']['sound'] is False); a.mode('x01'); a.click('#start-match-btn'); a.enter(180); ev('Ton aus',[])
    a.p.reload(); check('Schalter bleibt aus',a.state()['cfg']['sound'] is False); a.close()
    # fehlende Dateien
    a=SA(b,url,base_state(mode='301',x01Start='301')); a.p.route('**/sound-*.mp3*',lambda r:r.fulfill(status=404)); a.mode('x01'); a.p.wait_for_timeout(400); a.click('#start-match-btn'); a.enter(180); a.enter(26); ev('Dateien fehlen: App läuft, U-Boot bleibt',['sub']); check('keine Fehler ohne Dateien',not a.errors,a.errors); a.close()
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
