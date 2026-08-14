# 📡 Dokumentasi API Endpoint BANTU NETRA

Dokumentasi lengkap untuk seluruh API endpoint pada sistem BANTU NETRA backend server (Express.js + Drizzle ORM).

---

## 🌐 Baseline Server

- **Base URL:** `http://localhost:5000` (dapat dikonfigurasi via `VITE_API_URL`)
- **Format Data:** `application/json`
- **Otentikasi:** JSON Web Token (JWT)
  - Melalui **Cookie HTTP-Only** (`token`)
  - Atau melalui **Header Authorization** (`Authorization: Bearer <token>`)

---

## 📋 Ringkasan Endpoint

| Endpoint | Method | Otentikasi | Role | Deskripsi |
|---|---|---|---|---|
| `/register` | `POST` | ❌ Publik | Semua | Pendaftaran akun pengguna baru |
| `/login` | `POST` | ❌ Publik | Semua | Login & pembuat JWT token |
| `/user/me` | `GET` | ✅ Wajib | Semua | Mengambil profil user aktif |
| `/user/logout` | `POST` | ✅ Wajib | Semua | Logout akun & matikan status online |
| `/relawan/status` | `PATCH` | ✅ Wajib | `RELAWAN` | Mengubah status online/offline relawan |
| `/relawan/online` | `GET` | ✅ Wajib | Semua | Mengambil daftar relawan yang sedang online |
| `/agora/rtc-token` | `GET` | ✅ Wajib | Semua | Mengambil token RTC Agora untuk video call |

---

## 🔑 Detail Endpoint

### 1. Registrasi Akun
Mendaftarkan akun pengguna baru ke dalam sistem.

- **URL:** `/register` (atau `/register/register`)
- **Method:** `POST`
- **Otentikasi:** Tidak Ada

#### Request Body
```json
{
  "name": "John Doe",
  "phone": "081234567890",
  "password": "password123",
  "role": "TUNANETRA"
}
```
*Catatan Role:* Pilihan role harus berupa `"TUNANETRA"` atau `"RELAWAN"`.

#### Response (201 Created)
```json
{
  "success": true,
  "message": "Pendaftaran berhasil.",
  "data": {
    "id": "e84f5a3b-281b-4f92-a123-bc99d9e928fa",
    "name": "John Doe",
    "phone": "081234567890",
    "role": "TUNANETRA",
    "is_online": false,
    "created_at": "2026-08-11T12:00:00.000Z"
  }
}
```

#### Error Response
- **400 Bad Request:** Field wajib belum diisi atau role tidak sesuai.
- **409 Conflict:** Nomor telepon sudah terdaftar.
- **500 Internal Server Error:** Kegagalan pada server.

---

### 2. Login Akun
Otentikasi pengguna menggunakan nama dan password.

- **URL:** `/login`
- **Method:** `POST`
- **Otentikasi:** Tidak Ada

#### Request Body
```json
{
  "name": "John Doe",
  "password": "password123"
}
```

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Login berhasil.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "e84f5a3b-281b-4f92-a123-bc99d9e928fa",
    "name": "John Doe",
    "phone": "081234567890",
    "role": "TUNANETRA",
    "is_online": true
  }
}
```
*Catatan:* Token juga disimpan secara otomatis di cookie HTTP-Only bernama `token`.

#### Error Response
- **400 Bad Request:** Nama atau password wajib diisi / password salah.
- **404 Not Found:** User tidak ditemukan.

---

### 3. Profil Pengguna Aktif
Mengambil data profil pengguna yang sedang login berdasarkan JWT token.

- **URL:** `/user/me`
- **Method:** `GET`
- **Otentikasi:** Wajib (Header `Authorization: Bearer <token>` atau Cookie `token`)

#### Response (200 OK)
```json
{
  "success": true,
  "data": {
    "id": "e84f5a3b-281b-4f92-a123-bc99d9e928fa",
    "name": "John Doe",
    "phone": "081234567890",
    "role": "TUNANETRA",
    "is_online": true
  }
}
```

#### Error Response
- **401 Unauthorized:** Akses ditolak. Silakan login terlebih dahulu.
- **403 Forbidden:** Token tidak valid atau kadaluwarsa.
- **404 Not Found:** User tidak ditemukan.

---

### 4. Logout Pengguna
Mengubah status online pengguna menjadi `false` dan menghapus cookie otentikasi.

- **URL:** `/user/logout`
- **Method:** `POST`
- **Otentikasi:** Wajib

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Logout berhasil."
}
```

---

### 5. Update Status Relawan
Mengubah status ketersediaan (online/offline) pengguna dengan role `RELAWAN`.

- **URL:** `/relawan/status`
- **Method:** `PATCH`
- **Otentikasi:** Wajib (Role khusus: `RELAWAN`)

#### Request Body
```json
{
  "is_online": true
}
```

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Status relawan berhasil diperbarui menjadi Online.",
  "data": {
    "id": "a1234567-89ab-cdef-0123-456789abcdef",
    "name": "Jane Relawan",
    "is_online": true
  }
}
```

#### Error Response
- **400 Bad Request:** Field `is_online` harus berupa boolean.
- **403 Forbidden:** Anda tidak memiliki hak akses (bukan RELAWAN).

---

### 6. Daftar Relawan Online
Melihat daftar relawan yang sedang berstatus `is_online = true`.

- **URL:** `/relawan/online`
- **Method:** `GET`
- **Otentikasi:** Wajib

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Berhasil mengambil daftar relawan online.",
  "count": 1,
  "data": [
    {
      "id": "a1234567-89ab-cdef-0123-456789abcdef",
      "name": "Jane Relawan",
      "phone": "081299990000",
      "is_online": true
    }
  ]
}
```

---

### 7. Token Agora RTC (Video Call)
Membuat RTC Token Agora untuk kebutuhan panggilan video real-time antara Tunanetra dan Relawan.

- **URL:** `/agora/rtc-token`
- **Method:** `GET`
- **Otentikasi:** Wajib (Header `Authorization: Bearer <token>`)

#### Query Parameters
| Parameter | Tipe | Status | Deskripsi |
|---|---|---|---|
| `channelName` | `string` | **Wajib** | Nama channel video call (contoh: `bantunetra-room`) |
| `uid` | `number` / `string` | Opsional | ID numerik user Agora (default: 0) |
| `role` | `string` | Opsional | `"publisher"` (default) atau `"subscriber"` |

#### Contoh Request URL
```
GET /agora/rtc-token?channelName=bantunetra-room&uid=12345
```

#### Response (200 OK)
```json
{
  "token": "007eJxTYJg...",
  "appId": "8f0329...",
  "channelName": "bantunetra-room",
  "uid": 12345,
  "expiresIn": 3600
}
```

#### Error Response
- **400 Bad Request:** `channelName` belum diisi atau kredensial Agora belum terpasang di `.env` server.
- **500 Internal Server Error:** Gagal meng-generate token Agora.
