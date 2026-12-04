import { useId, useMemo, useState } from 'react';
import { AlertCircle, Plus, RotateCcw, Search, X } from 'lucide-react';
import { ReportCard } from '../components/reports/ReportCard';
import type { CommunityReport, PlatformSource } from '../types/loker';

interface ReportsPageProps {
  reports: CommunityReport[];
  isLoading: boolean;
  loadError: string | null;
  currentUserId?: string | null;
  onRetryLoad: () => void;
  onOpenReportModal: () => void;
  onDeleteReport?: (reportId: string) => Promise<void>;
}

const FILTER_OPTIONS: ('Semua' | PlatformSource)[] = [
  'Semua',
  'WhatsApp',
  'Telegram',
  'Instagram',
  'X',
];

export function ReportsPage({
  reports,
  isLoading,
  loadError,
  currentUserId,
  onRetryLoad,
  onOpenReportModal,
  onDeleteReport,
}: ReportsPageProps) {
  const [query, setQuery] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<'Semua' | PlatformSource>('Semua');
  const searchInputId = useId();

  const filteredReports = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return reports.filter((item) => {
      const matchesPlatform =
        selectedPlatform === 'Semua' || item.platform === selectedPlatform;
      if (!matchesPlatform) return false;
      if (!normalizedQuery) return true;
      return (
        item.companyName.toLowerCase().includes(normalizedQuery) ||
        item.modus.toLowerCase().includes(normalizedQuery) ||
        item.snippet.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [reports, query, selectedPlatform]);

  const hasActiveFilter = query.trim().length > 0 || selectedPlatform !== 'Semua';

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">
            Laporan Komunitas
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
            Daftar modus lowongan palsu yang dilaporkan pelamar. Cari nama perusahaan atau pola modus sebelum melamar.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenReportModal}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:bg-brand-active"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Lapor Loker Palsu</span>
        </button>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <label htmlFor={searchInputId} className="sr-only">
              Cari nama perusahaan atau modus penipuan
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id={searchInputId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama perusahaan, modus, atau kata kunci..."
              className="min-h-[44px] w-full rounded-lg border border-border-strong bg-surface pl-10 pr-10 text-sm text-ink placeholder:text-ink-muted focus:border-brand"
            />
            {query.length > 0 ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-paper-soft hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Filter sumber platform"
            className="flex flex-wrap gap-1.5"
          >
            {FILTER_OPTIONS.map((platform) => {
              const active = selectedPlatform === platform;
              return (
                <button
                  key={platform}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedPlatform(platform)}
                  className={`min-h-[44px] rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-brand bg-brand text-white'
                      : 'border-border bg-paper text-ink-secondary hover:border-border-strong hover:text-ink'
                  }`}
                >
                  {platform}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div role="status" aria-live="polite" className="space-y-3">
          <p className="text-sm text-ink-secondary">Memuat daftar laporan komunitas...</p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                aria-hidden="true"
                className="h-48 rounded-xl border border-border bg-surface p-5"
              >
                <div className="h-4 w-28 rounded bg-paper-soft" />
                <div className="mt-4 h-5 w-3/4 rounded bg-paper-soft" />
                <div className="mt-3 h-12 w-full rounded bg-paper" />
              </div>
            ))}
          </div>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-scam-border bg-scam-bg p-5 text-scam-text"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Gagal memuat laporan komunitas</p>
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
      ) : filteredReports.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <h2 className="font-display text-base font-bold text-ink">
            Tidak ada laporan yang cocok
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Coba ubah kata kunci pencarian atau pilih filter platform lain.
          </p>
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedPlatform('Semua');
              }}
              className="mt-4 min-h-[44px] rounded-lg border border-border-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-paper-soft"
            >
              Reset Filter
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="tabular-nums text-xs font-medium text-ink-muted">
            Menampilkan {filteredReports.length} dari {reports.length} laporan
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredReports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                currentUserId={currentUserId}
                onDeleteReport={onDeleteReport}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
