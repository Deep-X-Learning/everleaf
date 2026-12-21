"""Initialize one empty instance. Password comes from TTY or private stdin."""
import getpass, secrets, sys, time
from contextlib import closing
import accounts

email=sys.argv[1].strip().lower()
if not accounts.EMAIL.fullmatch(email):sys.exit('Invalid owner email')
while True:
    password=getpass.getpass('New owner password: ') if sys.stdin.isatty() else sys.stdin.readline().rstrip('\r\n')
    error=accounts.new_password_error(password,email,english=True)
    if not error and sys.stdin.isatty() and password!=getpass.getpass('Confirm password: '):
        error='Passwords do not match.'
    if not error:break
    if not sys.stdin.isatty():sys.exit(error)
    print(error,file=sys.stderr)
accounts.setup()
with closing(accounts.connect()) as db,db:
    db.execute('BEGIN IMMEDIATE')
    if db.execute('SELECT 1 FROM users LIMIT 1').fetchone():sys.exit('Existing users, refusing initialization')
    now=int(time.time())
    uid=db.execute("INSERT INTO users(subject,email,note,state,created,updated) VALUES(?,?,'','owner',?,?)",
        ('local:'+secrets.token_hex(16),email,now,now)).lastrowid
    accounts.reset(db,uid,accounts.hasher.hash(password))
