"""Campus Lost & Found - Backend (Flask REST API).

Tanpa database: semua data disimpan di dict Python (hardcoded) dan hilang
saat server dimatikan, sesuai ketentuan Tugas 9.
Komunikasi dengan front-end memakai protokol HTTP, format JSON.
"""
import hashlib
import hmac
import os
import secrets
from flask import Flask, jsonify, request

app = Flask(__name__)

# ---------------------------------------------------------------- data (dict)
DB = {
    "users": {
        1: {"id": 1, "nama": "Admin Kampus", "nim": "ADMIN01", "password": "admin123", "role": "admin"},
        2: {"id": 2, "nama": "Abid Fadhilah Mustofa", "nim": "103112400046", "password": "mhs123", "role": "mahasiswa"},
        3: {"id": 3, "nama": "Pratama Bintang Daniswara", "nim": "103112400051", "password": "mhs123", "role": "mahasiswa"},
    },
    "categories": {
        1: {"id": 1, "nama": "Dompet", "kategori": "Aksesori"},
        2: {"id": 2, "nama": "KTM", "kategori": "Dokumen"},
        3: {"id": 3, "nama": "Laptop", "kategori": "Elektronik"},
        4: {"id": 4, "nama": "Botol Minum", "kategori": "Perlengkapan"},
    },
    "items": {
        1: {"id": 1, "nama": "Dompet kulit hitam", "deskripsi": "Berisi KTP dan kartu ATM", "lokasi": "Kantin Fakultas",
            "tanggal": "2026-11-28", "tipe": "hilang", "status": "aktif", "id_kategori": 1, "id_pelapor": 2},
        2: {"id": 2, "nama": "KTM atas nama Rina", "deskripsi": "Ditemukan di dekat parkiran", "lokasi": "Parkiran Motor",
            "tanggal": "2026-12-01", "tipe": "ditemukan", "status": "aktif", "id_kategori": 2, "id_pelapor": 3},
        3: {"id": 3, "nama": "Laptop ASUS silver", "deskripsi": "Ada stiker kucing di cover", "lokasi": "Lab Komputer 2",
            "tanggal": "2026-12-03", "tipe": "ditemukan", "status": "aktif", "id_kategori": 3, "id_pelapor": 3},
    },
    "claims": {
        1: {"id": 1, "id_item": 3, "id_pengklaim": 2, "bukti": "Stiker kucing oranye di cover, password login 'ab12'", "status": "menunggu"},
    },
}
NEXT_ID = {"users": 4, "categories": 5, "items": 4, "claims": 2}
TOKENS = {}  # token -> user id

ENTITY_FIELDS = {
    "users": ["nama", "nim", "password", "role"],
    "categories": ["nama", "kategori"],
    "items": ["nama", "deskripsi", "lokasi", "tanggal", "tipe", "status", "id_kategori", "id_pelapor"],
    "claims": ["id_item", "id_pengklaim", "bukti", "status"],
}
REQUIRED = {
    "users": ["nama", "nim", "password"],
    "categories": ["nama", "kategori"],
    "items": ["nama", "lokasi", "tipe", "id_kategori"],
    "claims": ["id_item", "bukti"],
}


# ---------------------------------------------------------------- util
@app.after_request
def cors(resp):
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    return resp


@app.route("/api/<path:_any>", methods=["OPTIONS"])
def preflight(_any):
    return ("", 204)


def err(msg, code=400):
    return jsonify({"error": msg}), code


SECRET_KEY = os.environ.get("SECRET_KEY", "campus-lost-found-secret").encode()


def make_token(uid):
    nonce = secrets.token_hex(8)
    payload = f"{uid}.{nonce}"
    sig = hmac.new(SECRET_KEY, payload.encode(), hashlib.sha256).hexdigest()[:16]
    return f"{payload}.{sig}"


def verify_token(token):
    parts = token.split(".")
    if len(parts) != 3:
        return None
    uid_str, nonce, sig = parts
    expected = hmac.new(SECRET_KEY, f"{uid_str}.{nonce}".encode(), hashlib.sha256).hexdigest()[:16]
    if not hmac.compare_digest(sig, expected):
        return None
    return int(uid_str) if uid_str.isdigit() else None


def current_user():
    auth = request.headers.get("Authorization", "")
    token = auth.replace("Bearer ", "").strip()
    if not token:
        return None
    uid = TOKENS.get(token) or verify_token(token)
    return DB["users"].get(uid) if uid else None


