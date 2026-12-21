"""Opaque project addresses. Access is always derived from the current account."""
import json
import secrets
from pathlib import Path
from tinyleaf import projects, server
import collaboration, preferences, re


def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS project_urls (
        identity TEXT PRIMARY KEY, public_id TEXT NOT NULL UNIQUE
    )""")


def address(db,*key):
    identity = json.dumps(key, separators=(',', ':'))
    row = db.execute('SELECT public_id FROM project_urls WHERE identity=?', (identity,)).fetchone()
    if row:
        return row[0]
    db.execute('INSERT INTO project_urls VALUES (?,?) ON CONFLICT(identity) DO NOTHING',
               (identity, secrets.token_hex(12)))
    return db.execute('SELECT public_id FROM project_urls WHERE identity=?', (identity,)).fetchone()[0]

def addresses(db, user, base):
    uid = user['id']
    if user['state'] == 'owner':
        cfg = server._config
    else:
        root = base / 'members' / str(uid) / 'data'
        cfg = {'project_path': root / 'Welcome', 'config_dir': root / 'config'}

    result = {}
    main = Path(cfg['project_path'])
    store = projects.store(cfg)
    names = [main.name]
    if store.is_dir() and not store.is_symlink() and not store.parent.is_symlink():
        names.extend(entry.name for entry in store.iterdir() if entry.is_dir())
    for name in names:
        path = collaboration.source_path(user, name)
        if path:
            st = path.stat()
            result[name] = address(db,uid, name, st.st_dev, st.st_ino)

    # Share the original URL between the owner and authorized collaborators.
    for room in collaboration.rooms(db, uid):
        source = db.execute('SELECT owner,project,device,inode FROM shared_sources WHERE team=?',
                            (room['id'],)).fetchone()
        result[room['name']] = address(db,*source) if source else address(db,'team', room['id'])
    return result

def editable(db,user,name):
    """Resolve only this user's private namespace or an active editor grant."""
    if not isinstance(name,str) or not name or len(name)>512:return None
    uid=user['id']
    if preferences.trashed(db,uid,name):return None
    if re.fullmatch(r'team-[a-f0-9]{32}',name):
        rooms=collaboration.rooms(db,uid,name)
        if not rooms or rooms[0]['access'] not in ('owner','edit'):return None
        team=rooms[0]['id']
        src=db.execute("""SELECT s.*,u.id,u.state FROM shared_sources s
            JOIN users u ON u.id=s.owner WHERE s.team=?""",(team,)).fetchone()
        if not src:return address(db,'team',team)
        if preferences.trashed(db,src['owner'],src['project']):return None
        path=collaboration.source_path(src,src['project'])
        if not path:return None
        st=path.stat()
        if (st.st_dev,st.st_ino)!=(src['device'],src['inode']):return None
        return address(db,src['owner'],src['project'],st.st_dev,st.st_ino)
    path=collaboration.source_path(user,name)
    if not path:return None
    st=path.stat()
    return address(db,uid,name,st.st_dev,st.st_ino)
