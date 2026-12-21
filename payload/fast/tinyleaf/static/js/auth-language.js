// Signed-out pages have a browser preference independent of each account.
const authTranslations = new Map([["账户", "Account"],
  ["登录课题组工作区", "Sign in to Everleaf"],
  ["注册", "Register"],
  ["课题组工作区账号与 Overleaf 官网账号不互通", "Use your workspace account. Overleaf accounts are separate."],
  ["创建课题组工作区账号，请使用独立密码", "Create a workspace account with a unique password."],
  ["邮箱地址", "Email address"],
  ["邮箱验证码", "Email verification code"],
  ["6 位数字", "6 digits"],
  ["获取验证码", "Send code"],
  ["验证码 10 分钟内有效。", "The code expires in 10 minutes."],
  ["密码", "Password"],
  ["显示密码", "Show password"],
  ["隐藏密码", "Hide password"],
  ["至少 8 个字符，最多 72 个。请避免常见密码。", "Use 8–72 characters. Avoid common passwords."],
  ["申请说明（选填）", "Note to the administrator (optional)"],
  ["例如姓名、课题组或使用目的", "Your name, research group or intended use"],
  ["管理员会看到邮箱和申请说明。审批通过后即可使用独立工作区。", "The administrator will see your email and note. Your workspace becomes available after approval."],
  ["登录", "Sign in"],
  ["注册并提交申请", "Request access"],
  ["忘记密码？", "Forgot your password?"],
  ["还没有账号？", "New to Everleaf?"],
  ["已有账号？", "Already registered?"],
  ["源代码", "Source code"],
  ["登录 · 课题组 LaTeX 工作区", "Sign in · Everleaf"],
  ["发送中…", "Sending…"],
  ["重新获取", "Resend code"],
  ["验证码只适用于接收它的邮箱。", "The code is valid only for the address it was sent to."],
  ["发送失败，请稍后重试。", "Could not send the code. Please try again later."],
  ["已发送，请查收邮件。验证码 10 分钟内有效，未收到请检查垃圾邮件。", "Check your inbox and spam folder. The code expires in 10 minutes."],
  ["请重试", "Please try again."],
  ["登录页面已过期，请刷新后重试。", "This page expired. Reload and try again."],
  ["重置密码 · 课题组 LaTeX 工作区", "Reset password · Everleaf"],
  ["课题组 LaTeX 工作区 · 本站账号", "Everleaf workspace account"],
  ["重置密码", "Reset password"],
  ["输入注册邮箱，我们会发送密码重置链接。", "Enter your account email to receive a password reset link."],
  ["新密码", "New password"],
  ["确认新密码", "Confirm new password"],
  ["发送重置链接", "Send reset link"],
  ["重新申请链接", "Request a new link"],
  ["返回登录", "Back to sign in"],
  ["请稍后重试。", "Please try again later."],
  ["正在检查链接", "Checking link"],
  ["请稍候…", "Please wait…"],
  ["链接无法使用", "Link unavailable"],
  ["设置新密码", "Set a new password"],
  ["邮件服务尚未启用。提交注册邮箱后，请联系课题组管理员核实身份并领取重置链接。", "Email delivery is unavailable. Submit your account email, then contact the administrator to verify your identity and obtain a reset link."],
  ["申请重置链接", "Request reset link"],
  ["正在重置…", "Resetting…"],
  ["正在提交…", "Submitting…"],
  ["两次输入的密码不一致。", "Passwords do not match."],
  ["密码已重置", "Password reset"],
  ["已退出被重置账号的全部会话。此浏览器仍登录着另一个账号，请先退出该账号再登录。", "All sessions for this account have ended. Sign out of the other account in this browser before signing in again."],
  ["原有登录会话已退出，请用新密码登录。", "Previous sessions have ended. Sign in with your new password."],
  ["返回当前账号", "Return to current account"],
  ["请查收邮件", "Check your email"],
  ["若该邮箱关联了本站账号，你会收到一封邮件。请在 30 分钟内打开邮件中的重置链接。", "If this address belongs to an account, you will receive a reset link. Open it within 30 minutes."],
  ["申请已提交", "Request submitted"],
  ["请联系课题组管理员核实身份。管理员本人的密码可通过服务器终端重置。", "Contact your administrator to verify your identity. Administrators can reset their own password on the server."],
  ["网络连接失败，请重试。", "Connection failed. Try again."],
  ["邮箱或密码有误", "Incorrect email or password."],
  ["验证码错误或已失效，请检查邮箱或重新获取。", "Incorrect or expired code. Check your email or request a new code."],
  ["无法注册该邮箱，请登录或联系管理员。", "Cannot register this address. Sign in or contact the administrator."],
  ["请填写有效邮箱", "Enter a valid email address."],
  ["请输入有效邮箱", "Enter a valid email address."],
  ["请求频繁，请稍后再试。", "Too many requests. Try again later."],
  ["尝试频繁，请稍后再试", "Too many attempts. Try again later."],
  ["请求过多，请稍后重试。", "Too many requests. Try again later."],
  ["请稍后重新获取验证码。", "Wait before requesting another code."],
  ["本小时发送次数已达上限，请稍后再试。", "Hourly email limit reached. Try again later."],
  ["验证码发送失败，请稍后重试或联系管理员。", "Could not send the code. Try again later or contact the administrator."],
  ["请使用最新发送的验证码。", "Use the most recent code."],
  ["请输入邮箱收到的 6 位验证码。", "Enter the 6-digit code from your email."],
  ["验证码已失效，请重新获取。", "Code expired. Request a new code."],
  ["申请说明最多 300 字", "Use up to 300 characters for the note."],
  ["链接已失效或已使用，请重新申请。", "Link expired or already used. Request a new link."],
  ["新密码长度须为 8–72 个字符。", "Use 8–72 characters for your new password."],
  ["新密码不能包含邮箱地址或邮箱用户名。", "Avoid using your email address or username in your password."],
  ["新密码与邮箱过于相似，请换一个密码。", "Choose a password less similar to your email address."],
  ["{n} 秒后重发", "Resend in {n}s"]]);
