import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Flag,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AnalyzeResult, RedFlagItem } from '../../types/loker';

interface ResultPanelProps {
  result: AnalyzeResult | null;
  isSavedToHistory: boolean;
  onReportClick: (result: AnalyzeResult) => void;
}

function getStatusStyles(status: AnalyzeResult['status']) {
  if (status === 'safe') {
    return {
      badgeBg: 'bg-safe-bg border-safe-border text-safe-text',
      barColor: 'bg-safe-accent',
      scoreText: 'text-safe-text',
      icon: ShieldCheck,
    };
  }
  if (status === 'caution') {
    return {
      badgeBg: 'bg-warn-bg border-warn-border text-warn-text',
      barColor: 'bg-warn-accent',
      scoreText: 'text-warn-text',
      icon: AlertTriangle,
    };
  }
  return {
    badgeBg: 'bg-scam-bg border-scam-border text-scam-text',
    barColor: 'bg-scam-accent',
    scoreText: 'text-scam-text',
    icon: ShieldAlert,
  };
}

function getFlagStyles(severity: RedFlagItem['severity']) {
  if (severity === 'Tinggi') {
    return {
      borderLeft: 'border-l-scam-accent',
      tag: 'bg-scam-bg text-scam-text border-scam-border',
      label: 'Tinggi',
    };
  }
  if (severity === 'Sedang') {
    return {
      borderLeft: 'border-l-warn-accent',
      tag: 'bg-warn-bg text-warn-text border-warn-border',
      label: 'Sedang',
    };
  }
  return {
    borderLeft: 'border-l-safe-accent',
    tag: 'bg-safe-bg text-safe-text border-safe-border',
    label: 'Positif',
  };
}

