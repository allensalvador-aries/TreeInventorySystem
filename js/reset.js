// Reset page (reset.html): lets a user choose a new password from the emailed link.

const $ = id => document.getElementById(id);
let ready = false;

// Supabase signs the user in temporarily when they open the emailed link and fires this event.
// Shows the new-password form once Supabase confirms the reset link.
db.auth.onAuthStateChange(event => {
  if (event === 'PASSWORD_RECOVERY') {
    ready = true;
    $('status').hidden = true;
    $('resetForm').hidden = false;
  }
});

// If the link is not confirmed within 3 seconds, tell the user it is invalid or expired.
setTimeout(() => {
  if (!ready) {
    $('status').textContent = 'This reset link is invalid or has expired. Go back to sign in and request a new one.';
    $('status').className = 'bad';
  }
}, 3000);

// Saves the new password: checks both entries match, updates the account,
// signs out and returns to the login page.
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