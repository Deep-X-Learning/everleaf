import sys,getpass,os
from contextlib import closing
import accounts
if not os.isatty(0) or len(sys.argv)>2:sys.exit('Run reset-password [email] in an interactive terminal.')
with closing(accounts.connect()) as db,db:
    row=(db.execute("SELECT id,email FROM users WHERE state='owner'") if len(sys.argv)==1 else
         db.execute('SELECT id,email FROM users WHERE email=?',(sys.argv[1].strip().lower(),))).fetchone()
    if not row:sys.exit('Account not found.')
    print('Set a new password and end existing sessions for',row['email'])
    print('Input is hidden. Press Ctrl+C to cancel.')
    try:
        while True:
            p=getpass.getpass('New password (8–72 characters): ')
            error=accounts.new_password_error(p,row['email'],english=True)
            if error:
                print(error)
                continue
            if p==getpass.getpass('Confirm password: '):
                break
            print('Passwords do not match. Try again.')
    except (EOFError,KeyboardInterrupt):
        sys.exit('\nCancelled. Password unchanged.')
    encoded=accounts.hasher.hash(p)
    db.execute('BEGIN IMMEDIATE')
    if not db.execute("""SELECT 1 FROM users WHERE id=? AND email=?
                        AND subject NOT LIKE 'retired:%'""",(row['id'],row['email'])).fetchone():
        sys.exit('Account changed. Password unchanged.')
    accounts.reset(db,row['id'],encoded)
print('Password updated. Sign in at https://papers.example.org/login')