def public_user(u):
    return {k: v for k, v in u.items() if k != "password"}


def view(entity, rec):
    return public_user(rec) if entity == "users" else rec


def enrich_item(it):
    out = dict(it)
    cat = DB["categories"].get(it["id_kategori"])
    pel = DB["users"].get(it["id_pelapor"])
    out["kategori_nama"] = cat["nama"] if cat else None
    out["pelapor_nama"] = pel["nama"] if pel else None
    return out


def enrich_claim(c):
    out = dict(c)
    it = DB["items"].get(c["id_item"])
    pg = DB["users"].get(c["id_pengklaim"])
    out["item_nama"] = it["nama"] if it else None
    out["pengklaim_nama"] = pg["nama"] if pg else None
    return out


# ---------------------------------------------------------------- auth
@app.post("/api/register")
def register():
    d = request.get_json(silent=True) or {}
    for f in ("nama", "nim", "password"):
        if not d.get(f):
            return err(f"Field '{f}' wajib diisi")
    if any(u["nim"] == d["nim"] for u in DB["users"].values()):
        return err("NIM sudah terdaftar", 409)
    uid = NEXT_ID["users"]; NEXT_ID["users"] += 1
    DB["users"][uid] = {"id": uid, "nama": d["nama"], "nim": d["nim"], "password": d["password"], "role": "mahasiswa"}
    return jsonify(public_user(DB["users"][uid])), 201


@app.post("/api/login")
def login():
    d = request.get_json(silent=True) or {}
    for u in DB["users"].values():
        if u["nim"] == d.get("nim") and u["password"] == d.get("password"):
            token = make_token(u["id"])
            TOKENS[token] = u["id"]
            return jsonify({"token": token, "user": public_user(u)})
    return err("NIM atau password salah", 401)


@app.get("/api/me")
def me():
    u = current_user()
    return jsonify(public_user(u)) if u else err("Belum login", 401)


