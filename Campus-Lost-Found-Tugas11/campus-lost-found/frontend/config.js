// Alamat back-end (HTTP). Otomatis memakai localhost:5000 saat dijalankan lokal di port 8000, dan /api saat di-deploy.
window.API_URL =
  (location.hostname === "localhost" || location.hostname === "127.0.0.1") && location.port === "8000"
    ? "http://localhost:5000/api"
    : "/api";
