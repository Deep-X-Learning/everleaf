import sys,getpass,os
from contextlib import closing
import accounts
if not os.isatty(0) or len(sys.argv)>2:sys.exit('请在 SSH 终端运行 reset-password [邮箱]')
with closing(accounts.connect()) as db,db:
    row=(db.execute("SELECT id,email FROM users WHERE state='owner'") if len(sys.argv)==1 else
         db.execute('SELECT id,email FROM users WHERE email=?',(sys.argv[1].strip().lower(),))).fetchone()
    if not row:sys.exit('找不到账号')
    print('设置本站密码并注销旧会话：',row['email'])
    print('输入时屏幕不会显示字符。按 Ctrl+C 可取消。')
    try:
        while True:
            p=getpass.getpass('新密码（8–72 个字符，请避免常见密码）：')
            error=accounts.new_password_error(p,row['email'])
            if error:
                print(error)
                continue
            if p==getpass.getpass('再次输入：'):
                break
            print('两次输入不一致，请重新设置。')
    except (EOFError,KeyboardInterrupt):
        sys.exit('\n已取消，密码未修改。')
    encoded=accounts.hasher.hash(p)
    db.execute('BEGIN IMMEDIATE')
    if not db.execute("""SELECT 1 FROM users WHERE id=? AND email=?
                        AND subject NOT LIKE 'retired:%'""",(row['id'],row['email'])).fetchone():
        sys.exit('账号已变更，密码未修改。')
    accounts.reset(db,row['id'],encoded)
print('密码已更新。请访问 https://papers.example.org/login')
