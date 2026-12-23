"""Pending suggestions use UTF-16 document offsets, never TeX markup."""
import hashlib,json,os,secrets,time
from pathlib import Path
from tinyleaf._vendor.httpserver import abort

def location(config,root):
    s=Path(root).stat()
    return Path(config['config_dir'])/('review-%x-%x.json'%(s.st_dev,s.st_ino))

def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()

def read(store):
    return json.loads(store.read_text()) if store.exists() else {}

def write(store,data):
    tmp=store.with_name('.tracking-'+secrets.token_hex(12))
    try:
        with tmp.open('x',encoding='utf8') as f:
            json.dump(data,f,ensure_ascii=False)
        os.replace(tmp,store)
    finally:tmp.unlink(missing_ok=True)

def units(text):
    return len(text.encode('utf-16-le'))//2

def slice16(raw,start,end):
    return raw[start*2:end*2].decode('utf-16-le')

def adjacent_edits(edits):
    # A single CodeMirror transaction can contain touching changes. Treat
    # them as one revision before calculating ranges against the old text.
    start,end,text=edits[0]
    parts=[text]
    for a,b,text in edits[1:]:
        if a!=end:
            yield start,end,''.join(parts)
            start=a
            parts=[]
        end=b
        parts.append(text)
    yield start,end,''.join(parts)

def revise(rows,edits,before,after,author,track):
    if track and len(edits)>1:
        edits=list(adjacent_edits(edits))
    # Walk backwards so every change uses the original batch coordinates.
    raw=before.encode('utf-16-le')
    now=int(time.time())
    for start,end,text in reversed(edits):
        delta=units(text)-(end-start)
        lo,hi=start,end
        same=[]
        left=[];right=[]
        # Typing at a deletion anchor inserts before it. An exact undo
        # instead cancels the pending deletion(s) at that position.
        restore=not track and start==end and text and text==''.join(
            r['old'] for r in rows if r['from']==r['to']==start)
        for r in rows:
            a,b=r['from'],r['to']
            # A direct replacement touching a deletion edits only its
            # neighbor. Keep that deletion pending at the same boundary.
            deletion=a==b and start<=a<=end and (track or restore)
            overlap=(a<end and b>start) or deletion
            join=track and r['author']==author and now-r['stamp']<=30 and (b==start or a==end)
            if overlap or join:
                same.append(r)
                lo=min(lo,a);hi=max(hi,b)
            elif a>=end:
                r['from']+=delta;r['to']+=delta
                right.append(r)
            else:
                left.append(r)
        if track or same:
            parts=[];p=lo
            for r in same:
                parts.extend([slice16(raw,p,r['from']),r['old']]);p=r['to']
            old=''.join(parts)+slice16(raw,p,hi)
            new=slice16(raw,lo,start)+text+slice16(raw,end,hi)
            if old!=new:
                left.append({'id':secrets.token_hex(12),'author':author,'stamp':now,
                  'from':lo,'to':hi+delta,'old':old,'new':new})
        if same:raw=raw[:start*2]+text.encode("utf-16-le")+raw[end*2:]
        # Preserve original order even when several deletions now coincide.
        rows=left+right
    return validate_rows(rows,after)

def validate_rows(rows,after):
    raw=after.encode('utf-16-le')
    last=0;line=1
    for r in rows:
        if slice16(raw,r['from'],r['to'])!=r['new']:abort(409,'Suggestion moved. Reload the document.')
        line+=slice16(raw,last,r['from']).count('\n')
        last=r['from']
        r['line']=line
    return rows

def decide(rows,decision):
    if not isinstance(decision,dict) or decision.get('action') not in ('accept','reject'):abort(400,'Invalid decision')
    ids=decision.get('ids')
    if not isinstance(ids,list) or not ids or not all(isinstance(i,str) for i in ids):abort(400,'Invalid selection')
    ids=set(ids)
    target=[r for r in rows if r['id'] in ids]
    if len(target)!=len(ids):abort(409,'Suggestions changed. Review the latest version.')
    # Rows are ordered and disjoint. Rejection restores only selected rows.
    # A deletion has zero width and can share an endpoint with a replacement.
    # Treating the undo as ordinary typing would merge that neighbor into it.
    remaining=[];edits=[];shift=0
    for r in rows:
        if r['id'] not in ids:
            remaining.append({**r,'from':r['from']+shift,'to':r['to']+shift})
        elif decision['action']=='reject':
            edits.append([r['from'],r['to'],r['old']])
            shift+=units(r['old'])-(r['to']-r['from'])
    return remaining,edits
