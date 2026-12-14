// Dashboard page (dashboard.html): summary cards, charts and the species range map.

const $ = id => document.getElementById(id);
// esc: makes text safe to insert into HTML, so saved data cannot run as code.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
Chart.defaults.font.family = "'Hanken Grotesk', system-ui, sans-serif";

$('logout').onclick = async () => { await db.auth.signOut(); location.href = 'index.html'; };

/* ---------- Charts and summary cards ---------- */
// loadCharts: counts trees by species and health, fills the summary cards
// and draws the bar and doughnut charts.
async function loadCharts() {
  const { data, error } = await db.from('trees').select('health_status, species(common_name)');
  if (error) { $('err').textContent = 'Could not load data: ' + error.message; return; }

  const total = data.length;
  const bySpecies = {}, byHealth = { healthy: 0, stressed: 0, diseased: 0, dead: 0 };
  data.forEach(t => {
    const name = t.species?.common_name || 'Unknown';
    bySpecies[name] = (bySpecies[name] || 0) + 1;
    byHealth[t.health_status]++;
  });

  $('total').textContent = total;
  $('speciesCount').textContent = Object.keys(bySpecies).length;
  $('pctHealthy').textContent = total ? Math.round(byHealth.healthy / total * 100) + '%' : '0%';
  if (!total) { $('err').textContent = 'No trees yet. Add some on the Trees page.'; return; }

  const sorted = Object.entries(bySpecies).sort((a, b) => b[1] - a[1]);
  new Chart($('speciesChart'), {
    type: 'bar',
    data: { labels: sorted.map(s => s[0]), datasets: [{ label: 'Trees', data: sorted.map(s => s[1]), backgroundColor: '#2f7d4f' }] },
    options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { precision: 0 } } } }
  });
  new Chart($('healthChart'), {
    type: 'doughnut',
    data: { labels: Object.keys(byHealth), datasets: [{ data: Object.values(byHealth), backgroundColor: ['#2f7d4f', '#d89a1d', '#c2512d', '#7d837b'] }] },
    options: { maintainAspectRatio: false }
  });
}

/* ---------- Species range map ---------- */
// Approximate centers and radii (meters) of the main island groups.
const REGIONS = {
  Luzon: { c: [16.0, 121.0], r: 200000 }, Mindoro: { c: [12.9, 121.1], r: 60000 },
  Palawan: { c: [9.9, 118.7], r: 170000 }, Visayas: { c: [11.0, 123.6], r: 170000 },
  Mindanao: { c: [7.8, 125.0], r: 190000 }
};
// regionsOf: turns a species' comma-separated regions text into known region names.
const regionsOf = s => (s.regions || '').split(',')
  .map(x => Object.keys(REGIONS).find(k => k.toLowerCase() === x.trim().toLowerCase())).filter(Boolean);

const map = L.map('map').setView([11.5, 122.5], 5);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 10, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
const layer = L.layerGroup().addTo(map);
let species = [], shown = [], lpage = 0;

// renderList: draws one page of the species list shown beside the map.
function renderList() {
  const size = +$('listSize').value;
  const pages = Math.max(1, Math.ceil(shown.length / size));
  lpage = Math.min(lpage, pages - 1);
  $('listTitle').textContent = `Species shown (${shown.length})`;
  $('list').innerHTML = shown.slice(lpage * size, lpage * size + size).map(s => `<li><strong>${esc(s.common_name)}</strong> <em>${esc(s.scientific_name)}</em>
    <span class="badge ${esc(s.origin || 'unclassified')}">${esc(s.origin || 'unclassified')}</span><br>${esc(s.regions || 'No regions recorded')}</li>`).join('')
    || '<li>No species match.</li>';
  $('lPageInfo').textContent = `Page ${lpage + 1} of ${pages}`;
  $('lPrev').disabled = lpage === 0;
  $('lNext').disabled = lpage >= pages - 1;
}

// drawMap: applies the species and origin filters, draws a circle on each matching
// region, then refreshes the list.
function drawMap() {
  layer.clearLayers();
  const sp = $('mSpecies').value, og = $('mOrigin').value;
  shown = species.filter(s => (!sp || String(s.id) === sp) && (!og || s.origin === og));
  const byRegion = {};
  shown.forEach(s => regionsOf(s).forEach(r => (byRegion[r] = byRegion[r] || []).push(s)));
  const origins = new Set(shown.map(s => s.origin));
  const color = origins.size === 1 ? (origins.has('native') ? '#2f7d4f' : '#a8662a') : '#12301f';
  Object.entries(byRegion).forEach(([name, list]) => {
    L.circle(REGIONS[name].c, { radius: REGIONS[name].r, color, weight: 2, fillColor: color, fillOpacity: 0.25 })
      .bindTooltip(sp ? name : `${name}: ${list.length}`, { permanent: true, direction: 'center' })
      .bindPopup(`<strong>${name}</strong><br>${list.map(s => esc(s.common_name)).join('<br>')}`)
      .addTo(layer);
  });
  renderList();
}

// loadMap: fetches the species, sets up the map filters and pager, and draws the map.
async function loadMap() {
  const { data, error } = await db.from('species').select('id, common_name, scientific_name, origin, regions').order('common_name');
  if (error) { $('mapErr').textContent = 'Could not load species: ' + error.message + ' (Did you run species-origin-and-regions.sql?)'; return; }
  species = data;
  species.forEach(s => $('mSpecies').add(new Option(s.common_name, s.id)));
  $('mSpecies').onchange = $('mOrigin').onchange = () => { lpage = 0; drawMap(); };
  $('listSize').onchange = () => { lpage = 0; renderList(); };
  $('lPrev').onclick = () => { lpage--; renderList(); };
  $('lNext').onclick = () => { lpage++; renderList(); };
  drawMap();
}

// Page start-up: requires a login, then loads the charts and the map.
(async () => {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { location.href = 'index.html'; return; }
  $('who').textContent = session.user.email;
  revealAdminLink(session.user.id);
  loadCharts();
  loadMap();
})();