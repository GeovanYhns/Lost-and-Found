# Campus Lost & Found

Aplikasi web untuk melapor, mencari, dan mengklaim barang hilang di kampus.
Tugas 11 no. 2, Komputasi Awan dan Terdistribusi, Kelompok Sunday (IF-12-01).

## Struktur
- `backend/`  : REST API Flask (Python). Data disimpan di dict Python, tanpa database.
- `frontend/` : situs statis (HTML, CSS, JS). Memanggil back-end lewat HTTP (`fetch`).

## Menjalankan
```
cd backend
pip install -r requirements.txt
python app.py            # http://localhost:5000

cd frontend
python -m http.server 8000   # buka http://localhost:8000
```
Alamat API diatur di `frontend/config.js`.

## Akun demo
- Admin: `ADMIN01` / `admin123`
- Mahasiswa: `103112400046` / `mhs123`

## Endpoint
| Method | Path | Keterangan |
|---|---|---|
| POST | /api/register, /api/login | autentikasi (token Bearer) |
| GET/POST | /api/users, /api/categories, /api/items, /api/claims | list / tambah |
| GET/PUT/DELETE | /api/{entitas}/{id} | detail / ubah / hapus |
| GET | /api/items?q=&kategori=&tipe=&status= | cari dan filter barang |
| POST | /api/claims/{id}/verify | admin setujui/tolak klaim (Claim + Item) |
| GET | /api/stats | statistik dashboard (Item + Claim) |

Data hilang saat server dimatikan (sesuai ketentuan tanpa database).
