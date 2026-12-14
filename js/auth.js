// Login page (index.html): sign in, create account and request a password reset.

const $ = id => document.getElementById(id);
const SETUP_MSG = 'Setup problem: check SUPABASE_URL and SUPABASE_KEY in js/supabase.js, then reload.';

// A reset link that landed here by mistake goes to the reset page instead of logging the user in.
if (location.hash.includes('type=recovery')) location.replace('reset.html' + location.hash);

let mode = 'signin'; // 'signin' | 'signup' | 'forgot'

// Attach the handlers first so the links and form always respond, even if Supabase is misconfigured.
// setMode: switches the one login form between 'signin', 'signup' and 'forgot'
// by showing or hiding fields and changing the headings and button text.
function setMode(m) {
  mode = m;
  const signup = m === 'signup', forgot = m === 'forgot';
  $('nameRow').hidden = !signup;
  $('passRow').hidden = forgot;
  $('forgotRow').hidden = m !== 'signin';
  $('password').required = !forgot;
  $('password').autocomplete = signup ? 'new-password' : 'current-password';
  $('cardTitle').textContent = signup ? 'Create your account' : forgot ? 'Reset your password' : 'Welcome back';
  $('cardSub').textContent = signup ? 'Set up a login to start recording trees.'
    : forgot ? 'Enter your email and we will send you a link to choose a new password.'
    : 'Sign in to manage your tree records.';
  $('submitBtn').textContent = signup ? 'Create account' : forgot ? 'Send reset link' : 'Sign in';
  $('switchText').textContent = m === 'signin' ? 'New here?' : forgot ? 'Remembered it?' : 'Already have an account?';
  $('switchLink').textContent = m === 'signin' ? 'Create an account' : forgot ? 'Back to sign in' : 'Sign in';
  $('msg').textContent = ''; $('msg').className = '';
}
setMode('signin');

$('switchLink').onclick = e => { e.preventDefault(); setMode(mode === 'signin' ? 'signup' : 'signin'); };
$('forgotLink').onclick = e => { e.preventDefault(); setMode('forgot'); };

// Form submit: sends a reset link, creates an account or signs in, depending on the mode.
// Errors are shown under the form; a successful login opens trees.html.
$('authForm').onsubmit = async e => {
  e.preventDefault();
  const email = $('email').value.trim(), password = $('password').value;
  $('msg').textContent = ''; $('msg').className = '';
  try {
    if (mode === 'forgot') {
      const redirectTo = new URL('reset.html', location.href).href;
      const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) { $('msg').textContent = error.message; return; }
      $('msg').className = 'ok';
      $('msg').textContent = 'If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.';
      return;
    }
    const res = mode === 'signup'
      ? await db.auth.signUp({ email, password, options: { data: { full_name: $('fullName').value.trim() } } })
      : await db.auth.signInWithPassword({ email, password });
    if (res.error) { $('msg').textContent = res.error.message; return; }
    if (mode === 'signup' && !res.data.session) {
      $('msg').className = 'ok';
      $('msg').textContent = 'Account created. Check your email to confirm it, then sign in.';
      return;
    }
    location.href = 'trees.html';
  } catch (err) {
    console.error(err);
    $('msg').textContent = SETUP_MSG;
  }
};

// If already signed in, skip the login page.
try {
  db.auth.getSession().then(({ data }) => { if (data.session && !location.hash.includes('type=recovery')) location.href = 'trees.html'; });
} catch (err) {
  console.error(err);
  $('msg').textContent = SETUP_MSG;
}