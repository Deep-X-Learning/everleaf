"""Per-account project metadata. A restore is explicit, so an old client cannot reimport trash."""
from contextlib import closing
import json
import re
from tinyleaf._vendor.httpserver import JSONResponse


def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS preferences(
        user_id INTEGER NOT NULL, section TEXT NOT NULL, name TEXT NOT NULL,
        field TEXT NOT NULL, value TEXT NOT NULL,
        PRIMARY KEY(user_id,section,name,field))""")


    # Older clients only hid trashed projects. Repair outstanding grants before
    # serving any requests, including teams predating shared_sources.
    with db:
        db.execute('BEGIN IMMEDIATE')
        for room in db.execute("""SELECT t.id,t.owner,t.name,s.project FROM teams t
                LEFT JOIN shared_sources s ON s.team=t.id AND s.owner=t.owner""").fetchall():
            team,owner,name,source=room
            if source:
                # The dashboard uses the original source name, not the room ID.
                db.execute("""INSERT OR IGNORE INTO preferences
                    SELECT user_id,section,?,field,value FROM preferences
                    WHERE user_id=? AND section='item' AND name=? AND field='state'""",(source,owner,name))
                db.execute("DELETE FROM preferences WHERE user_id=? AND section='item' AND name=? AND field='state'",(owner,name))
            if trashed(db,owner,source or name):
                revoke(db,team)


def trashed(db,uid,name):
    return db.execute("""SELECT 1 FROM preferences WHERE user_id=? AND section='item'
        AND name=? AND field='state' AND value=?""",(uid,name,json.dumps('trash'))).fetchone() is not None


def revoke(db,team):
    # Keep the workspace, revision history, discussions and original URL.
    for table in ('viewer_links','link_users','team_links','reviewers','teammates'):
        db.execute('DELETE FROM '+table+' WHERE team=?',(team,))


def save_rows(db,uid,values,import_only):
    owned={}
    if any(section=='item' and field=='state' for _,section,_,field,_ in values):
        for team,name,source in db.execute("""SELECT t.id,t.name,s.project FROM teams t
                LEFT JOIN shared_sources s ON s.team=t.id AND s.owner=t.owner WHERE t.owner=?""",(uid,)):
            owned[name]=owned[source or name]=(team,source or name)
    sql='INSERT INTO preferences VALUES(?,?,?,?,?) ON CONFLICT(user_id,section,name,field) DO '
    sql+='NOTHING' if import_only else 'UPDATE SET value=excluded.value'
    for _,section,name,field,value in values:
        room=owned.get(name) if section=='item' and field=='state' else None
        if room:
            team,name=room
            # A stale browser cache cannot revoke newly granted permissions.
            if import_only and value==json.dumps('trash'):
                continue
        db.execute(sql,(uid,section,name,field,value))
        if section=='item' and field=='state' and value==json.dumps('trash') and trashed(db,uid,name):
            db.execute('DELETE FROM github_sync WHERE user_id=? AND project=?',(uid,name))
        if room and value==json.dumps('trash'):
            revoke(db,team)


def valid(row):
    if not isinstance(row,list) or len(row)!=4:return False
    section,name,field,value=row
    if not all(isinstance(s,str) and len(s)<=512 for s in row[:3]) or not name:return False
    if section=='item':
        if field=='state':return value in ('','trash','archive')
        if field=='alias':return isinstance(value,str) and len(value)<=512
        return re.fullmatch(r'tag-[a-zA-Z0-9-]+',field) and type(value)==bool
    if section=='tag' and not field and re.fullmatch(r'tag-[a-zA-Z0-9-]+',name):
        return value is None or (isinstance(value,dict) and value.get('id')==name
            and isinstance(value.get('name'),str) and len(value['name'])<=2048
            and isinstance(value.get('color'),str) and re.fullmatch('#[0-9a-fA-F]{6}',value['color']))
    return section=='pref' and not field and (value is None or isinstance(value,str) and len(value)<=4096)


def handle(req,uid,connect,failed):
    if req.method!='POST' or len(req.body)>2000000:return failed('Invalid preferences request',400)
    try:
        payload=req.json()
        if not isinstance(payload,dict) or payload.get('account')!=str(uid):return failed('Account changed. Reload the page.',403)
        rows=payload.get('rows',[])
        if not isinstance(rows,list) or len(rows)>20000 or not all(map(valid,rows)):
            return failed('Invalid preferences',400)
        values=[(uid,*row[:3],json.dumps(row[3],ensure_ascii=False)) for row in rows]
        with closing(connect()) as db,db:
            if values:
                db.execute('BEGIN IMMEDIATE')
                save_rows(db,uid,values,payload.get('importOnly'))
                count,size=db.execute('SELECT COUNT(*),sum(length(name)+length(field)+length(value)) FROM preferences WHERE user_id=?',(uid,)).fetchone()
                if count>30000 or size>4000000:
                    db.rollback()
                    return failed('Preferences storage limit reached',413)
            result=[]
            if payload.get('read'):
                result=[[s,n,f,json.loads(v)] for s,n,f,v in db.execute(
                    'SELECT section,name,field,value FROM preferences WHERE user_id=?',(uid,))]
            return JSONResponse(result,headers={'Cache-Control':'no-store'})
    except (ValueError,TypeError,RecursionError,UnicodeError):
        return failed('Invalid preferences',400)


def theme_page(db,uid,text):
    prefs={n:json.loads(v) for n,v in db.execute("""SELECT name,value FROM preferences
        WHERE user_id=? AND section='pref' AND name IN ('home-theme','desk-overall','tinyleaf-lang')""",(uid,))}
    theme=prefs.get('home-theme') or prefs.get('desk-overall')
    if theme not in ('light','system','dark'):theme='dark'
    for expr in ("pref('home-theme')||'light'","localStorage.getItem('home-theme')||'light'"):
        text=text.replace(expr,repr(theme))
    if prefs.get('tinyleaf-lang') in ('en','zh'):
        text=text.replace("pref('tinyleaf-lang')",repr(prefs['tinyleaf-lang']))
    return text
