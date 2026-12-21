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
                message['Subject']='Everleaf · Verify your email'
                message.set_content(notice)
                smtp.send_message(message)
                return
            message['Subject']='Everleaf · Reset your password'
            message.set_content(
                'Someone requested a password reset for your Everleaf account at papers.example.org.\n\n'
                'Open this single-use link within 30 minutes. Do not forward it.\n'
                +url+'\n\nIf you did not request this, ignore this email. Your password will stay the same.\n')
            smtp.send_message(message)

def send(recipient,url):
    config=json.loads(CONFIG.read_text())
    deliver(config['address'],config['password'],recipient,url)

if __name__=='__main__':
    if not sys.stdin.isatty():sys.exit('Run this command in an interactive terminal.')
    address=input('Sender Gmail address: ').strip().lower()
    if not re.fullmatch(r'[a-z0-9.]+@gmail[.]com',address):sys.exit('Enter a valid @gmail.com address.')
    password=getpass.getpass('Google app password (16 characters, input hidden): ').replace(' ','')
    if not re.fullmatch('[a-zA-Z0-9]{16}',password):sys.exit('Invalid format. Settings not saved.')
    try:
        deliver(address,password)
    except smtplib.SMTPAuthenticationError:
        sys.exit('Gmail rejected the credentials. Check your email and app password. Settings not saved.')
    except OSError:
        sys.exit('Could not connect to Gmail. Check the network and try again. Settings not saved.')
    CONFIG.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
    with tempfile.NamedTemporaryFile(mode='w',dir=CONFIG.parent,delete=False) as f:
        json.dump(dict(address=address,password=password),f)
    os.replace(f.name,CONFIG)
    print('Gmail sign-in succeeded. Test delivery by requesting a password reset for your own email.')

def verify_address(recipient,operation,code,target=None):
    config=json.loads(CONFIG.read_text())
    if operation=='register':
        text=f'Your Everleaf registration code is {code}. Enter it at papers.example.org within 10 minutes. Do not forward it. If you did not request it, ignore this email.'
        return deliver(config['address'],config['password'],recipient,notice=text)
    action={'add':'add this email address','primary':'make this your primary email address','approve':f'change your primary email address to {target}'}[operation]
    text=f'Someone requested to {action} on Everleaf at papers.example.org.\n\nYour verification code is {code}. Enter it in account settings within 10 minutes. Do not forward it. If you did not request it, ignore this email.'
    deliver(config['address'],config['password'],recipient,notice=text)
