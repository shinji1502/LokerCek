import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Clock,
  FileText,
  ImageUp,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ResultPanel } from '../components/checker/ResultPanel';
import { formatIndonesianDate } from '../constants/samples';
import { useAuth } from '../context/AuthContext';
import type { AnalyzeResult, ScanHistoryItem } from '../types/loker';

interface HistoryPageProps {
  history: ScanHistoryItem[];
  isLoading: boolean;
  loadError: string | null;
  onRetryLoad: () => void;
  onDeleteItem: (itemId: string) => void;
  onClearAll: () => void;
  onGoToCheck: () => void;
  onReportFromResult: (result: AnalyzeResult) => void;
}

function getBadgeStyle(status: AnalyzeResult['status']) {
  if (status === 'safe') {
    return {
      className: 'border-safe-border bg-safe-bg text-safe-text',
      icon: ShieldCheck,
    };
  }
  if (status === 'caution') {
    return {
      className: 'border-warn-border bg-warn-bg text-warn-text',
      icon: AlertTriangle,
    };
  }
  return {
    className: 'border-scam-border bg-scam-bg text-scam-text',
    icon: ShieldAlert,
  };
}

export function HistoryPage({
  history,
  isLoading,
  loadError,
  onRetryLoad,
  onDeleteItem,
  onClearAll,
  onGoToCheck,
  onReportFromResult,
}: HistoryPageProps) {
  const { user, isAuthLoading, authError, loginWithGoogle } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(history[0]?.id ?? null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  useEffect(() => {
    if (history.length === 0) {
      setSelectedId(null);
      setMobileDetailOpen(false);
      return;
    }
    const stillExists = history.some((item) => item.id === selectedId);
    if (!stillExists) {
      setSelectedId(history[0].id);
    }
  }, [history, selectedId]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-border bg-surface p-6 text-center sm:p-8">
        <span
          aria-hidden="true"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand"
        >
          <Lock className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-xl font-bold text-ink">
          Riwayat pengecekan tersimpan per akun
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Masuk dengan akun Google agar setiap hasil cek lowongan kerja tersimpan otomatis dan mudah kamu buka lagi kapan saja.
        </p>

        {authError ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-scam-border bg-scam-bg px-3.5 py-2.5 text-left text-xs text-scam-text"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        ) : null}

        <button
          type="button"
          disabled={isAuthLoading}
          onClick={() => void loginWithGoogle()}
          className="mt-5 inline-flex min-h-[46px] items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:bg-brand-active disabled:opacity-65"
        >
          {isAuthLoading ? 'Memproses login...' : 'Masuk dengan Google'}
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div role="status" aria-live="polite" className="space-y-4">
        <p className="text-sm text-ink-secondary">Memuat riwayat pengecekan dari akun...</p>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                aria-hidden="true"
                className="h-32 rounded-xl border border-border bg-surface p-4"
              >
                <div className="h-4 w-24 rounded bg-paper-soft" />
                <div className="mt-3 h-5 w-2/3 rounded bg-paper-soft" />
                <div className="mt-2 h-8 w-full rounded bg-paper" />
              </div>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="hidden h-80 rounded-xl border border-border bg-surface p-6 lg:col-span-7 lg:block"
          />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-xl rounded-xl border border-scam-border bg-scam-bg p-5 text-scam-text"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Gagal memuat riwayat pengecekan</p>
            <p className="mt-1 text-xs">{loadError}</p>
            <button
              type="button"
              onClick={onRetryLoad}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-scam-border bg-surface px-4 text-xs font-semibold text-scam-text hover:bg-scam-bg"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Coba Muat Ulang</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-border bg-surface p-6 text-center sm:p-8">
        <span
          aria-hidden="true"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-paper-soft text-ink-secondary"
        >
          <Clock className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-xl font-bold text-ink">
          Belum ada riwayat pengecekan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Kamu sudah masuk sebagai <span className="font-semibold text-ink">{user.name}</span>. Lakukan analisis lowongan pertama di halaman Cek Loker agar hasilnya otomatis muncul di sini.
        </p>
        <button
          type="button"
          onClick={onGoToCheck}
          className="mt-5 inline-flex min-h-[46px] items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:bg-brand-active"
        >
          Buka Alat Cek Loker
        </button>
      </div>
    );
  }

  const activeItem = history.find((item) => item.id === selectedId) ?? history[0];

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">
            Riwayat Saya
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Daftar hasil pengecekan yang tersimpan di akun kamu. Klik item untuk melihat rincian lengkapnya.
          </p>
        </div>

        {history.length > 1 ? (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-semibold text-scam-text transition-colors hover:bg-scam-bg"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Hapus Semua Riwayat</span>
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
        <div className={`space-y-2.5 lg:col-span-5 ${mobileDetailOpen ? 'hidden lg:block' : 'block'}`}>
          {history.map((item) => {
            const isSelected = activeItem?.id === item.id;
            const badge = getBadgeStyle(item.result.status);
            const StatusIcon = badge.icon;

            return (
              <div
                key={item.id}
                className={`rounded-xl border bg-surface transition-colors ${
                  isSelected ? 'border-brand ring-1 ring-brand' : 'border-border hover:border-border-strong'
                }`}
              >
                <div className="flex items-start justify-between gap-2 p-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setMobileDetailOpen(true);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold ${badge.className}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{item.result.statusLabel}</span>
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-ink-secondary">
                        Skor {item.result.riskScore}/100
                      </span>
                    </div>

                    <h2 className="mt-2 truncate font-display text-base font-bold text-ink">
                      {item.result.companyName}
                    </h2>

                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                      {item.result.snippet}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        {item.result.inputMode === 'image' ? (
                          <ImageUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{item.result.inputMode === 'image' ? 'Poster' : 'Teks'}</span>
                      </span>
                      <span className="tabular-nums">{formatIndonesianDate(item.savedAt)}</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label={`Hapus riwayat ${item.result.companyName}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-scam-bg hover:text-scam-text"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className={`lg:col-span-7 ${mobileDetailOpen ? 'block' : 'hidden lg:block'}`}>
          <button
            type="button"
            onClick={() => setMobileDetailOpen(false)}
            className="mb-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-semibold text-ink hover:bg-paper-soft lg:hidden"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke daftar riwayat</span>
          </button>

          {activeItem ? (
            <ResultPanel
              result={activeItem.result}
              isSavedToHistory={false}
              onReportClick={onReportFromResult}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
