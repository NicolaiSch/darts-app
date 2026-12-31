from helfer import *
url=serve(8831)
N=['Nico','Alex','Max','Lisa']
# Kontrast jedes sichtbaren Textes gegen den tatsächlichen Hintergrund
JS='''()=>{const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
const px=c=>{cv.clearRect(0,0,1,1);cv.fillStyle=c;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
const L=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);const bad=[];
const dlg=[...document.querySelectorAll('[role=dialog]')].find(e=>e.offsetParent);
for(const e of (dlg||document.body).querySelectorAll('*')){if(!e.offsetParent||e.closest('svg,:disabled,option')||!e.checkVisibility({checkOpacity:true}))continue;
const own=[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())||e.matches('select');if(!own)continue;
const st=[];let op=1;for(let x=e;x;x=x.parentElement){const s=getComputedStyle(x);st.push(px(s.backgroundColor));op*=+s.opacity;}
if(op<1)continue;let bg=[255,255,255,1];for(const c of st.reverse())bg=over(c,bg);const fg=over(px(getComputedStyle(e).color),bg);
const a=L(fg),b=L(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<4)bad.push([e.textContent.trim().slice(0,22),+k.toFixed(2),e.id||e.className.slice(0,50)]);}
return bad}'''
with sync_playwright() as pw:
    b=pw.chromium.launch()
    a=App(b,url,state=base_state()); T=lambda:a.p.evaluate('[document.documentElement.dataset.theme,getComputedStyle(document.body).backgroundColor,document.querySelector("meta[name=theme-color]").content]')
    check('Standard dunkel',T()==['dark','rgb(0, 0, 0)','#000000'],T()); check('Schalter an',a.p.is_checked('#cfg-theme'))
    (a.click('#settings-btn'), a.click('label:has(#cfg-theme)'), a.click('#settings-close-btn')); check('hell nach Umschalten',T()==['light','rgb(242, 242, 247)','#f2f2f7'],T())
    a.p.reload(); check('bleibt hell nach Neuladen',T()[0]=='light' and not a.p.is_checked('#cfg-theme'))
    early=a.p.evaluate("[...document.head.querySelectorAll('script')].length"); check('früh angewendet',early==1)
    a.mode('x01'); a.click('#start-match-btn'); a.enter(26); a.p.wait_for_timeout(200)
    check('hell im Match, U-Boot ohne Abdunklung',T()[0]=='light')
    a.p.reload(); check('hell nach Neuladen im Match',T()[0]=='light')
    a.click('#match-exit-btn'); a.click('#confirm-leave-btn') if a.vis('#confirm-leave-btn') else a.click('#confirm-action-btn') if a.vis('#confirm-action-btn') else None
    check('keine Fehler',not a.errors,a.errors); a.close()
    a=App(b,url,state=base_state(theme='light')); (a.click('#settings-btn'), a.click('label:has(#cfg-theme)'), a.click('#settings-close-btn')); check('zurück zu dunkel',a.state()['cfg']['theme']=='dark' and a.p.evaluate('getComputedStyle(document.body).backgroundColor')=='rgb(0, 0, 0)'); a.close()
    for th in('light','dark'):
        bad={}
        def scan(a,n):
            a.p.mouse.move(0,0); a.p.wait_for_timeout(250)
            for x in a.p.evaluate(JS): bad.setdefault(str(x),n)
        for m in ['501','elim','cricket','atc','shanghai','halfit','killer','catch40','bulljagd','chaos','challenger']:
            s=base_state(mode=m,x01Start='501',theme=th); s['players']=s['roster']=N
            a=App(b,url,state=s); a.p.emulate_media(reduced_motion='reduce')
            if m=='501': scan(a,'start')
            a.mode('x01' if m=='501' else m); scan(a,m+' setup'); a.click('#start-match-btn'); scan(a,m)
            if m=='501':
                a.click('#input-toggle-btn'); scan(a,'pfeile'); a.click('[data-dart-mult="3"][data-dart-val="20"]'); scan(a,'pfeile2'); a.click('#new-leg-btn'); scan(a,'dialog')
            elif a.vis('#input-special-panel'):
                a.p.locator('#input-special-panel button:enabled').first.click(); scan(a,m+' getroffen')
            a.close()
        s=base_state(theme=th,mode='301',x01Start='301',handicap=True,starts={'Nico':40,'Alex':40}); a=App(b,url,state=s); a.click('#nav-rules-btn'); scan(a,'regeln'); a.click('#nav-setup-btn'); a.mode('x01'); scan(a,'handicap'); a.click('#start-match-btn'); scan(a,'checkout'); a.click('#checkout-bar [data-co="1"]'); a.p.wait_for_timeout(700); scan(a,'sieger'); a.close()
        for k in('leagueEnabled','koEnabled'):
            s=base_state(theme=th,**{k:True}); s['players']=s['roster']=N; a=App(b,url,state=s); a.mode('x01'); a.click('#setup-league-btn'); scan(a,k); a.close()
        check(f'Kontrast {th}: alles mind. 4:1',not bad,''); [print('   ',v,k) for k,v in bad.items()]
    b.close()
print(f'\n{sum(r for _, r in results)}/{len(results)} bestanden')
