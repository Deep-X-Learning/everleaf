"""Owner-managed API keys. No credentials are passed to browsers or project CLIs."""
import asyncio, os, re, secrets
from contextlib import closing
import aiohttp
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from tinyleaf._vendor.httpserver import JSONResponse, StreamingResponse
import accounts

URL={'claude':'https://api.anthropic.com/v1/messages','codex':'https://api.openai.com/v1/responses'}
HEADERS={'Cache-Control':'no-store'}
def response(data,status=200):
    return JSONResponse(data,status_code=status,headers=HEADERS.copy())

def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS group_ai(
      provider TEXT PRIMARY KEY, secret BLOB NOT NULL, models TEXT NOT NULL,
      enabled INTEGER NOT NULL, revision TEXT NOT NULL)""")

def cipher(create=False):
    path=accounts.BASE/'group-ai.key'
    if create and not path.exists():
        with os.fdopen(os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'wb') as f:
            f.write(AESGCM.generate_key(bit_length=256))
    return AESGCM(path.read_bytes())

def settings(db,owner):
    rows={r['provider']:r for r in db.execute('SELECT provider,enabled,revision FROM group_ai')}
    return {k:dict(enabled=bool(r['enabled']),revision=r['revision'])
            for k,r in rows.items() if owner or r['enabled']}

def update(db,d,key):
    db.execute('BEGIN IMMEDIATE')
    row=db.execute('SELECT * FROM group_ai WHERE provider=?',(key,)).fetchone()
    if d.get('revision')!=(row['revision'] if row else None):return response({},409)
    if d['op']=='remove':
        db.execute('DELETE FROM group_ai WHERE provider=?',(key,))
    else:
        token=d.get('token')
        if type(d.get('enabled')) is not bool:return response({},400)
        if token=='' and row:
            if bool(row['enabled'])==d['enabled']:return response(settings(db,True))
            blob=row['secret']
        else:
            if not isinstance(token,str) or not re.fullmatch(r'sk-[!-~]{12,500}',token) or (
                token.startswith('sk-ant-')!=(key=='claude')):return response({},400)
            nonce=secrets.token_bytes(12)
            blob=nonce+cipher(True).encrypt(nonce,token.encode(),key.encode())
        db.execute('INSERT OR REPLACE INTO group_ai VALUES(?,?,?,?,?)',
                   (key,blob,'[]',d['enabled'],secrets.token_hex(12)))
    return response(settings(db,True))

def check_content(value):
    if isinstance(value,list):
        for v in value:check_content(v)
    if not isinstance(value,dict):return
    # No stored provider resources, remote images, or tool servers.
    if value.keys() & {'file_id','container_id','file_url','server_url','item_id','prompt_id'}:raise ValueError()
    if value.get('type') in ('item_reference','file','url','input_file','container_upload','document'):raise ValueError()
    if 'image_url' in value and not str(value['image_url']).startswith('data:image/'):raise ValueError()
    for v in value.values():check_content(v)

def payload_for(key,p):
    if not isinstance(p,dict):raise ValueError()
    common={'model','stream','tools','tool_choice','temperature','top_p'}
    if key=='claude':
        allowed=common|{'messages','system','max_tokens','stop_sequences','thinking','output_config','cache_control','top_k'}
        if not isinstance(p.get('messages'),list):raise ValueError()
    else:
        allowed=common|{'input','instructions','reasoning','text','include','max_output_tokens','parallel_tool_calls','truncation'}
        if not isinstance(p.get('input'),(list,str)):raise ValueError()
    out={k:v for k,v in p.items() if k in allowed}
    if key=='codex':out['store']=False
    for tool in out.get('tools',[]):
        if not isinstance(tool,dict):raise ValueError()
        if key=='claude':
            if 'type' in tool or 'input_schema' not in tool:raise ValueError()
        elif tool.get('type')=='namespace':
            if any(t.get('type') not in ('function','custom') for t in tool['tools']):raise ValueError()
        elif tool.get('type') not in ('function','custom'):raise ValueError()
    for k in ('input','messages','system'):check_content(out.get(k))
    return out

async def list_models(key,headers):
    url=URL[key].rsplit('/',1)[0]+'/models'
    ids={}
    params={}
    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=8)) as client:
            while True:
                async with client.get(url,headers=headers,params=params,allow_redirects=False) as upstream:
                    if upstream.status!=200:return response({},502)
                    page=await upstream.json()
                for item in page['data']:
                    model=item.get('id')
                    if isinstance(model,str) and model.strip():ids[model]=None
                if key!='claude' or not page.get('has_more'):break
                cursor=page.get('last_id')
                if not cursor or cursor==params.get('after_id'):return response({},502)
                params={'after_id':cursor}
        return response({'models':list(ids)})
    except (aiohttp.ClientError,asyncio.TimeoutError,KeyError,TypeError,ValueError,AttributeError):
        return response({},502)

async def handle(req,me,permitted):
    try:
        d=req.json()
        owner=me['state']=='owner'
        if me['state'] not in ('approved','owner'):return response({},403)
        key=d.get('provider')
        with closing(accounts.connect()) as db,db:
            if d['op']=='status':return response(settings(db,owner))
            if key not in URL:return response({},400)
            if d['op'] in ('save','remove'):
                if not owner or req.headers.get('x-account-context')!=accounts.account_context(me):return response({},403)
                return update(db,d,key)
            listing=d['op']=='models'
            if not listing and (d['op']!='infer' or not isinstance(d.get('project'),str)
                                or not permitted(d['project'],d['projectId'])):return response({},403)
            row=db.execute('SELECT * FROM group_ai WHERE provider=? AND enabled=1',(key,)).fetchone()
            if not row or row['revision']!=d.get('revision'):return response({},409)
            if not listing:
                data=payload_for(key,d['payload'])
                if not isinstance(data.get('model'),str) or not data['model'].strip():return response({},400)
            blob=row['secret']
            token=cipher().decrypt(blob[:12],blob[12:],key.encode()).decode()
        headers={'Authorization':'Bearer '+token} if key=='codex' else {'x-api-key':token,'anthropic-version':'2023-06-01'}
        if listing:return await list_models(key,headers)
        if key=='claude' and re.fullmatch('[a-z0-9,-]{1,500}',d.get('beta') or ''):headers['anthropic-beta']=d['beta']
    except (KeyError,TypeError,ValueError,AttributeError,RecursionError):return response({},400)
    except Exception:return response({},503)
    client=aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=190,sock_connect=15))
    try:
        upstream=await client.post(URL[key],headers=headers,json=data,allow_redirects=False)
        if upstream.status!=200 or upstream.content_type not in ('application/json','text/event-stream'):
            await client.close()
            return response({},upstream.status if 400<=upstream.status<600 else 502)
    except BaseException as exc:
        await client.close()
        if isinstance(exc,asyncio.CancelledError):raise
        return response({},502)
    async def stream():
        try:
            async for chunk in upstream.content.iter_chunked(16384):
                yield chunk
        except (aiohttp.ClientError,asyncio.TimeoutError):return
        finally:await client.close()
    return StreamingResponse(stream(),content_type=upstream.content_type,headers=HEADERS.copy(),background=client.close)
