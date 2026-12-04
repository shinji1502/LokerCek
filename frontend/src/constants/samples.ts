export const SAMPLE_SCAM_JOB = `INFO LOWONGAN KERJA BUMN TERBARU 2026
PT Pertamina Patra Niaga (Rekrutmen Regional)
Dibutuhkan segera posisi Staff Administrasi & Operator untuk lulusan SMA/SMK/D3/S1 semua jurusan (fresh graduate diutamakan, tanpa pengalaman bisa melamar).
Gaji pokok Rp 14.500.000 - Rp 18.000.000/bulan + tunjangan penuh.

Peserta yang dipanggil interview wajib memesan tiket perjalanan dan akomodasi melalui biro travel resmi panitia (biaya Rp 1.850.000 akan di-reimburse 100% saat tiba di lokasi tes).
Kirim CV, foto KTP, dan KK segera ke email: hrd.rekrutmen.pertamina2026@gmail.com atau konfirmasi langsung ke WhatsApp Ibu Rina 0812-9900-XXXX. Kuota terbatas, batas konfirmasi hari ini pukul 17.00 WIB.`;

export const SAMPLE_SAFE_JOB = `Lowongan Magang: Frontend Developer Intern (Hybrid, Jakarta Selatan)
PT Teknologi Edukasi Nusantara (RuangBelajar)

Kualifikasi:
- Mahasiswa aktif semester 5 ke atas atau fresh graduate bidang Informatika, Sistem Informasi, atau setara.
- Terbiasa membangun antarmuka web dengan HTML, CSS, TypeScript, dan React.
- Memiliki portofolio proyek kuliah atau GitHub yang dapat ditinjau.

Durasi magang 4 sampai 6 bulan dengan uang saku bulanan dan bimbingan langsung dari tim engineering.
Kirim lamaran melalui portal karir resmi: https://karir.ruangbelajar.id/intern-frontend atau email resmi recruitment@ruangbelajar.id dengan subjek "Frontend Intern - Nama".
Catatan: Seluruh proses rekrutmen PT Teknologi Edukasi Nusantara tidak dipungut biaya apa pun.`;

export function formatIndonesianDate(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatRelativeIndonesianTime(isoString: string): string {
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) return isoString;

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return 'Baru saja';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Kemarin';
  if (diffDays < 7) return `${diffDays} hari lalu`;

  return formatIndonesianDate(isoString);
}
