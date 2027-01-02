import datetime,json,re,urllib.parse
D='projects/darts-by-nico/databases/(default)/documents'
class Fire:
    def __init__(s,code='TESTCODE2345'):
        s.db={f'{D}/gruppen/{code}':{'fields':{'aktiv':{'booleanValue':True}}}}; s.n=0; s.off=set(); s.lose=0; s.log=[]; s.before=None; s.read=0; s.page=200
        for d in s.db.values(): s.stamp(d)
    def stamp(s,d): s.n+=1; d.setdefault('createTime','2026-12-31T00:00:00Z'); d['updateTime']=f'2026-12-31T00:00:{s.n:09d}Z'
    def may(s,path,op):
        m=re.match(re.escape(D)+r'/gruppen/([^/]+)(?:/(spieler|ergebnisse)(?:/([^/]+))?)?$',path)
        if not m: return False
        c,k,i=m.groups()
        if not k: return op=='get' and len(c)>=10
        ok=len(c)>=10 and f'{D}/gruppen/{c}' in s.db
        return ok and not(k=='ergebnisse' and op=='update')
    def handle(s,who,route):
        r=route.request; u=urllib.parse.urlparse(r.url); q=urllib.parse.parse_qs(u.query); H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}
        if who in s.off: return route.abort()
        if r.method=='OPTIONS': return route.fulfill(status=200,headers=H)
        def out(st,j): route.fulfill(status=st,headers=H,content_type='application/json',body=json.dumps(j))
        err=lambda st,t:out(st,{'error':{'code':st,'message':t}})
        assert q['key']==['AIzaSyDWZ1H3FN9LbI81ES9-TE7oOsDwSV58tZg'] and u.path.startswith('/v1/')
        p=urllib.parse.unquote(u.path[4:]); s.log.append((who,r.method,p.split('documents')[1]))
        if r.method=='GET':
            if p.endswith('/spieler'):
                if not s.may(p,'list'): return err(403,'Missing or insufficient permissions.')
                d=[{'name':k,**v} for k,v in s.db.items() if k.startswith(p+'/')]; a=int(q.get('pageToken',['0'])[0]); e=a+2
                return out(200,{**({'documents':d[a:e]} if d else {}),**({'nextPageToken':str(e)} if e<len(d) else {})})
            if not s.may(p,'get'): return err(403,'Missing or insufficient permissions.')
            return out(200,{'name':p,**s.db[p]}) if p in s.db else err(404,f'Document "{p}" not found.')
        b=json.loads(r.post_data)
        if p.endswith(':batchGet'):
            if not all(s.may(x,'get') for x in b['documents']): return err(403,'Missing or insufficient permissions.')
            return out(200,[{'found':{'name':x,**s.db[x]},'readTime':'z'} if x in s.db else {'missing':x,'readTime':'z'} for x in b['documents']])
        if p.endswith(':runQuery'):
            q=b['structuredQuery']; base=p[:-len(':runQuery')]; c=q['from'][0]['collectionId']; w=q['where']['fieldFilter']
            if not s.may(f'{base}/{c}','list'): return err(403,'Missing or insufficient permissions.')
            assert w['op']=='GREATER_THAN_OR_EQUAL' and [o['field']['fieldPath'] for o in q['orderBy']]==['hochgeladen','__name__']
            d=sorted((v['fields']['hochgeladen']['timestampValue'],k) for k,v in s.db.items() if k.startswith(f'{base}/{c}/') and 'hochgeladen' in v['fields'])
            d=[x for x in d if x[0]>=w['value']['timestampValue']]
            if 'startAt' in q: v=q['startAt']['values']; d=[x for x in d if x>(v[0]['timestampValue'],v[1]['referenceValue'])]
            d=d[:min(q['limit'],s.page)]; s.read+=len(d)
            keep=[f['fieldPath'] for f in q.get('select',{}).get('fields',[])]
            return out(200,[{'document':{'name':k,'fields':{a:x for a,x in s.db[k]['fields'].items() if not keep or a in keep}},'readTime':'z'} for _,k in d] or [{'readTime':'z'}])
        if s.before: f=s.before; s.before=None; f()
        for w in b['writes']:
            x=w.get('delete') or w['update']['name']; op='delete' if 'delete' in w else 'update' if x in s.db else 'create'
            if not s.may(x,op) : return err(403,'Missing or insufficient permissions.') if x not in s.db or 'exists' not in w.get('currentDocument',{}) else err(409,'Document already exists')
            c=w.get('currentDocument',{})
            if c.get('exists') is False and x in s.db: return err(409,'Document already exists')
            if 'updateTime' in c and (x not in s.db or s.db[x]['updateTime']!=c['updateTime']): return err(400,'the stored version does not match the required base version')
        for w in b['writes']:
            if 'delete' in w: s.db.pop(w['delete']); continue
            d=s.db[w['update']['name']]={'fields':w['update']['fields']}; s.stamp(d)
            for t in w.get('updateTransforms',[]):
                assert t['setToServerValue']=='REQUEST_TIME'; d['fields'][t['fieldPath']]={'timestampValue':datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%fZ')}
        if s.lose: s.lose-=1; return route.abort()
        out(200,{'writeResults':[{}]*len(b['writes'])})
    def stats(s): return {v['fields']['name']['stringValue']:json.loads(v['fields']['daten']['stringValue']) for k,v in s.db.items() if '/spieler/' in k}
    def receipts(s): return sum('/ergebnisse/' in k and '/ergebnisse/m_' not in k and '/ergebnisse/reset_' not in k for k in s.db)
    def matches(s): return [json.loads(v['fields']['daten']['stringValue']) for k,v in s.db.items() if '/ergebnisse/m_' in k]
