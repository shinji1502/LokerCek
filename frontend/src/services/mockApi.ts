import type {
  AnalyzeInput,
  AnalyzeResult,
  CommunityReport,
  CreateReportInput,
  RedFlagItem,
  RiskLevel,
  ScanHistoryItem,
} from '../types/loker';

const REPORTS_STORAGE_KEY = 'lokercek_community_reports_v1';
const HISTORY_STORAGE_KEY = 'lokercek_scan_history_v1';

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

export const INITIAL_COMMUNITY_REPORTS: CommunityReport[] = [
  {
    id: 'rep-101',
    companyName: 'PT Pertamina Patra Niaga (Palsu)',
    platform: 'WhatsApp',
    riskScore: 94,
    modus: 'Minta transfer tiket travel dan hotel lewat agen fiktif dengan janji reimburse di lokasi interview.',
    snippet: 'Peserta wajib konfirmasi pemesanan tiket ke biro travel panitia sebelum pukul 17.00 WIB, dana diganti 100% setelah tes.',
    reportedAt: '2 jam lalu',
    reporterTag: 'Contoh data komunitas',
  },
  {
    id: 'rep-102',
    companyName: 'PT Angkasa Pura Rekrutmen Nusantara',
    platform: 'Telegram',
    riskScore: 89,
    modus: 'Surat panggilan tes PDF palsu disertai tagihan biaya administrasi tes kesehatan Rp 450.000.',
    snippet: 'Harap melunasi biaya pemeriksaan kesehatan awal ke rekening bendahara panitia atas nama pribadi.',
    reportedAt: '5 jam lalu',
    reporterTag: 'Contoh data komunitas',
  },
  {
    id: 'rep-103',
    companyName: 'Part-Time Like & Follow E-Commerce',
    platform: 'WhatsApp',
    riskScore: 91,
    modus: 'Menawarkan komisi harian dari tugas like produk, lalu memaksa setor deposit bertingkat di grup Telegram.',
    snippet: 'Kerja fleksibel dari HP 15 menit per hari, penghasilan Rp 300.000 sampai Rp 1.500.000 cair ke DANA setelah misi deposit.',
    reportedAt: 'Kemarin',
    reporterTag: 'Contoh data komunitas',
  },
  {
    id: 'rep-104',
    companyName: 'Penyalur Staff Gudang & Packing Cikarang',
    platform: 'Instagram',
    riskScore: 82,
    modus: 'Meminta uang pembuatan kartu anggota, materai, dan seragam Rp 350.000 sebelum kontrak kerja terbit.',
    snippet: 'Langsung kerja tanpa tes, bawa fotokopi KTP dan siapkan biaya administrasi seragam Rp 350rb di tempat.',
    reportedAt: '2 hari lalu',
    reporterTag: 'Contoh data komunitas',
  },
  {
    id: 'rep-105',
    companyName: 'Rekrutmen Teller Bank Mandiri (Akun Tiruan)',
    platform: 'X',
    riskScore: 86,
    modus: 'Tautan Google Form meminta foto KTP, swafoto memegang KTP, dan data rekening aktif menggunakan email @gmail.com.',
    snippet: 'Lengkapi formulir verifikasi data pelamar beserta nomor rekening aktif untuk pencairan uang transport tes.',
    reportedAt: '3 hari lalu',
    reporterTag: 'Contoh data komunitas',
  },
];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractCompanyName(rawText: string): string {
  const ptMatch = rawText.match(/\b(PT\.?\s+[A-Z][A-Za-z0-9&.\s]{2,42}?)(?=\s*\(|\s*[-,:]|\n|$)/);
  if (ptMatch?.[1]) {
    return ptMatch[1].trim().replace(/[.,]+$/, '');
  }

  const cvMatch = rawText.match(/\b(CV\.?\s+[A-Z][A-Za-z0-9&.\s]{2,36}?)(?=\s*\(|\s*[-,:]|\n|$)/);
  if (cvMatch?.[1]) {
    return cvMatch[1].trim().replace(/[.,]+$/, '');
  }

  const firstLine = rawText
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length >= 6 && !line.toLowerCase().startsWith('info lowongan'));

  if (firstLine) {
    return firstLine.slice(0, 48);
  }

  return 'Perusahaan Tidak Teridentifikasi';
}

function buildSnippet(text: string): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (compact.length <= 180) return compact;
  return `${compact.slice(0, 177)}...`;
}

