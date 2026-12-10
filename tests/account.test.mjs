import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountAccount, errorMessage } from '../client/account-controller.js';
function setup(overrides = {}) {
  const doc = new JSDOM(readFileSync(new URL('../account.html', import.meta.url), 'utf8')).window.document;
  let observer;
  const service = { observe(cb) { observer = cb; cb(null); return () => {}; }, ...overrides };
  mountAccount(doc, service);
  doc.getElementById('email').value = 'member@example.com';
  doc.getElementById('password').value = 'a long passphrase';
  return { doc, emit: u => observer(u), submit: () => doc.getElementById('form').onsubmit({ preventDefault() {} }) };
}
test('email login clears password and safely renders identity', async () => {
  let credentials;
  const {doc, emit, submit} = setup({ login: async (...args) => { credentials=args; } });
  await submit();
  assert.equal(credentials[0], 'member@example.com');
  assert.equal(doc.getElementById('password').value, '');
  emit({email:'<img src=x onerror=alert(1)>', emailVerified:false});
  assert.equal(doc.getElementById('identity').children.length,0);
  assert.equal(doc.getElementById('guest').hidden,true);
});
test('reset accepts only email and gives generic confirmation', async () => {
  let email;
  const {doc,submit}=setup({reset:async e=>{email=e;}});
  doc.getElementById('reset').click();
  assert.equal(doc.getElementById('password').required,false);
  await submit();
  assert.equal(email,'member@example.com');
  assert.match(doc.getElementById('status').textContent,/If this email/);
});
test('double submission cannot duplicate an authentication request', async () => {
  let resolve, calls=0;
  const pending=new Promise(r=>{resolve=r;});
  const {submit}=setup({login:async()=>{calls++;await pending;}});
  const first=submit(); await submit(); assert.equal(calls,1); resolve(); await first;
});
test('account page offers sign-in only: no sign-up, Google or verification controls',() => {
  const html=readFileSync(new URL('../account.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/Create an account|Continue with Google|id="toggle"|id="google"|id="verify"/);
});
test('authentication errors give actionable guidance without raw Firebase codes', () => {
  // Product decision (commits 40f23d1/aee04e9): a missing account steers the
  // visitor to signup instead of silently failing — so these messages are
  // intentionally explicit about what happened.
  assert.match(errorMessage({code:'auth/user-not-found'}),/Incorrect email or password/);
  assert.match(errorMessage({code:'auth/invalid-credential'}),/Incorrect email or password/);
  assert.match(errorMessage({code:'auth/popup-closed-by-user'}),/cancelled/);
});
test('homepage removes demonstration access and fake submissions', () => {
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  // \b1234\b so the real contact phone URI (+92419230081234) is not a false positive.
  assert.doesNotMatch(html,/promptAdminPin|localStorage|submitted successfully|Message sent to society/);
  assert.doesNotMatch(html,/\b1234\b/);
  assert.doesNotMatch(html,/account\.html|profile-circle/);
  const dom=new JSDOM(html);
  for(const button of dom.window.document.querySelectorAll('button[type="submit"]')) assert.equal(button.disabled,true);
});
