// Admin page (admin.html): manage species and plots. Admins only.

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

$("logout").onclick = async () => {
  await db.auth.signOut();
  location.href = "index.html";
};

// One small manager handles add / edit / delete for both tables.
function manager(table, fields, order, extra = []) {
  const all = fields.concat(extra);
  const form = $(table + "Form"),
    body = $(table + "Rows"),
    msg = $(table + "Msg");
  const saveBtn = form.querySelector(".save"),
    cancelBtn = form.querySelector(".cancel");
  let editId = null,
    rows = [];

  // load: fetches the table's rows and draws them with Edit and Delete buttons.
  async function load() {
    const { data, error } = await db.from(table).select("*").order(order);
    if (error) {
      msg.textContent = error.message;
      return;
    }
    rows = data;
    body.innerHTML =
      data
        .map(
          (r) => `<tr>${fields.map((f) => `<td>${esc(r[f])}</td>`).join("")}
      <td class="rowbtns"><button class="link" data-edit="${r.id}">Edit</button><button class="link danger" data-del="${r.id}">Delete</button></td></tr>`,
        )
        .join("") ||
      `<tr><td colspan="${fields.length + 1}" class="empty">Nothing here yet.</td></tr>`;
  }
  // reset: clears the form and returns it to 'Add' mode.
  function reset() {
    editId = null;
    form.reset();
    saveBtn.textContent = "Add";
    cancelBtn.hidden = true;
  }

  // Save: updates the row being edited, or inserts a new one.
  form.onsubmit = async (e) => {
    e.preventDefault();
    msg.textContent = "";
    const row = {};
    all.forEach((f) => (row[f] = form.elements[f].value.trim() || null));
    const res = editId
      ? await db.from(table).update(row).eq("id", editId).select()
      : await db.from(table).insert(row).select();
    if (res.error) {
      msg.textContent = res.error.message;
      return;
    }
    if (!res.data.length) {
      msg.textContent = "You do not have permission to do that.";
      return;
    }
    reset();
    load();
  };
  cancelBtn.onclick = reset;

  // Row buttons: Edit copies the row into the form; Delete removes it after a confirmation.
  body.onclick = async (e) => {
    const ed = e.target.dataset.edit,
      del = e.target.dataset.del;
    if (ed) {
      const r = rows.find((x) => String(x.id) === ed);
      editId = r.id;
      all.forEach((f) => (form.elements[f].value = r[f] ?? ""));
      saveBtn.textContent = "Save changes";
      cancelBtn.hidden = false;
    }
    if (del && confirm("Delete this entry?")) {
      const { data, error } = await db
        .from(table)
        .delete()
        .eq("id", del)
        .select();
      msg.textContent = error
        ? error.code === "23503"
          ? "Cannot delete: trees still use this entry."
          : error.message
        : !data.length
          ? "You do not have permission to do that."
          : "";
      load();
    }
  };
  load();
}

// Page start-up: sends non-admins away, then sets up the species and plots managers.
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
  manager(
    "species",
    ["common_name", "scientific_name", "origin", "regions"],
    "common_name",
    ["description", "image_url"],
  );
  manager("plots", ["name", "location"], "name");
})();
