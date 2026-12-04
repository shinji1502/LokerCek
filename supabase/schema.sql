-- LokerCek Supabase Schema & Row Level Security (RLS)
-- Jalankan seluruh skrip ini di SQL Editor proyek Supabase Anda.

create extension if not exists pgcrypto;

-- 1. Tabel riwayat pengecekan pengguna
create table if not exists public.scan_histories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  input_snippet text not null,
  company_name text,
  risk_score integer not null check (risk_score >= 0 and risk_score <= 100),
  status_label text not null,
  summary text,
  red_flags jsonb not null default '[]'::jsonb,
  safety_signals jsonb not null default '[]'::jsonb,
  google_search_url text,
  google_maps_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_scan_histories_user_created
  on public.scan_histories (user_id, created_at desc);

-- 2. Tabel laporan komunitas
create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  reporter_name text not null,
  company_name text not null,
  platform_source text not null check (platform_source in ('WhatsApp', 'Telegram', 'Instagram', 'X')),
  reason text not null,
  evidence_snippet text not null,
  risk_score integer not null default 80 check (risk_score >= 0 and risk_score <= 100),
  created_at timestamptz not null default now()
);

create index if not exists idx_community_reports_created
  on public.community_reports (created_at desc);

-- 3. Aktifkan Row Level Security (RLS)
alter table public.scan_histories enable row level security;
alter table public.community_reports enable row level security;

-- Policy untuk scan_histories (hanya pemilik akun)
drop policy if exists "Users can view their own scan histories" on public.scan_histories;
create policy "Users can view their own scan histories"
  on public.scan_histories
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own scan histories" on public.scan_histories;
create policy "Users can insert their own scan histories"
  on public.scan_histories
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own scan histories" on public.scan_histories;
create policy "Users can delete their own scan histories"
  on public.scan_histories
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Policy untuk community_reports (publik baca, authenticated tulis, pemilik hapus)
drop policy if exists "Anyone can view community reports" on public.community_reports;
create policy "Anyone can view community reports"
  on public.community_reports
  for select
  to public
  using (true);

drop policy if exists "Authenticated users can insert community reports" on public.community_reports;
create policy "Authenticated users can insert community reports"
  on public.community_reports
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own community reports" on public.community_reports;
create policy "Users can delete their own community reports"
  on public.community_reports
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 4. Data awal (seed) laporan komunitas realistis Indonesia (user_id = NULL)
insert into public.community_reports (
  user_id,
  reporter_name,
  company_name,
  platform_source,
  reason,
  evidence_snippet,
  risk_score,
  created_at
)
select
  seed.user_id,
  seed.reporter_name,
  seed.company_name,
  seed.platform_source,
  seed.reason,
  seed.evidence_snippet,
  seed.risk_score,
  seed.created_at
from (
  values
    (
      null::uuid,
      'Contoh data komunitas',
      'PT Pertamina Patra Niaga (Palsu)',
      'WhatsApp',
      'Minta transfer tiket travel dan hotel lewat agen fiktif dengan janji reimburse di lokasi interview.',
      'Peserta wajib konfirmasi pemesanan tiket ke biro travel panitia sebelum pukul 17.00 WIB, dana diganti 100% setelah tes.',
      94,
      now() - interval '2 hours'
    ),
    (
      null::uuid,
      'Contoh data komunitas',
      'PT Angkasa Pura Rekrutmen Nusantara',
      'Telegram',
      'Surat panggilan tes PDF palsu disertai tagihan biaya administrasi tes kesehatan Rp 450.000.',
      'Harap melunasi biaya pemeriksaan kesehatan awal ke rekening bendahara panitia atas nama pribadi.',
      89,
      now() - interval '5 hours'
    ),
    (
      null::uuid,
      'Contoh data komunitas',
      'Part-Time Like & Follow E-Commerce',
      'WhatsApp',
      'Menawarkan komisi harian dari tugas like produk, lalu memaksa setor deposit bertingkat di grup Telegram.',
      'Kerja fleksibel dari HP 15 menit per hari, penghasilan Rp 300.000 sampai Rp 1.500.000 cair ke DANA setelah misi deposit.',
      91,
      now() - interval '1 day'
    ),
    (
      null::uuid,
      'Contoh data komunitas',
      'Penyalur Staff Gudang & Packing Cikarang',
      'Instagram',
      'Meminta uang pembuatan kartu anggota, materai, dan seragam Rp 350.000 sebelum kontrak kerja terbit.',
      'Langsung kerja tanpa tes, bawa fotokopi KTP dan siapkan biaya administrasi seragam Rp 350rb di tempat.',
      82,
      now() - interval '2 days'
    ),
    (
      null::uuid,
      'Contoh data komunitas',
      'Rekrutmen Teller Bank Mandiri (Akun Tiruan)',
      'X',
      'Tautan Google Form meminta foto KTP, swafoto memegang KTP, dan data rekening aktif menggunakan email @gmail.com.',
      'Lengkapi formulir verifikasi data pelamar beserta nomor rekening aktif untuk pencairan uang transport tes.',
      86,
      now() - interval '3 days'
    )
) as seed(user_id, reporter_name, company_name, platform_source, reason, evidence_snippet, risk_score, created_at)
where not exists (
  select 1 from public.community_reports limit 1
);
