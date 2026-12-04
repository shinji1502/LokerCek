# LokerCek

Alat verifikasi instan untuk membantu mahasiswa dan fresh graduate mengecek keamanan info lowongan kerja atau magang dari WhatsApp, Telegram, Instagram, dan X sebelum mengirim CV maupun data pribadi.

## Fitur Utama

- **Cek Loker (Tanpa Login):** Tempel teks lowongan atau unggah tangkapan layar poster untuk mendapatkan skor risiko `0-100`, label status (`Aman`, `Perlu Waspada`, `Indikasi Penipuan`), ringkasan bahasa santai, daftar red flag spesifik, dan tombol verifikasi cepat ke Google Search serta Google Maps.
- **Laporan Komunitas:** Daftar laporan loker palsu dari pengguna lain lengkap dengan pencarian dan filter platform (`WhatsApp`, `Telegram`, `Instagram`, `X`). Pengguna yang login Google dapat mengirim dan menghapus laporannya sendiri.
- **Riwayat Saya:** Menyimpan hasil pemeriksaan secara otomatis per akun menggunakan Supabase Auth (Google OAuth) dan Row Level Security (RLS).
- **Web & Android APK:** Frontend React + Vite dibungkus dengan Capacitor Android (`com.lokercek.app`) serta workflow GitHub Actions untuk auto-build `app-debug.apk`.

## Arsitektur Proyek

- `frontend/`: Aplikasi React + TypeScript + Tailwind CSS + Supabase JS + Capacitor Android.
- `backend/`: REST API Python FastAPI + Scikit-Learn (`TF-IDF + Multinomial Naive Bayes`) + Google Gemini AI (`gemini-2.5-flash` untuk OCR poster dan analisis red flag terstruktur).
- `supabase/schema.sql`: Skema tabel `scan_histories`, `community_reports`, kebijakan RLS, dan 5 data seed awal.
- `.github/workflows/build-apk.yml`: Pipeline CI untuk membangun `app-debug.apk`.

---

## 1. Menjalankan Backend (Machine Learning + FastAPI)

### Setup Virtual Environment & Dependensi

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### Melatih Model Machine Learning (Naive Bayes)

```powershell
python ml/train.py
```

Perintah ini melatih model `TF-IDF + Multinomial Naive Bayes` dari `backend/data/loker_dataset.csv` dan menghasilkan `backend/ml/model.pkl`, `backend/ml/vectorizer.pkl`, serta `backend/ml/metrics.json`.

### Konfigurasi Environment Backend

Salin `backend/.env.example` menjadi `backend/.env`, lalu isi API key Gemini Anda:

```env
GEMINI_API_KEY=your_gemini_api_key_here
ALLOWED_ORIGINS=http://localhost:5173,http://localhost,capacitor://localhost
```

### Menjalankan Server API

```powershell
uvicorn app.main:app --reload --port 8000
```

Cek kesehatan server di `http://localhost:8000/api/health` dan dokumentasi interaktif di `http://localhost:8000/docs`.

---

## 2. Setup Supabase (Database, RLS & Google Login)

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka menu **SQL Editor**, salin seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
   Skrip ini membuat tabel `scan_histories` dan `community_reports`, mengaktifkan Row Level Security (RLS), serta mengisi 5 contoh laporan komunitas awal.
3. Aktifkan **Google Provider** di **Authentication > Providers > Google** (isi Client ID & Client Secret dari Google Cloud Console).
4. Tambahkan daftar **Redirect URLs** di **Authentication > URL Configuration**:
   - Web lokal: `http://localhost:5173`
   - Web produksi (jika ada): `https://domain-anda.com`
   - Aplikasi Android Capacitor: `com.lokercek.app://login-callback`

---

## 3. Menjalankan Frontend Web

Salin `frontend/.env.example` menjadi `frontend/.env` dan isi nilainya:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

Instal dependensi dan jalankan dev server:

```powershell
cd frontend
npm install
npm run dev
```

Aplikasi web dapat diakses di `http://localhost:5173`. Untuk build produksi:

```powershell
npm run build
```

---

## 4. Build & Unduh Android APK (Capacitor)

### Build Manual di Lokal (Butuh Android Studio / Java 17 + Android SDK)

```powershell
cd frontend
npm run build
npx cap sync android
cd android
.\gradlew assembleDebug
```

File APK berada di `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

### Auto-Build APK lewat GitHub Actions

1. Buka repository GitHub Anda, lalu masuk ke **Settings > Secrets and variables > Actions**.
2. Tambahkan 3 Repository Secrets berikut:
   - `VITE_API_BASE_URL` (URL backend publik Anda, misalnya URL Railway/Render/Cloud Run)
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Push ke branch `main` atau jalankan workflow **Build LokerCek Android APK** secara manual di tab **Actions**.
4. Setelah workflow selesai, unduh artifact **`LokerCek-debug-apk`** dari halaman ringkasan workflow.
