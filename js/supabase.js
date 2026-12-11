// Paste your values from Supabase: Project Settings > API. Use the anon key only.
const SUPABASE_URL = 'https://sucyyvsbhyzhnipnezjq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_36CkfwoRgXCF0TGq_NRkVw_iwHqKxD4';
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Shows the Admin menu link only for admins (real protection is the RLS policies in Supabase).
async function revealAdminLink(userId) {
  const { data } = await db.from('profiles').select('role').eq('id', userId).single();
  if (data?.role === 'admin') ['adminLink', 'historyLink'].forEach(id => { const el = document.getElementById(id); if (el) el.hidden = false; });
}