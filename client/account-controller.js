export function errorMessage(error) {
  if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') return 'Sign-in cancelled. You can try again.';
  if (error?.code === 'auth/popup-blocked') return 'Allow popups for this site, then try again.';
  if (error?.code === 'auth/unauthorized-domain') return 'Sign-in is not configured for this domain. Please contact the society team.';
  if (error?.code === 'auth/too-many-requests') return 'Too many attempts. Please wait before trying again.';
  if (error?.code === 'auth/network-request-failed') return 'Check your internet connection and try again.';
  if (error?.code === 'auth/weak-password' || error?.code === 'auth/password-does-not-meet-requirements') return 'Use a password of at least 15 characters, with upper and lower case letters and numbers.';
  if (error?.code === 'auth/invalid-credential' || error?.code === 'auth/wrong-password') return 'Incorrect email or password. Double-check your details or reset your password.';
  if (error?.code === 'auth/user-not-found') return 'Incorrect email or password. Double-check your details or reset your password.';
  if (error?.code === 'auth/invalid-email') return 'Enter a valid email address.';
    if (error?.code === 'auth/operation-not-allowed') return 'Email/password sign-in is not enabled for this project. Contact the society team.';
  if (error?.code === 'auth/missing-password') return 'Please enter your password.';
  if (error?.code === 'auth/invalid-login-credentials') return 'Incorrect email or password. Double-check your details or reset your password.';
  // Show the actual Firebase error code so the admin/user can report it.
  if (error?.code) return `Error: ${error.code}. Check your details or try password reset.`;
  return 'Unable to complete the request. Check your details or try password reset.';
}
export function mountAccount(doc, service) {
  // Admin sign-in only: there is no sign-up and no Google sign-in here.
  const el = id => doc.getElementById(id);
  let mode = 'login', busy = false;
  function render(user) {
    el('guest').hidden = !!user;
    el('member').hidden = !user;
    el('password').value = '';
    if (user) el('identity').textContent = user.email || 'Signed in';
  }
  function setMode(next) {
    mode = next;
    el('title').textContent = mode === 'login' ? 'Admin sign in' : 'Reset your password';
    el('submit').textContent = mode === 'login' ? 'Sign in' : 'Send reset email';
    el('password-row').hidden = mode === 'reset';
    el('password').required = mode !== 'reset';
    el('reset').hidden = mode === 'reset';
    el('back').hidden = mode !== 'reset';
    el('password').value = '';
    el('status').textContent = '';
  }
  async function run(action) {
    if (busy) return;
    busy = true;
    doc.querySelectorAll('button').forEach(b => b.disabled = true);
    el('status').textContent = 'Please wait…';
    try { const message = await action(); el('status').textContent = message || ''; }
    catch (error) { el('status').textContent = errorMessage(error); }
    finally { busy = false; el('password').value = ''; doc.querySelectorAll('button').forEach(b => b.disabled = false); }
  }
  el('reset').onclick = () => setMode('reset');
  el('back').onclick = () => setMode('login');
  el('toggle-password').onclick = () => {
    const pwd = el('password'), icon = el('eye-icon');
    if (pwd.type === 'password') { pwd.type = 'text'; icon.className = 'fas fa-eye-slash'; el('toggle-password').setAttribute('aria-label', 'Hide password'); }
    else { pwd.type = 'password'; icon.className = 'fas fa-eye'; el('toggle-password').setAttribute('aria-label', 'Show password'); }
  };
  el('form').onsubmit = event => {
    event.preventDefault();
    if (!el('form').reportValidity()) return;
    const email = el('email').value.trim(), password = el('password').value;
    return run(async () => {
      if (mode === 'reset') { await service.reset(email); return 'If this email can receive a password reset, a link will arrive shortly. Check your spam folder too.'; }
      await service.login(email, password); return 'Signed in.';
    });
  };
  el('logout').onclick = () => run(async () => { await service.logout(); return 'Signed out.'; });
  el('status').textContent = '';
  return service.observe(render);
}