export function ResultPanel({ result, isSavedToHistory, onReportClick }: ResultPanelProps) {
  if (!result) {
    return (
      <section
        aria-label="Panduan hasil verifikasi"
        className="flex h-full flex-col justify-between rounded-xl border border-border bg-surface p-5 sm:p-6"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-ink">
            Hasil verifikasi tampil di sini
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
            Tempel pesan lowongan kerja atau unggah tangkapan layar poster di sebelah kiri, lalu klik{' '}
            <span className="font-semibold text-ink">Analisis Sekarang</span>.
          </p>

          <div className="mt-5 border-t border-border pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Pola yang diperiksa LokerCek
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-ink-secondary">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <span>Pungutan biaya administrasi, seragam, deposit, atau skema reimburse tiket travel.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <span>Kesesuaian domain email, tautan portal karir, dan kontak rekrutmen perusahaan.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <span>Permintaan data pribadi sensitif di tahap awal seperti foto KTP, KK, atau rekening.</span>
              </li>
            </ul>
          </div>
        </div>

        <p className="mt-6 rounded-lg bg-paper p-3 text-xs leading-relaxed text-ink-muted">
          Catatan: Pemeriksaan menggunakan model Naive Bayes dan analisis Gemini AI. Selalu konfirmasi ulang ke situs resmi perusahaan sebelum mengirim data diri.
        </p>
      </section>
    );
  }

  const statusMeta = getStatusStyles(result.status);
  const StatusIcon = statusMeta.icon;
  const googleSearchUrl =
    result.googleSearchUrl ??
    `https://www.google.com/search?q=${encodeURIComponent(
      `${result.companyName} lowongan resmi penipuan`
    )}`;
  const googleMapsUrl =
    result.googleMapsUrl ??
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(result.companyName)}`;

  const hasRedFlags = result.flags.some((flag) => flag.severity !== 'Positif');
  const hasHighRedFlag = result.flags.some((flag) => flag.severity === 'Tinggi');
  const summaryLooksContradictory =
    hasHighRedFlag &&
    /(berisiko rendah|terlihat aman|tidak ditemukan indikasi|pola pungutan biaya.*tidak)/i.test(
      result.summary
    );
  const displaySummary = summaryLooksContradictory
    ? 'Ditemukan indikasi penipuan tingkat tinggi pada teks lowongan ini. Jangan mentransfer uang atau mengirim data pribadi sensitif sebelum memverifikasi langsung melalui kanal resmi perusahaan.'
    : result.summary;

  return (
    <section
      aria-label="Hasil analisis lowongan"
      aria-live="polite"
      className="rounded-xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-ink-muted">Instansi terdeteksi</p>
          <h2 className="mt-0.5 break-words font-display text-xl font-bold text-ink">
            {result.companyName}
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-semibold ${statusMeta.badgeBg}`}
        >
          <StatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{result.statusLabel}</span>
        </span>
      </div>

      <div className="mt-4 rounded-lg border border-border bg-paper p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-ink">Skor Risiko</span>
          <div className="flex items-baseline gap-1">
            <span className={`tabular-nums font-display text-3xl font-extrabold ${statusMeta.scoreText}`}>
              {result.riskScore}
            </span>
            <span className="tabular-nums text-sm font-medium text-ink-muted">/ 100</span>
          </div>
        </div>

        <div
          role="progressbar"
          aria-label="Tingkat risiko lowongan"
          aria-valuenow={result.riskScore}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2.5 h-3 w-full overflow-hidden rounded bg-border"
        >
          <div
            className={`h-full rounded transition-all ${statusMeta.barColor}`}
            style={{ width: `${result.riskScore}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-ink-muted">
          <span>0 Aman</span>
          <span>35 Waspada</span>
          <span>70+ Penipuan</span>
        </div>

        <p className="mt-3 border-t border-border pt-2.5 text-xs text-ink-muted">
          Sumber penilaian: <span className="font-medium text-ink-secondary">{result.sourceNote}</span>
        </p>
        {result.topKeywords && result.topKeywords.length > 0 ? (
          <p className="mt-1.5 text-xs text-ink-muted">
            Kata kunci paling berpengaruh:{' '}
            <span className="font-medium text-ink-secondary">{result.topKeywords.join(', ')}</span>
          </p>
        ) : null}
      </div>

      <div className="mt-5">
        <h3 className="text-sm font-semibold text-ink">Ringkasan Analisis</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{displaySummary}</p>
      </div>

      <div className="mt-5">
        <h3 className="text-sm font-semibold text-ink">
          {hasRedFlags ? 'Indikasi Mencurigakan (Red Flag)' : 'Indikator Keamanan yang Ditemukan'}
        </h3>
        <ul className="mt-2.5 space-y-2.5">
          {result.flags.map((flag) => {
            const flagStyle = getFlagStyles(flag.severity);
            return (
              <li
                key={flag.id}
                className={`rounded-lg border border-border border-l-4 bg-paper/60 p-3.5 ${flagStyle.borderLeft}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{flag.title}</p>
                  <span
                    className={`shrink-0 rounded border px-2 py-0.5 text-xs font-semibold ${flagStyle.tag}`}
                  >
                    {flagStyle.label}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{flag.detail}</p>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-6 border-t border-border pt-4">
        <p className="text-xs font-semibold text-ink-muted">Aksi Lanjutan</p>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a
            href={googleSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-paper-soft"
          >
            <Search className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <span>Cek Perusahaan di Google</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
          </a>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-paper-soft"
          >
            <MapPin className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <span>Cek di Google Maps</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => onReportClick(result)}
          className="mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-scam-border bg-scam-bg px-4 text-sm font-semibold text-scam-text transition-colors hover:bg-scam-border/40"
        >
          <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Laporkan ke Komunitas</span>
        </button>

        {isSavedToHistory ? (
          <p className="mt-3 text-xs text-safe-text">
            Hasil ini otomatis tersimpan di halaman Riwayat Saya.
          </p>
        ) : null}
      </div>
    </section>
  );
}
