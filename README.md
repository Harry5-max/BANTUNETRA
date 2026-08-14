# BANTU NETRA 👁️🤝

Aplikasi pendukung penyandang tunanetra yang menghubungkan penggunanya dengan relawan secara real-time melalui Video Call dan dukungan lokasi.

## 🚀 Panduan Memulai

### 1. Instalasi Dependensi
Jalankan perintah berikut pada folder **server** dan **client**:

```bash
# Instalasi pada folder server
cd server
npm install

# Instalasi pada folder client
cd client
npm install
```

### 2. Konfigurasi Environment Variables (.env)
- Pada folder `server`, ubah file `.env.bak` (atau buat file baru `.env`) lalu lengkapi kredensial:
  - Database PostgreSQL Connection String
  - `JWT_SECRET`
  - `AGORA_APP_ID` & `AGORA_APP_CERTIFICATE`

### 3. Menjalankan Aplikasi
Jalankan dev server pada masing-masing folder:

```bash
# Menjalankan server (Port 5000)
npm run dev

# Menjalankan client (Port 5173 / Vite)
npm run dev
```

---

## 📄 Dokumentasi API
Dokumentasi lengkap API Endpoint dapat dilihat di [ENDPOINTS.md](./ENDPOINTS.md).