const authChinese = new Map(Array.from(authTranslations, ([cn,en]) => [en,cn]));
const authLanguageButton = document.querySelector('#auth-language');
let authZh = false;
try { authZh = localStorage.getItem('everleaf-auth-language') === 'zh'; } catch {}
function authText(en) {
  return authZh ? authChinese.get(en) || en : en;
}
function authError(message) {
  if (!message || authZh) return message;
  if (message.startsWith('请使用英文字母')) return 'Use letters, digits and these symbols without spaces: ' + message.split('：')[1];
  return authTranslations.get(message) || (/\p{Script=Han}/u.test(message) ? 'Request failed. Please try again.' : message);
}
function renderAuthLanguage() {
  document.documentElement.lang = authZh ? 'zh-CN' : 'en';
  const translations = authZh ? authChinese : authTranslations;
  const translate = text => {
    const key = text.trim();
    if (translations.has(key)) return text.replace(key,translations.get(key));
    return text;
  };
  // Update labels in place so switching languages keeps the form and reset token.
  const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) walker.currentNode.data = translate(walker.currentNode.data);
  for (const attr of ['placeholder','aria-label']) {
    for (const el of document.querySelectorAll('main [' + attr + ']')) {
      el.setAttribute(attr,translate(el.getAttribute(attr)));
    }
  }
  document.title = translations.get(document.title) || document.title.split(' · ').map(translate).join(' · ');
  authLanguageButton.lang = authZh ? 'en' : 'zh-CN';
  authLanguageButton.textContent = authZh ? 'English' : '简体中文';
}
authLanguageButton.onclick = () => {
  authZh = !authZh;
  try { localStorage.setItem('everleaf-auth-language',authZh ? 'zh' : 'en'); } catch {}
  renderAuthLanguage();
};
renderAuthLanguage();