# ---------------------------------------------------------------- generic CRUD
def register_crud(entity):
    def list_all():
        recs = list(DB[entity].values())
        if entity == "users":
            u = current_user()
            if not u or u["role"] != "admin":
                return err("Hanya admin", 403)
        if entity == "items":
            q = (request.args.get("q") or "").lower()
            kat = request.args.get("kategori")
            tipe = request.args.get("tipe")
            status = request.args.get("status")
            if q:
                recs = [r for r in recs if q in r["nama"].lower() or q in (r.get("deskripsi") or "").lower()
                        or q in r["lokasi"].lower()]
            if kat:
                recs = [r for r in recs if str(r["id_kategori"]) == kat]
            if tipe:
                recs = [r for r in recs if r["tipe"] == tipe]
            if status:
                recs = [r for r in recs if r["status"] == status]
            return jsonify([enrich_item(r) for r in recs])
        if entity == "claims":
            u = current_user()
            if not u:
                return err("Belum login", 401)
            if u["role"] != "admin":
                recs = [r for r in recs if r["id_pengklaim"] == u["id"]]
            return jsonify([enrich_claim(r) for r in recs])
        return jsonify([view(entity, r) for r in recs])

    def get_one(rid):
        r = DB[entity].get(rid)
        if not r:
            return err("Data tidak ditemukan", 404)
        if entity == "items":
            return jsonify(enrich_item(r))
        if entity == "claims":
            return jsonify(enrich_claim(r))
        return jsonify(view(entity, r))

    def create():
        u = current_user()
        if entity != "users" and not u:
            return err("Belum login", 401)
        if entity in ("categories", "users") and (not u or u["role"] != "admin"):
            return err("Hanya admin", 403)
        d = request.get_json(silent=True) or {}
        for f in REQUIRED[entity]:
            if d.get(f) in (None, ""):
                return err(f"Field '{f}' wajib diisi")
        rec = {f: d.get(f) for f in ENTITY_FIELDS[entity]}
        if entity == "items":
            rec["status"] = rec["status"] or "aktif"
            rec["id_pelapor"] = u["id"]
            rec["tanggal"] = rec["tanggal"] or "2026-12-06"
            rec["id_kategori"] = int(rec["id_kategori"])
            if rec["id_kategori"] not in DB["categories"]:
                return err("Kategori tidak ada", 404)
            if rec["tipe"] not in ("hilang", "ditemukan"):
                return err("tipe harus 'hilang' atau 'ditemukan'")
        if entity == "claims":
            rec["id_item"] = int(rec["id_item"])
            item = DB["items"].get(rec["id_item"])
            if not item:
                return err("Barang tidak ada", 404)
            if item["status"] == "dikembalikan":
                return err("Barang sudah dikembalikan", 409)
            rec["id_pengklaim"] = u["id"]
            rec["status"] = "menunggu"
        if entity == "users":
            rec["role"] = rec["role"] or "mahasiswa"
        rid = NEXT_ID[entity]; NEXT_ID[entity] += 1
        rec = {"id": rid, **rec}
        DB[entity][rid] = rec
        return jsonify(view(entity, rec)), 201

    def update(rid):
        u = current_user()
        if not u:
            return err("Belum login", 401)
        r = DB[entity].get(rid)
        if not r:
            return err("Data tidak ditemukan", 404)
        owner = {"items": r.get("id_pelapor"), "claims": r.get("id_pengklaim")}.get(entity)
        if u["role"] != "admin" and owner != u["id"]:
            return err("Bukan milik Anda", 403)
        if entity in ("categories", "users") and u["role"] != "admin":
            return err("Hanya admin", 403)
        d = request.get_json(silent=True) or {}
        locked = {"id", "id_pelapor", "id_pengklaim"}
        if entity == "claims" and u["role"] != "admin":
            locked.add("status")  # status klaim hanya lewat verifikasi admin
        for f in ENTITY_FIELDS[entity]:
            if f in d and f not in locked:
                r[f] = d[f]
        return jsonify(view(entity, r))

    def delete(rid):
        u = current_user()
        if not u:
            return err("Belum login", 401)
        r = DB[entity].get(rid)
        if not r:
            return err("Data tidak ditemukan", 404)
        owner = {"items": r.get("id_pelapor"), "claims": r.get("id_pengklaim")}.get(entity)
        if u["role"] != "admin" and owner != u["id"]:
            return err("Bukan milik Anda", 403)
        if entity in ("categories", "users") and u["role"] != "admin":
            return err("Hanya admin", 403)
        del DB[entity][rid]
        return jsonify({"pesan": "Data dihapus"})

    base = f"/api/{entity}"
    app.add_url_rule(base, f"{entity}_list", list_all, methods=["GET"])
    app.add_url_rule(base, f"{entity}_create", create, methods=["POST"])
    app.add_url_rule(base + "/<int:rid>", f"{entity}_get", get_one, methods=["GET"])
    app.add_url_rule(base + "/<int:rid>", f"{entity}_update", update, methods=["PUT"])
    app.add_url_rule(base + "/<int:rid>", f"{entity}_delete", delete, methods=["DELETE"])


for _e in ENTITY_FIELDS:
    register_crud(_e)


# ---------------------------------------------------------------- fitur lintas entitas
@app.post("/api/claims/<int:rid>/verify")
def verify_claim(rid):
    """Fitur 9: admin menyetujui/menolak klaim. Menyentuh Claim dan Item."""
    u = current_user()
    if not u or u["role"] != "admin":
        return err("Hanya admin", 403)
    c = DB["claims"].get(rid)
    if not c:
        return err("Klaim tidak ditemukan", 404)
    keputusan = (request.get_json(silent=True) or {}).get("keputusan")
    if keputusan not in ("disetujui", "ditolak"):
        return err("keputusan harus 'disetujui' atau 'ditolak'")
    c["status"] = keputusan
    if keputusan == "disetujui":
        DB["items"][c["id_item"]]["status"] = "dikembalikan"
        for other in DB["claims"].values():  # klaim lain pada barang sama otomatis ditolak
            if other["id_item"] == c["id_item"] and other["id"] != rid and other["status"] == "menunggu":
                other["status"] = "ditolak"
    return jsonify(enrich_claim(c))


@app.get("/api/stats")
def stats():
    """Fitur 10: dashboard statistik (Item + Claim)."""
    items = DB["items"].values()
    return jsonify({
        "hilang": sum(1 for i in items if i["tipe"] == "hilang" and i["status"] != "dikembalikan"),
        "ditemukan": sum(1 for i in items if i["tipe"] == "ditemukan" and i["status"] != "dikembalikan"),
        "dikembalikan": sum(1 for i in items if i["status"] == "dikembalikan"),
        "klaim_menunggu": sum(1 for c in DB["claims"].values() if c["status"] == "menunggu"),
    })


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
