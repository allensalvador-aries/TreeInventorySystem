// Change history page (history.html): shows who added, edited or deleted what. Admins only.

const $ = (id) => document.getElementById(id);
// esc: makes text safe to insert into HTML, so saved data cannot run as code.
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

let page = 0;
const names = { species: {}, plots: {} };
const HIDE = ["id", "recorded_by"];
const LABELS = {
  species_id: "Species",
  plot_id: "Plot",
  dbh_cm: "DBH (cm)",
  height_m: "Height (m)",
  health_status: "Health",
  date_recorded: "Date recorded",
  notes: "Notes",
  common_name: "Common name",
  scientific_name: "Scientific name",
  origin: "Origin",
  regions: "Regions",
  description: "Description",
  image_url: "Image URL",
  name: "Name",
  location: "Location",
};
const ACTIONS = {
  INSERT: ["added", "healthy"],
  UPDATE: ["edited", "stressed"],
  DELETE: ["deleted", "diseased"],
};

// fmt: makes a stored value readable (IDs become names, long text is shortened).
function fmt(k, v) {
  if (v === null || v === undefined || v === "") return "(empty)";
  if (k === "species_id") return names.species[v] || "#" + v;
  if (k === "plot_id") return names.plots[v] || "#" + v;
  const s = String(v);
  return s.length > 80 ? s.slice(0, 80) + "..." : s;
}

// changes: builds the Details column. Edits show old and new values;
// adds and deletes list the record's fields.
function changes(r) {
  const o = r.old_data || {},
    n = r.new_data || {};
  if (r.action === "UPDATE") {
    const keys = Object.keys(n).filter(
      (k) => !HIDE.includes(k) && JSON.stringify(o[k]) !== JSON.stringify(n[k]),
    );
    return keys.length
      ? keys
          .map(
            (k) =>
              `<div><strong>${esc(LABELS[k] || k)}:</strong> ${esc(fmt(k, o[k]))} &rarr; ${esc(fmt(k, n[k]))}</div>`,
          )
          .join("")
      : "<em>No visible change</em>";
  }
  const d = r.action === "INSERT" ? n : o;
  return Object.keys(d)
    .filter((k) => !HIDE.includes(k) && d[k] !== null && d[k] !== "")
    .map(
      (k) =>
        `<div><strong>${esc(LABELS[k] || k)}:</strong> ${esc(fmt(k, d[k]))}</div>`,
    )
    .join("");
}

// label: names the record that was changed, for example a tree number or a plot name.
function label(r) {
  const d = r.new_data || r.old_data || {};
  if (r.table_name === "trees")
    return `Tree #${r.record_id} (${esc(names.species[d.species_id] || "species #" + d.species_id)})`;
  if (r.table_name === "species") return `Species: ${esc(d.common_name)}`;
  return `Plot: ${esc(d.name)}`;
}

// load: fetches one page of the audit log with the chosen filters and draws the table.
async function load() {
  const size = +$("pageSize").value;
  let q = db
    .from("audit_log")
    .select("*", { count: "exact" })
    .order("changed_at", { ascending: false })
    .order("id", { ascending: false })
    .range(page * size, page * size + size - 1);
  if ($("fTable").value) q = q.eq("table_name", $("fTable").value);
  if ($("fAction").value) q = q.eq("action", $("fAction").value);
  const { data, error, count } = await q;
  if (error) {
    if (error.code === "PGRST103" && page > 0) {
      page = 0;
      return load();
    }
    $("err").textContent =
      "Could not load history: " +
      error.message +
      " (Did you run history.sql?)";
    return;
  }
  $("err").textContent = "";
  const pages = Math.max(1, Math.ceil(count / size));
  $("count").textContent = `${count} change${count === 1 ? "" : "s"} recorded`;
  $("pageInfo").textContent = `Page ${page + 1} of ${pages}`;
  $("prevBtn").disabled = page === 0;
  $("nextBtn").disabled = page >= pages - 1;
  $("rows").innerHTML = data.length
    ? data
        .map((r) => {
          const [word, cls] = ACTIONS[r.action];
          return `<tr><td class="nowrap">${esc(new Date(r.changed_at).toLocaleString())}</td>
      <td>${esc(r.user_email || "SQL editor or system")}</td>
      <td><span class="badge ${cls}">${word}</span></td>
      <td>${label(r)}</td><td class="changes">${changes(r)}</td></tr>`;
        })
        .join("")
    : '<tr><td colspan="5" class="empty">No changes recorded yet. Add, edit, or delete a tree to see it here.</td></tr>';
}

// reset: returns to page 1 and reloads when a filter or page size changes.
const reset = () => {
  page = 0;
  load();
};
["fTable", "fAction", "pageSize"].forEach((id) => ($(id).onchange = reset));
$("prevBtn").onclick = () => {
  page--;
  load();
};
$("nextBtn").onclick = () => {
  page++;
  load();
};
$("logout").onclick = async () => {
  await db.auth.signOut();
  location.href = "index.html";
};

// Page start-up: checks for an admin, loads species and plot names, then shows the history.
(async () => {
  const {
    data: { session },
  } = await db.auth.getSession();
  if (!session) {
    location.href = "index.html";
    return;
  }
  const { data: p } = await db
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .single();
  if (p?.role !== "admin") {
    location.href = "trees.html";
    return;
  }
  $("who").textContent = session.user.email;
  const [sp, pl] = await Promise.all([
    db.from("species").select("id, common_name"),
    db.from("plots").select("id, name"),
  ]);
  (sp.data || []).forEach((s) => (names.species[s.id] = s.common_name));
  (pl.data || []).forEach((x) => (names.plots[x.id] = x.name));
  load();
})();
