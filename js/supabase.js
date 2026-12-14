// Connects the app to Supabase and holds the helper shared by the pages.

// Paste your values from Supabase: Project Settings > API. Use the anon key only.
const SUPABASE_URL = 'https://sucyyvsbhyzhnipnezjq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_36CkfwoRgXCF0TGq_NRkVw_iwHqKxD4';
// db is the single Supabase client that every other script uses for login and data.
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Shows the Admin menu link only for admins (real protection is the RLS policies in Supabase).
// revealAdminLink: looks up the user's role and unhides the Admin and History links for admins.
async function revealAdminLink(userId) {
  const { data } = await db.from('profiles').select('role').eq('id', userId).single();
  if (data?.role === 'admin') ['adminLink', 'historyLink'].forEach(id => { const el = document.getElementById(id); if (el) el.hidden = false; });
}