function evaluateJobText(rawText: string): Omit<AnalyzeResult, 'id' | 'inputMode' | 'imagePreviewUrl' | 'analyzedAt'> {
  const lower = rawText.toLowerCase();
  const companyName = extractCompanyName(rawText);
  const flags: RedFlagItem[] = [];
  let score = 14;

  const hasFeeTrap =
    /(biaya|transfer|deposit|reimburse|tiket|travel|akomodasi|seragam|materai|uang jaminan|kartu anggota|bayar|pelunasan)/.test(
      lower
    ) && !/(tidak dipungut biaya|tanpa biaya apa pun|gratis tanpa pungutan)/.test(lower);

  if (hasFeeTrap) {
    score += 40;
    flags.push({
      id: 'flag-fee',
      title: 'Meminta biaya atau skema reimburse mencurigakan',
      detail:
        'Teks menyebut biaya administrasi, seragam, deposit, atau pemesanan tiket travel dengan janji penggantian. Perusahaan resmi tidak membebankan biaya di awal.',
      severity: 'Tinggi',
    });
  }

  const hasFreeEmail = /@(gmail|yahoo|ymail|hotmail|outlook)\.com/.test(lower);
  const claimsBigCorp = /(pt\.?\s|bumn|pertamina|freeport|bank|mandiri|bri|bca|telkom|pln|angkasa pura|kai)/.test(lower);

  if (hasFreeEmail && claimsBigCorp) {
    score += 24;
    flags.push({
      id: 'flag-email',
      title: 'Domain email gratisan mengatasnamakan perusahaan besar',
      detail:
        'Alamat lamaran memakai domain publik seperti Gmail atau Yahoo, padahal lowongan membawa nama perusahaan besar atau BUMN.',
      severity: 'Tinggi',
    });
  } else if (hasFreeEmail) {
    score += 12;
    flags.push({
      id: 'flag-email-general',
      title: 'Menggunakan email pribadi tanpa domain kantor',
      detail:
        'Lamaran diarahkan ke email gratisan. Cek ulang legalitas perusahaan dan situs resminya sebelum mengirim data diri.',
      severity: 'Sedang',
    });
  }

  const hasDataPhishing = /(foto ktp|kk|kartu keluarga|swafoto|selfie ktp|pin|rekening aktif|otp)/.test(lower);
  if (hasDataPhishing) {
    score += 22;
    flags.push({
      id: 'flag-pii',
      title: 'Meminta data identitas sensitif sejak tahap awal',
      detail:
        'Permintaan foto KTP, Kartu Keluarga, atau data rekening di tahap lamaran awal berisiko disalahgunakan untuk pinjol atau pembukaan akun ilegal.',
      severity: 'Tinggi',
    });
  }

  const hasUnrealisticOffer =
    /(tanpa pengalaman|langsung kerja|tanpa tes|15 menit|komisi harian|14\.500|15\.000|18\.000|gaji fantastis)/.test(
      lower
    );
  if (hasUnrealisticOffer) {
    score += 16;
    flags.push({
      id: 'flag-salary',
      title: 'Iming-iming gaji tinggi dengan syarat terlalu longgar',
      detail:
        'Nominal gaji atau komisi tidak sebanding dengan kualifikasi yang diminta dan tidak menjelaskan proses seleksi yang wajar.',
      severity: 'Sedang',
    });
  }

  const hasUrgency = /(hari ini pukul|kuota terbatas|segera konfirmasi|batas waktu hari ini|wajib hari ini)/.test(lower);
  if (hasUrgency) {
    score += 12;
    flags.push({
      id: 'flag-urgency',
      title: 'Tekanan waktu singkat agar pelamar terburu-buru',
      detail:
        'Tenggat konfirmasi yang sangat mepet sering dipakai penipu supaya pelamar tidak sempat mengecek kebenaran info.',
      severity: 'Sedang',
    });
  }

  const hasWaOnly =
    /(whatsapp|wa\.me|08\d{2}[-\s]?\d{3,4}|hubungi ibu|hubungi bapak)/.test(lower) &&
    !/(https?:\/\/|karir\.|careers\.|linkedin\.com)/.test(lower);

  if (hasWaOnly) {
    score += 14;
    flags.push({
      id: 'flag-channel',
      title: 'Kontak hanya melalui nomor WhatsApp pribadi',
      detail:
        'Tidak ada tautan portal karir resmi, situs web perusahaan, atau alamat kantor yang bisa diverifikasi.',
      severity: 'Sedang',
    });
  }

  const hasNoFeeNotice = /(tidak dipungut biaya|tanpa biaya apa pun)/.test(lower);
  const hasCorpDomain = /@[a-z0-9-]+\.(co\.id|id|com)\b/.test(lower) && !hasFreeEmail;
  const hasCareerLink = /(https?:\/\/[a-z0-9.-]+|karir\.|careers\.)/.test(lower);

  if (hasNoFeeNotice) score -= 5;
  if (hasCorpDomain) score -= 4;
  if (hasCareerLink) score -= 3;

  const clampedScore = Math.max(6, Math.min(96, score));

  let status: RiskLevel = 'safe';
  let statusLabel: AnalyzeResult['statusLabel'] = 'Aman';
  let summary = '';

  if (clampedScore >= 70) {
    status = 'scam';
    statusLabel = 'Indikasi Penipuan';
    summary = `Teks lowongan ini menunjukkan beberapa pola penipuan yang sering muncul di grup lowongan kerja. Hindari mentransfer uang atau mengirim foto KTP dan KK sebelum memastikan info langsung ke situs resmi ${companyName}.`;
  } else if (clampedScore >= 35) {
    status = 'caution';
    statusLabel = 'Perlu Waspada';
    summary = `Ada beberapa detail yang belum cukup transparan pada info lowongan ini, sehingga kamu perlu verifikasi tambahan. Pastikan alamat kantor, kanal rekrutmen resmi, dan rekam jejak ${companyName} terlebih dahulu sebelum mengirim CV.`;
  } else {
    status = 'safe';
    statusLabel = 'Aman';
    summary = `Tidak ditemukan indikasi pungutan biaya, permintaan data sensitif berlebihan, atau pola penipuan umum pada teks ini. Meski terlihat wajar, tetap pastikan tautan pendaftaran memang mengarah ke domain resmi ${companyName}.`;
  }

  if (status === 'safe' && flags.length === 0) {
    flags.push(
      {
        id: 'pos-no-fee',
        title: 'Tidak ditemukan indikasi pungutan biaya',
        detail: hasNoFeeNotice
          ? 'Lowongan secara eksplisit menyatakan proses rekrutmen bebas biaya.'
          : 'Tidak ada permintaan transfer, deposit, biaya seragam, maupun tiket travel.',
        severity: 'Positif',
      },
      {
        id: 'pos-channel',
        title: hasCorpDomain || hasCareerLink ? 'Kanal lamaran memakai domain perusahaan' : 'Detail posisi dan syarat tertulis jelas',
        detail:
          hasCorpDomain || hasCareerLink
            ? 'Alamat email atau portal karir mencerminkan domain khusus, bukan sekadar nomor pribadi anonim.'
            : 'Kualifikasi dan deskripsi pekerjaan ditulis secara spesifik sesuai standar rekrutmen normal.',
        severity: 'Positif',
      },
      {
        id: 'pos-pii',
        title: 'Tidak meminta dokumen sensitif di tahap awal',
        detail: 'Lowongan hanya meminta CV atau portofolio kerja, tanpa foto KTP, KK, maupun informasi rekening.',
        severity: 'Positif',
      }
    );
  }

  return {
    companyName,
    riskScore: clampedScore,
    status,
    statusLabel,
    sourceNote: 'Simulasi Tahap 1 (Model Naive Bayes + Analisis Gemini AI)',
    summary,
    flags,
    snippet: buildSnippet(rawText),
  };
}

