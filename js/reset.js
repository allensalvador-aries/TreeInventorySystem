const $ = id => document.getElementById(id);
let ready = false;

// Supabase signs the user in temporarily when they open the emailed link and fires this event.
db.auth.onAuthStateChange(event => {
  if (event === 'PASSWORD_RECOVERY') {
    ready = true;
    $('status').hidden = true;
    $('resetForm').hidden = false;
  }
});

setTimeout(() => {
  if (!ready) {
    $('status').textContent = 'This reset link is invalid or has expired. Go back to sign in and request a new one.';
    $('status').className = 'bad';
  }
}, 3000);

$('resetForm').onsubmit = async e => {
  e.preventDefault();
  $('msg').textContent = ''; $('msg').className = '';
  const password = $('newPass').value;
  if (password !== $('confirmPass').value) { $('msg').textContent = 'The passwords do not match.'; return; }
  const { error } = await db.auth.updateUser({ password });
  if (error) { $('msg').textContent = error.message; return; }
  $('msg').className = 'ok';
  $('msg').textContent = 'Password updated. Taking you to sign in...';
  await db.auth.signOut();
  setTimeout(() => { location.href = 'index.html'; }, 1800);
};