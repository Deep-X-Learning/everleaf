"""Gmail submission for the lab's account emails."""
from pathlib import Path
from email.message import EmailMessage
import getpass
import json
import os
import re
import smtplib
import ssl
import sys
import tempfile

CONFIG = Path.home()/'.config'/'latex-workspace'/'gmail.json'

def deliver(address, password, recipient=None, url=None, notice=None):
    with smtplib.SMTP_SSL('smtp.gmail.com',465,context=ssl.create_default_context(),timeout=12) as smtp:
        smtp.login(address,password)
        if recipient:
            message=EmailMessage()
            message['From']=address
            message['To']=recipient
            if notice:
                message['Subject']='课题组 LaTeX 工作区 · 邮箱验证'
                message.set_content(notice)
                smtp.send_message(message)
                return
            message['Subject']='课题组 LaTeX 工作区 · 重置密码'
            message.set_content(
                '你收到这封邮件，是因为有人申请重置 papers.example.org 的课题组工作区密码。\n\n'
                '请在 30 分钟内打开以下一次性链接，为本站账号设置新密码。请勿转发。\n'
                +url+'\n\n若你没有申请，请忽略此邮件。你的密码不会更改。\n')
            smtp.send_message(message)

def send(recipient,url):
    config=json.loads(CONFIG.read_text())
    deliver(config['address'],config['password'],recipient,url)

if __name__=='__main__':
    if not sys.stdin.isatty():sys.exit('请在 SSH 终端运行。')
    address=input('发件 Gmail 地址：').strip().lower()
    if not re.fullmatch(r'[a-z0-9.]+@gmail[.]com',address):sys.exit('请填写有效的 @gmail.com 地址。')
    password=getpass.getpass('Google 的 16 位应用专用密码（输入时不显示）：').replace(' ','')
    if not re.fullmatch('[a-zA-Z0-9]{16}',password):sys.exit('格式错误，未保存。')
    try:
        deliver(address,password)
    except smtplib.SMTPAuthenticationError:
        sys.exit('Gmail 拒绝登录，请核对邮箱与应用专用密码。未保存。')
    except OSError:
        sys.exit('无法连接 Gmail，未保存。请检查网络后重试。')
    CONFIG.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
    with tempfile.NamedTemporaryFile(mode='w',dir=CONFIG.parent,delete=False) as f:
        json.dump(dict(address=address,password=password),f)
    os.replace(f.name,CONFIG)
    print('Gmail 登录验证成功，配置立即生效。请在找回密码页用自己的邮箱测试收信。')

def verify_address(recipient,operation,code,target=None):
    config=json.loads(CONFIG.read_text())
    if operation=='register':
        text=f'你的 Everleaf 注册验证码为 {code}，10 分钟内有效。请在 papers.example.org 注册页输入，不要转发。若非本人申请，请忽略此邮件。'
        return deliver(config['address'],config['password'],recipient,notice=text)
    action={'add':'添加此邮箱','primary':'将此邮箱设为主邮箱','approve':f'将主邮箱更改为 {target}'}[operation]
    text=f'有人在 papers.example.org 的 Everleaf 课题组工作区申请{action}。\n\n验证码为 {code}，10 分钟内有效，仅限本人在本站账户设置页输入。请勿转发。若非本人操作，请忽略此邮件。'
    deliver(config['address'],config['password'],recipient,notice=text)