export async function analyzeLoker(
  input: AnalyzeInput,
  onStageChange?: (stageIndex: number) => void
): Promise<AnalyzeResult> {
  if (input.mode === 'text') {
    const cleaned = (input.text ?? '').trim();
    if (cleaned.length < 20) {
      throw new Error('Teks lowongan terlalu singkat. Tempel minimal satu paragraf info loker agar hasil analisis akurat.');
    }
  } else if (!input.imageDataUrl) {
    throw new Error('Pilih atau seret gambar screenshot poster loker terlebih dahulu.');
  }

  onStageChange?.(0);
  await delay(550);

  onStageChange?.(1);
  await delay(650);

  onStageChange?.(2);
  await delay(650);

  if (input.mode === 'text') {
    const evaluation = evaluateJobText(input.text ?? '');
    return {
      ...evaluation,
      id: `scan-${Date.now()}`,
      inputMode: 'text',
      analyzedAt: new Date().toISOString(),
    };
  }

  const fileName = (input.imageName ?? 'poster-loker.png').toLowerCase();
  const looksSafeByFile = /(resmi|official|asli|valid|safe|magang-kampus)/.test(fileName);

  if (looksSafeByFile) {
    return {
      id: `scan-${Date.now()}`,
      companyName: 'PT Kreasi Digital Nusantara (Dari Poster)',
      riskScore: 16,
      status: 'safe',
      statusLabel: 'Aman',
      sourceNote: 'Simulasi Tahap 1 (OCR Poster + Model Naive Bayes + Gemini AI)',
      summary:
        'Teks pada poster tidak menunjukkan indikasi pungutan biaya maupun permintaan data pribadi sensitif. Tetap cocokkan tautan karir di poster dengan situs web resmi perusahaan sebelum melamar.',
      flags: [
        {
          id: 'img-pos-1',
          title: 'Tidak ada permintaan biaya administrasi pada poster',
          detail: 'Hasil pembacaan poster tidak menemukan instruksi transfer, deposit, atau pembelian seragam.',
          severity: 'Positif',
        },
        {
          id: 'img-pos-2',
          title: 'Mencantumkan informasi posisi dan kanal resmi',
          detail: 'Deskripsi peran dan kualifikasi terlihat proporsional untuk level magang atau fresh graduate.',
          severity: 'Positif',
        },
      ],
      snippet: `Poster diunggah: ${input.imageName ?? 'screenshot-poster.png'}`,
      inputMode: 'image',
      imagePreviewUrl: input.imageDataUrl,
      analyzedAt: new Date().toISOString(),
    };
  }

  return {
    id: `scan-${Date.now()}`,
    companyName: 'Rekrutmen Staff Administrasi (Terdeteksi di Poster)',
    riskScore: 76,
    status: 'scam',
    statusLabel: 'Indikasi Penipuan',
    sourceNote: 'Simulasi Tahap 1 (OCR Poster + Model Naive Bayes + Gemini AI)',
    summary:
      'Poster ini memuat pola yang sering ditemukan pada lowongan palsu di media sosial: kontak pendaftaran hanya nomor WhatsApp pribadi dan janji langsung kerja tanpa tahapan seleksi yang jelas. Jangan transfer biaya apa pun sebelum mengecek kantor perusahaan.',
    flags: [
      {
        id: 'img-flag-1',
        title: 'Pendaftaran diarahkan langsung ke nomor WhatsApp pribadi',
        detail:
          'Poster tidak menyertakan domain situs resmi atau alamat email korporat yang dapat diverifikasi.',
        severity: 'Tinggi',
      },
      {
        id: 'img-flag-2',
        title: 'Tawaran gaji tidak proporsional dengan syarat pengalaman',
        detail:
          'Menjanjikan penghasilan tinggi untuk pelamar tanpa pengalaman dan tanpa rincian proses wawancara.',
        severity: 'Sedang',
      },
      {
        id: 'img-flag-3',
        title: 'Identitas legal dan alamat kantor tidak tercantum lengkap',
        detail:
          'Nama PT pada poster sangat umum dan belum dilengkapi alamat gedung yang bisa dicek di Google Maps.',
        severity: 'Sedang',
      },
    ],
    snippet: `Poster diunggah: ${input.imageName ?? 'screenshot-poster.png'}`,
    inputMode: 'image',
    imagePreviewUrl: input.imageDataUrl,
    analyzedAt: new Date().toISOString(),
  };
}

