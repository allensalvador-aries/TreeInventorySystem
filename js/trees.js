// Trees page (trees.html): lists, filters, adds, edits and deletes tree records
// and shows the species details panel.

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let trees = [], editId = null, speciesById = {}, currentId = null, meId = null, isAdmin = false;
// canEdit: decides whether this user gets the Edit and Delete buttons for a tree.
const canEdit = t => isAdmin || t.recorded_by === meId; // only the owner or an admin sees Edit and Delete

// Page start-up: requires a login, finds the user's role, then loads the dropdowns and the table.
(async () => {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { location.href = 'index.html'; return; }
  $('who').textContent = session.user.email;
  revealAdminLink(session.user.id);
  meId = session.user.id;
  const { data: prof } = await db.from('profiles').select('role').eq('id', meId).single();
  isAdmin = prof?.role === 'admin';
  await loadLookups();
  await loadTrees();
})();

$('logout').onclick = async () => { await db.auth.signOut(); location.href = 'index.html'; };

// loadLookups: fetches species and plots and fills the filter and form dropdowns.
async function loadLookups() {
  const [sp, pl] = await Promise.all([
    db.from('species').select('*').order('common_name'),
    db.from('plots').select('id,name').order('name')
  ]);
  (sp.data || []).forEach(s => speciesById[s.id] = s);
  const fill = (sel, list, label) => list.forEach(x => sel.add(new Option(x[label], x.id)));
  fill($('fSpecies'), sp.data || [], 'common_name'); fill($('species_id'), sp.data || [], 'common_name');
  fill($('fPlot'), pl.data || [], 'name'); fill($('plot_id'), pl.data || [], 'name');
}

let page = 0;
// loadTrees: fetches one page of trees using the chosen filters and search text,
// then draws the table and updates the pager.
async function loadTrees() {
  const size = +$('pageSize').value;
  let q = db.from('trees').select('*, species!inner(common_name, origin), plots(name)', { count: 'exact' })
    .order('date_recorded', { ascending: false }).order('id', { ascending: false })
    .range(page * size, page * size + size - 1);
  if ($('fSpecies').value) q = q.eq('species_id', $('fSpecies').value);
  if ($('fPlot').value) q = q.eq('plot_id', $('fPlot').value);
  if ($('fHealth').value) q = q.eq('health_status', $('fHealth').value);
  if ($('fOrigin').value) q = q.eq('species.origin', $('fOrigin').value);
  const term = $('q').value.trim();
  if (term) q = q.ilike('notes', `%${term}%`);
  const { data, error, count } = await q;
  if (error) {
    if (error.code === 'PGRST103' && page > 0) { page = 0; return loadTrees(); } // page no longer exists
    $('count').textContent = 'Could not load trees: ' + error.message; return;
  }
  const pages = Math.max(1, Math.ceil(count / size));
  trees = data;
  $('count').textContent = `${count} tree${count === 1 ? '' : 's'}`;
  $('pageInfo').textContent = `Page ${page + 1} of ${pages}`;
  $('prevBtn').disabled = page === 0;
  $('nextBtn').disabled = page >= pages - 1;
  $('rows').innerHTML = data.length ? data.map(t => `
    <tr data-sp="${t.species_id}"${String(t.species_id) === String(currentId) ? ' class="sel"' : ''}>
      <td><button class="link speciesBtn" data-sp="${t.species_id}" title="Show species details">${esc(t.species?.common_name)}</button></td>
      <td><span class="badge ${esc(t.species?.origin)}">${esc(t.species?.origin || 'unclassified')}</span></td>
      <td>${esc(t.plots?.name)}</td>
      <td>${esc(t.dbh_cm)}</td><td>${esc(t.height_m)}</td>
      <td><span class="badge ${esc(t.health_status)}">${esc(t.health_status)}</span></td>
      <td class="nowrap">${esc(t.date_recorded)}</td><td class="col-notes">${esc(t.notes)}</td>
      <td class="rowbtns">${canEdit(t) ? `<button class="link" data-edit="${t.id}">Edit</button><button class="link danger" data-del="${t.id}">Delete</button>` : ''}</td>
    </tr>`).join('')
    : '<tr><td colspan="9" class="empty">No trees match. Add a tree or clear the filters.</td></tr>';
}

// resetPage: returns to page 1 and reloads whenever a filter or the search changes.
const resetPage = () => { page = 0; loadTrees(); };
['fSpecies', 'fPlot', 'fHealth', 'fOrigin', 'pageSize'].forEach(id => $(id).onchange = resetPage);
$('q').oninput = resetPage;
$('prevBtn').onclick = () => { page--; loadTrees(); };
$('nextBtn').onclick = () => { page++; loadTrees(); };

