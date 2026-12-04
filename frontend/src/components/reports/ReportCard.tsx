import { useState } from 'react';
import { ExternalLink, ShieldAlert, Trash2 } from 'lucide-react';
import type { CommunityReport, PlatformSource } from '../../types/loker';

interface ReportCardProps {
  report: CommunityReport;
  currentUserId?: string | null;
  onDeleteReport?: (reportId: string) => Promise<void>;
}

function getPlatformBadgeClass(platform: PlatformSource): string {
  switch (platform) {
    case 'WhatsApp':
      return 'border-safe-border bg-safe-bg text-safe-text';
    case 'Telegram':
      return 'border-border bg-brand-soft text-brand';
    case 'Instagram':
      return 'border-warn-border bg-warn-bg text-warn-text';
    case 'X':
      return 'border-border-strong/40 bg-paper-soft text-ink';
  }
}

export function ReportCard({ report, currentUserId, onDeleteReport }: ReportCardProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `${report.companyName} penipuan lowongan`
  )}`;

  const canDelete = Boolean(
    currentUserId && report.userId && report.userId === currentUserId && onDeleteReport
  );

  const handleDelete = async () => {
    if (!onDeleteReport || isDeleting) return;
    setIsDeleting(true);
    try {
      await onDeleteReport(report.id);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <article className="flex flex-col justify-between rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getPlatformBadgeClass(
                report.platform
              )}`}
            >
              {report.platform}
            </span>
            <span className="tabular-nums inline-flex items-center gap-1 rounded-md border border-scam-border bg-scam-bg px-2 py-0.5 text-xs font-semibold text-scam-text">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Risiko {report.riskScore}/100</span>
            </span>
          </div>
          <span className="text-xs text-ink-muted">{report.reportedAt}</span>
        </div>

        <h2 className="mt-3 font-display text-base font-bold text-ink sm:text-lg">
          {report.companyName}
        </h2>

        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{report.modus}</p>

        <blockquote className="mt-3 rounded-lg border border-border bg-paper px-3 py-2.5 text-xs leading-relaxed text-ink-secondary">
          &ldquo;{report.snippet}&rdquo;
        </blockquote>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-xs text-ink-muted">{report.reporterTag}</span>
        <div className="flex items-center gap-1">
          {canDelete ? (
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleDelete()}
              aria-label={`Hapus laporan ${report.companyName}`}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-2 text-xs font-semibold text-scam-text transition-colors hover:bg-scam-bg disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isDeleting ? 'Menghapus...' : 'Hapus'}</span>
            </button>
          ) : null}
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft"
          >
            <span>Cek di Google</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}
