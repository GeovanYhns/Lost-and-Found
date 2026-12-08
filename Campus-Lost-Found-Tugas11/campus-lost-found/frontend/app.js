// Campus Lost & Found - front-end (SPA statis). Semua data diambil dari back-end lewat HTTP (fetch).
const $app = document.getElementById("app");
const state = { token: localStorage.getItem("token"), user: JSON.parse(localStorage.getItem("user") || "null"), cats: [], filter: { q: "", kategori: "" } };

// ---------- helper HTTP ----------
async function api(path, method = "GET", body) {
  const res = await fetch(window.API_URL + path, {
    method,
    headers: { "Content-Type": "application/json", ...(state.token ? { Authorization: "Bearer " + state.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Terjadi kesalahan (" + res.status + ")");
  return data;
}
function toast(msg, isErr) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.className = "toast" + (isErr ? " error" : ""); t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600);
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const badge = (v) => `<span class="badge b-${esc(v)}">${esc(v)}</span>`;
const go = (h) => { location.hash = h; };
async function safe(fn) { try { await fn(); } catch (e) { toast(e.message, true); } }

// ---------- layout ----------
function shell(title, content, active) {
  const admin = state.user.role === "admin";
  const navs = admin
    ? [["#/admin", "Dashboard"], ["#/admin/klaim", "Klaim"], ["#/admin/barang", "Barang"], ["#/admin/kategori", "Kategori"], ["#/admin/pengguna", "Pengguna"]]
    : [["#/", "Beranda"], ["#/lapor", "Lapor"], ["#/klaim", "Klaim Saya"]];
  $app.innerHTML = `
    <div class="appbar"><h1>${esc(title)}</h1><button id="logout">Keluar</button></div>
    <div class="page">${content}</div>
    <nav class="nav ${admin ? "tabs" : ""}">${navs.map(([h, l]) => `<a href="${h}" class="${active === h ? "on" : ""}">${l}</a>`).join("")}</nav>`;
  document.getElementById("logout").onclick = () => { state.token = null; state.user = null; localStorage.clear(); go("#/login"); };
}

// ---------- halaman auth ----------
function viewLogin() {
  $app.innerHTML = `<form class="auth" id="f"><h1>Campus Lost &amp; Found</h1><p class="muted">Masuk untuk melapor, mencari, dan mengklaim barang.</p>
    <div><label>NIM</label><input name="nim" required></div>
    <div><label>Password</label><input name="password" type="password" required></div>
    <button class="btn">Login</button>
    <p class="muted">Belum punya akun? <a class="link" href="#/register">Daftar</a><br>Demo: admin <b>ADMIN01 / admin123</b>, mahasiswa <b>103112400046 / mhs123</b></p></form>`;
  document.getElementById("f").onsubmit = (e) => { e.preventDefault(); safe(async () => {
    const r = await api("/login", "POST", Object.fromEntries(new FormData(e.target)));
    state.token = r.token; state.user = r.user;
    localStorage.setItem("token", r.token); localStorage.setItem("user", JSON.stringify(r.user));
    go(r.user.role === "admin" ? "#/admin" : "#/");
  }); };
}
function viewRegister() {
  $app.innerHTML = `<form class="auth" id="f"><h1>Daftar Akun</h1>
    <div><label>Nama</label><input name="nama" required></div>
    <div><label>NIM</label><input name="nim" required></div>
    <div><label>Password</label><input name="password" type="password" required></div>
    <button class="btn">Daftar</button><p class="muted">Sudah punya akun? <a class="link" href="#/login">Login</a></p></form>`;
  document.getElementById("f").onsubmit = (e) => { e.preventDefault(); safe(async () => {
    await api("/register", "POST", Object.fromEntries(new FormData(e.target)));
    toast("Akun dibuat, silakan login"); go("#/login");
  }); };
}

// ---------- mahasiswa ----------
const itemCard = (i) => `<div class="card"><div class="row between"><h3>${esc(i.nama)}</h3>${badge(i.tipe)}</div>
  <div class="muted">${esc(i.kategori_nama)} · ${esc(i.lokasi)} · ${esc(i.tanggal)}</div>
  <div class="row between">${badge(i.status)}<a class="link" href="#/barang/${i.id}">Detail</a></div></div>`;

async function viewHome() {
  state.cats = await api("/categories");
  const p = new URLSearchParams(); if (state.filter.q) p.set("q", state.filter.q); if (state.filter.kategori) p.set("kategori", state.filter.kategori);
  const items = await api("/items?" + p);
  shell("Beranda", `<input id="q" placeholder="Cari barang, lokasi..." value="${esc(state.filter.q)}">
    <div class="chips"><span class="chip ${state.filter.kategori ? "" : "on"}" data-k="">Semua</span>${state.cats.map((c) => `<span class="chip ${String(c.id) === state.filter.kategori ? "on" : ""}" data-k="${c.id}">${esc(c.nama)}</span>`).join("")}</div>
    ${items.length ? items.map(itemCard).join("") : `<div class="empty">Belum ada barang.</div>`}`, "#/");
  document.getElementById("q").onchange = (e) => { state.filter.q = e.target.value; route(); };
  document.querySelectorAll(".chip").forEach((c) => (c.onclick = () => { state.filter.kategori = c.dataset.k; route(); }));
}

async function viewReport() {
  state.cats = await api("/categories");
  shell("Lapor Barang", `<form id="f" class="page" style="padding:0">
    <div><label>Jenis laporan</label><select name="tipe"><option value="hilang">Barang hilang</option><option value="ditemukan">Barang ditemukan</option></select></div>
    <div><label>Nama barang</label><input name="nama" required></div>
    <div><label>Kategori</label><select name="id_kategori">${state.cats.map((c) => `<option value="${c.id}">${esc(c.nama)}</option>`).join("")}</select></div>
    <div><label>Lokasi</label><input name="lokasi" required></div>
    <div><label>Tanggal</label><input name="tanggal" type="date"></div>
    <div><label>Deskripsi</label><textarea name="deskripsi"></textarea></div>
    <button class="btn">Kirim Laporan</button></form>`, "#/lapor");
  document.getElementById("f").onsubmit = (e) => { e.preventDefault(); safe(async () => {
    await api("/items", "POST", Object.fromEntries(new FormData(e.target))); toast("Laporan terkirim"); go("#/");
  }); };
}

async function viewDetail(id) {
  const i = await api("/items/" + id);
  const mine = i.id_pelapor === state.user.id;
  shell("Detail Barang", `<div class="card"><div class="row between"><h3>${esc(i.nama)}</h3>${badge(i.tipe)}</div>
    <div class="muted">${esc(i.kategori_nama)} · ${esc(i.lokasi)} · ${esc(i.tanggal)} · pelapor: ${esc(i.pelapor_nama)}</div>
    <p>${esc(i.deskripsi) || "-"}</p>${badge(i.status)}</div>
    ${mine ? `<div class="row"><button class="btn outline small" id="edit">Edit nama</button><button class="btn danger small" id="del">Hapus laporan</button></div>` : ""}
    ${i.status === "dikembalikan" ? "" : `<form id="f" class="card"><label>Bukti kepemilikan</label><textarea name="bukti" required placeholder="Ciri khusus, isi barang, dll."></textarea><button class="btn">Ajukan Klaim</button></form>`}`, "#/");
  const f = document.getElementById("f");
  if (f) f.onsubmit = (e) => { e.preventDefault(); safe(async () => {
    await api("/claims", "POST", { id_item: id, bukti: new FormData(e.target).get("bukti") }); toast("Klaim dikirim"); go("#/klaim");
  }); };
  if (mine) {
    document.getElementById("edit").onclick = () => safe(async () => { const n = prompt("Nama baru:", i.nama); if (n) { await api("/items/" + id, "PUT", { nama: n }); route(); } });
    document.getElementById("del").onclick = () => safe(async () => { if (confirm("Hapus laporan ini?")) { await api("/items/" + id, "DELETE"); go("#/"); } });
  }
}

async function viewMyClaims() {
  const cs = await api("/claims");
  shell("Klaim Saya", cs.length ? cs.map((c) => `<div class="card"><div class="row between"><h3>${esc(c.item_nama)}</h3>${badge(c.status)}</div>
    <div class="muted">${esc(c.bukti)}</div>${c.status === "menunggu" ? `<button class="btn outline small" data-del="${c.id}">Batalkan klaim</button>` : ""}</div>`).join("") : `<div class="empty">Belum ada klaim.</div>`, "#/klaim");
  document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => safe(async () => { await api("/claims/" + b.dataset.del, "DELETE"); route(); })));
}

// ---------- admin ----------
async function viewDashboard() {
  const s = await api("/stats");
  shell("Dashboard Admin", `<div class="stats">
    <div class="stat"><b>${s.hilang}</b>Barang hilang</div><div class="stat"><b>${s.ditemukan}</b>Barang ditemukan</div>
    <div class="stat"><b>${s.dikembalikan}</b>Dikembalikan</div><div class="stat"><b>${s.klaim_menunggu}</b>Klaim menunggu</div></div>`, "#/admin");
}
async function viewVerify() {
  const cs = await api("/claims");
  shell("Verifikasi Klaim", cs.length ? cs.map((c) => `<div class="card"><div class="row between"><h3>${esc(c.item_nama)}</h3>${badge(c.status)}</div>
    <div class="muted">Pengklaim: ${esc(c.pengklaim_nama)}</div><div>${esc(c.bukti)}</div>
    ${c.status === "menunggu" ? `<div class="row"><button class="btn small" data-v="disetujui" data-id="${c.id}">Setujui</button><button class="btn danger small" data-v="ditolak" data-id="${c.id}">Tolak</button></div>` : ""}</div>`).join("") : `<div class="empty">Tidak ada klaim.</div>`, "#/admin/klaim");
  document.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => safe(async () => { await api(`/claims/${b.dataset.id}/verify`, "POST", { keputusan: b.dataset.v }); toast("Klaim " + b.dataset.v); route(); })));
}
async function viewAdminItems() {
  const items = await api("/items");
  shell("Kelola Barang", items.map((i) => `<div class="card"><div class="row between"><h3>${esc(i.nama)}</h3>${badge(i.tipe)}</div>
    <div class="muted">${esc(i.lokasi)} · ${esc(i.pelapor_nama)}</div><div class="row"><button class="btn outline small" data-edit="${i.id}">Edit</button><button class="btn danger small" data-del="${i.id}">Hapus</button></div></div>`).join(""), "#/admin/barang");
  document.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => safe(async () => { const n = prompt("Nama baru:"); if (n) { await api("/items/" + b.dataset.edit, "PUT", { nama: n }); route(); } })));
  document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => safe(async () => { if (confirm("Hapus?")) { await api("/items/" + b.dataset.del, "DELETE"); route(); } })));
}
async function viewAdminCats() {
  const cats = await api("/categories");
  shell("Kelola Kategori", `<form id="f" class="card"><input name="nama" placeholder="Nama kategori" required><input name="kategori" placeholder="Kelompok (mis. Elektronik)" required><button class="btn">Tambah</button></form>` +
    cats.map((c) => `<div class="card"><div class="row between"><h3>${esc(c.nama)}</h3><span class="muted">${esc(c.kategori)}</span></div><div class="row"><button class="btn outline small" data-edit="${c.id}">Edit</button><button class="btn danger small" data-del="${c.id}">Hapus</button></div></div>`).join(""), "#/admin/kategori");
  document.getElementById("f").onsubmit = (e) => { e.preventDefault(); safe(async () => { await api("/categories", "POST", Object.fromEntries(new FormData(e.target))); route(); }); };
  document.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => safe(async () => { const n = prompt("Nama baru:"); if (n) { await api("/categories/" + b.dataset.edit, "PUT", { nama: n }); route(); } })));
  document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => safe(async () => { if (confirm("Hapus?")) { await api("/categories/" + b.dataset.del, "DELETE"); route(); } })));
}
async function viewAdminUsers() {
  const us = await api("/users");
  shell("Kelola Pengguna", us.map((u) => `<div class="card"><div class="row between"><h3>${esc(u.nama)}</h3><span class="badge b-aktif">${esc(u.role)}</span></div><div class="muted">${esc(u.nim)}</div>
    <div class="row"><button class="btn outline small" data-edit="${u.id}">Edit</button><button class="btn danger small" data-del="${u.id}">Hapus</button></div></div>`).join(""), "#/admin/pengguna");
  document.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => safe(async () => { const n = prompt("Nama baru:"); if (n) { await api("/users/" + b.dataset.edit, "PUT", { nama: n }); route(); } })));
  document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => safe(async () => { if (confirm("Hapus?")) { await api("/users/" + b.dataset.del, "DELETE"); route(); } })));
}

// ---------- router ----------
async function route() {
  const h = location.hash || "#/";
  if (h === "#/register") return viewRegister();
  if (h === "#/login" || !state.token || !state.user) return viewLogin();
  const admin = state.user.role === "admin";
  await safe(async () => {
    let m;
    if (h.startsWith("#/admin")) {
      if (!admin) return go("#/");
      return ({ "#/admin": viewDashboard, "#/admin/klaim": viewVerify, "#/admin/barang": viewAdminItems, "#/admin/kategori": viewAdminCats, "#/admin/pengguna": viewAdminUsers }[h] || viewDashboard)();
    }
    if (admin) return go("#/admin");
    if (h === "#/lapor") return viewReport();
    if (h === "#/klaim") return viewMyClaims();
    if ((m = h.match(/^#\/barang\/(\d+)$/))) return viewDetail(Number(m[1]));
    return viewHome();
  });
}
window.addEventListener("hashchange", route);
route();