// openForm: opens the dialog, blank for a new tree or filled in when editing tree t.
function openForm(t) {
  editId = t ? t.id : null;
  $('dlgTitle').textContent = t ? 'Edit tree' : 'Add tree';
  $('treeForm').reset();
  $('formMsg').textContent = '';
  if (t) ['species_id', 'plot_id', 'dbh_cm', 'height_m', 'health_status', 'date_recorded', 'notes'].forEach(k => $(k).value = t[k] ?? '');
  else $('date_recorded').value = new Date().toISOString().slice(0, 10);
  $('dlg').showModal();
}
$('addBtn').onclick = () => openForm(null);
$('cancelBtn').onclick = () => $('dlg').close();

// Table clicks: one handler for the species name, Edit and Delete buttons.
$('rows').onclick = async e => {
  const edit = e.target.dataset.edit, del = e.target.dataset.del, sp = e.target.dataset.sp;
  if (sp) showDetail(sp);
  if (edit) openForm(trees.find(t => String(t.id) === edit));
  if (del && confirm('Delete this tree record? This cannot be undone.')) {
    const { data, error } = await db.from('trees').delete().eq('id', del).select();
    if (error || !data.length) alert(error ? error.message : 'You can only delete records you added.');
    loadTrees();
  }
};

// Save button: updates the tree being edited, or inserts a new one.
$('treeForm').onsubmit = async e => {
  e.preventDefault();
  const row = {
    species_id: +$('species_id').value, plot_id: +$('plot_id').value,
    dbh_cm: +$('dbh_cm').value, height_m: +$('height_m').value,
    health_status: $('health_status').value, date_recorded: $('date_recorded').value,
    notes: $('notes').value.trim() || null
  };
  const res = editId
    ? await db.from('trees').update(row).eq('id', editId).select()
    : await db.from('trees').insert(row).select();
  if (res.error) { $('formMsg').textContent = res.error.message; return; }
  if (!res.data.length) { $('formMsg').textContent = 'You can only edit records you added.'; return; }
  $('dlg').close();
  loadTrees();
};

// ---- species details panel (photo + description) ----
const wikiCache = {};
// wikiInfo: gets a species summary and photo from Wikipedia by scientific name,
// and caches the result so each species is requested only once.
async function wikiInfo(sci) {
  if (!sci) return null;
  if (sci in wikiCache) return wikiCache[sci];
  try {
    const r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(sci.replace(/ /g, '_')));
    wikiCache[sci] = r.ok ? await r.json() : null;
  } catch { wikiCache[sci] = null; }
  return wikiCache[sci];
}

// noPhoto: shows a text placeholder where the photo would be.
function noPhoto(text) { $('dPhoto').innerHTML = `<div class="ph">${text}</div>`; }

// showDetail: opens the side panel for one species. The admin's description and image
// are used first; Wikipedia fills in whatever is missing.
async function showDetail(id) {
  const s = speciesById[id];
  if (!s) return;
  currentId = id;
  document.querySelectorAll('#rows tr').forEach(tr => tr.classList.toggle('sel', tr.dataset.sp === String(id)));
  $('layout').classList.add('open');
  $('detail').hidden = false;
  $('dName').textContent = s.common_name;
  $('dSci').textContent = s.scientific_name || '';
  $('dBadge').innerHTML = `<span class="badge ${esc(s.origin || 'unclassified')}">${esc(s.origin || 'unclassified')}</span>`;
  $('dRegions').textContent = s.regions || 'Not recorded';
  $('dDesc').textContent = s.description || 'Loading description...';
  $('dCredit').textContent = '';
  noPhoto('Loading photo...');

  const w = s.image_url && s.description ? null : await wikiInfo(s.scientific_name);
  if (currentId !== id) return; // another species was clicked meanwhile
  const img = s.image_url || w?.thumbnail?.source;
  if (img) {
    $('dPhoto').innerHTML = `<img src="${esc(img)}" alt="${esc(s.common_name)}">`;
    $('dPhoto').querySelector('img').addEventListener('error', () => noPhoto('Photo could not be loaded'));
  } else noPhoto('No photo available');
  if (!s.description) $('dDesc').textContent = w?.extract || 'No description yet.';
  if (!s.image_url && w?.thumbnail) {
    const page = w.content_urls?.desktop?.page;
    $('dCredit').innerHTML = page ? `Photo from <a href="${esc(page)}" target="_blank" rel="noopener">Wikipedia</a>. See the page for license details.` : 'Photo from Wikipedia.';
  }
}

// Close button: hides the panel and clears the highlighted rows.
$('detailClose').onclick = () => {
  currentId = null;
  $('detail').hidden = true;
  $('layout').classList.remove('open');
  document.querySelectorAll('#rows tr.sel').forEach(tr => tr.classList.remove('sel'));
};