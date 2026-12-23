"""Account-private extension conversations. Resolve access on every operation."""
import json, re, time
from contextlib import closing
from tinyleaf._vendor.httpserver import JSONResponse
import project_urls

def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS extension_chats(
        user_id INTEGER NOT NULL, project TEXT NOT NULL, plugin TEXT NOT NULL,
        mode TEXT NOT NULL, chat TEXT NOT NULL, version INTEGER NOT NULL,
        changed INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
        PRIMARY KEY(user_id,project,plugin,mode,chat))""")

def handle(req,me,connect,base):
    def reply(data,status=200):
        return JSONResponse(data,status_code=status,headers={'Cache-Control':'no-store'})
    uid=me['id']
    if req.headers.get('x-workspace-id')!=str(uid):return reply({},403)
    try:
        d=req.json()
        name,plugin,mode,op=(d[k] for k in ('project','plugin','mode','op'))
        if not isinstance(name,str) or plugin not in ('codex','claude') or mode not in ('web','local','web-manual','local-manual'):
            return reply({},400)
        with closing(connect()) as db,db:
            if op=='uninstall':
                db.execute('DELETE FROM extension_chats WHERE user_id=? AND plugin=?',(uid,plugin))
                return reply({})
            # Resolve the current grant and read the version and transcript
            # in one snapshot, including when another tab saves concurrently.
            # Even the first load can allocate an opaque project ID.
            db.execute('BEGIN IMMEDIATE')
            pid=project_urls.editable(db,me,name)
            if not pid:
                return reply({},403)
            if op=='authorize':return reply({}) if pid==d.get('projectId') else reply({},403)
            key=(uid,pid,plugin,mode)
            where=' WHERE user_id=? AND project=? AND plugin=? AND mode=?'
            chat=d.get('chat')
            if chat is not None and not isinstance(chat,str):return reply({},400)
            if op=='load':
                rows=[dict(r) for r in db.execute("SELECT chat,title,version,changed/1000000 AS changed, json_extract(body, '$.archived') IS 1 AS archived FROM extension_chats"+where+' ORDER BY changed DESC',key)]
                if chat is None:
                    chat=next((row['chat'] for row in rows if not row['archived']),None)
                row=db.execute('SELECT body FROM extension_chats'+where+' AND chat=?',key+(chat,)).fetchone()
                return reply(dict(projectId=pid,rows=rows,active=chat if row else None,body=json.loads(row[0]) if row else None))
            if d.get('projectId')!=pid or not re.fullmatch('[a-f0-9-]{36}',chat):return reply({},409)
            version=d['version']
            if type(version)!=int or not 0<=version<2**63-1:return reply({},400)
            match=where+' AND chat=? AND version=?'
            args=key+(chat,version)
            if op=='delete':
                if not db.execute('DELETE FROM extension_chats'+match,args).rowcount:return reply({},409)
                return reply({})
            if op!='save':return reply({},400)
            # Report a conflicting tab before suggesting the user delete history
            # to free space. BEGIN IMMEDIATE keeps this check valid until commit.
            current=db.execute('SELECT version FROM extension_chats'+where+' AND chat=?',key+(chat,)).fetchone()
            if version!=(current[0] if current else 0):return reply({},409)
            body=d['body']
            messages=body['messages']
            if not isinstance(messages,list) or not messages or not all(m['role'] in ('user','agent') and isinstance(m['content'],str) for m in messages):return reply({},400)
            custom=body.get('customTitle','')
            if not isinstance(custom,str) or len(custom)>120 or type(body.get('archived',False))!=bool:
                return reply({},400)
            title=custom.strip() or messages[0]['content'][:72]
            data=json.dumps(body,allow_nan=False,ensure_ascii=False,separators=(',',':'))
            if len(data.encode())>8000000:return reply({},413)
            values=(time.time_ns(),title,data)
            total=db.execute('SELECT sum(length(CAST(body AS BLOB))) FROM extension_chats WHERE user_id=? AND NOT (project=? AND plugin=? AND mode=? AND chat=?)',key+(chat,)).fetchone()[0] or 0
            if total+len(data.encode())>64000000:return reply({},413)
            if version:
                ok=db.execute('UPDATE extension_chats SET version=version+1,changed=?,title=?,body=?'+match,values+args)
            else:
                ok=db.execute('INSERT OR IGNORE INTO extension_chats VALUES(?,?,?,?,?,1,?,?,?)',key+(chat,)+values)
            return reply({'version':version+1}) if ok.rowcount else reply({},409)
    except (TypeError,KeyError,ValueError,IndexError,RecursionError,OSError):return reply({},400)