export async function fetchCommunityReports(): Promise<CommunityReport[]> {
  await delay(260);
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return INITIAL_COMMUNITY_REPORTS;
    const parsed = JSON.parse(raw) as CommunityReport[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_COMMUNITY_REPORTS;
  } catch {
    return INITIAL_COMMUNITY_REPORTS;
  }
}

export async function submitCommunityReport(payload: CreateReportInput): Promise<CommunityReport> {
  await delay(420);
  const companyName = payload.companyName.trim();
  const modus = payload.modus.trim();
  const snippet = payload.snippet.trim();

  if (!companyName || !modus || !snippet) {
    throw new Error('Lengkapi nama perusahaan, alasan/modus, dan cuplikan teks sebelum mengirim laporan.');
  }

  const evalEstimate = evaluateJobText(`${companyName}\n${modus}\n${snippet}`);
  const computedScore = Math.max(72, evalEstimate.riskScore);

  const newReport: CommunityReport = {
    id: `rep-${Date.now()}`,
    companyName,
    platform: payload.platform,
    riskScore: computedScore,
    modus,
    snippet: buildSnippet(snippet),
    reportedAt: 'Baru saja',
    reporterTag: 'Laporan baru',
  };

  try {
    const existing = await fetchCommunityReports();
    const updated = [newReport, ...existing];
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues in mock mode
  }

  return newReport;
}

export function loadUserHistory(userId: string): ScanHistoryItem[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_STORAGE_KEY}_${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScanHistoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserHistoryItem(userId: string, result: AnalyzeResult): ScanHistoryItem[] {
  const current = loadUserHistory(userId);
  const nextItem: ScanHistoryItem = {
    id: result.id,
    result,
    savedAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...current.filter((item) => item.id !== result.id)].slice(0, 30);
  try {
    localStorage.setItem(`${HISTORY_STORAGE_KEY}_${userId}`, JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues in mock mode
  }
  return updated;
}

export function deleteUserHistoryItem(userId: string, itemId: string): ScanHistoryItem[] {
  const current = loadUserHistory(userId);
  const updated = current.filter((item) => item.id !== itemId);
  try {
    localStorage.setItem(`${HISTORY_STORAGE_KEY}_${userId}`, JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues in mock mode
  }
  return updated;
}

export function clearUserHistory(userId: string): ScanHistoryItem[] {
  try {
    localStorage.removeItem(`${HISTORY_STORAGE_KEY}_${userId}`);
  } catch {
    // Ignore storage issues in mock mode
  }
  return [];
}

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
