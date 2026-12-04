import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type { CreateReportInput, PlatformSource } from '../../types/loker';

export interface ReportDraft {
  companyName: string;
  snippet: string;
}

interface ReportModalProps {
  open: boolean;
  initialDraft?: ReportDraft | null;
  onClose: () => void;
  onSubmit: (payload: CreateReportInput) => Promise<void>;
}

const PLATFORMS: PlatformSource[] = ['WhatsApp', 'Telegram', 'Instagram', 'X'];

export function ReportModal({ open, initialDraft, onClose, onSubmit }: ReportModalProps) {
  const [companyName, setCompanyName] = useState('');
  const [platform, setPlatform] = useState<PlatformSource>('WhatsApp');
  const [modus, setModus] = useState('');
  const [snippet, setSnippet] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const companyInputRef = useRef<HTMLInputElement | null>(null);
  const titleId = useId();
  const companyId = useId();
  const platformId = useId();
  const modusId = useId();
  const snippetId = useId();

  useEffect(() => {
    if (!open) return;
    setCompanyName(initialDraft?.companyName ?? '');
    setSnippet(initialDraft?.snippet ?? '');
    setModus('');
    setPlatform('WhatsApp');
    setError(null);

    const frame = requestAnimationFrame(() => {
      companyInputRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, initialDraft, isSubmitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (companyName.trim().length < 3) {
      setError('Tuliskan nama perusahaan atau pengirim lowongan minimal 3 karakter.');
      return;
    }
    if (modus.trim().length < 10) {
      setError('Jelaskan alasan atau modus penipuan secara singkat agar membantu pelamar lain.');
      return;
    }
    if (snippet.trim().length < 10) {
      setError('Sertakan cuplikan teks lowongan minimal 10 karakter.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        companyName: companyName.trim(),
        platform,
        modus: modus.trim(),
        snippet: snippet.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan. Coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-xl border border-border bg-surface p-5 shadow-xl sm:max-w-lg sm:rounded-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
          <div>
            <h2 id={titleId} className="font-display text-lg font-bold text-ink">
              Laporkan Loker Palsu
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Laporan kamu membantu mahasiswa dan fresh graduate lain menghindari modus serupa.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup form laporan"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-paper-soft hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label htmlFor={companyId} className="block text-sm font-semibold text-ink">
              Nama Perusahaan / Pengirim
            </label>
            <input
              ref={companyInputRef}
              id={companyId}
              type="text"
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              disabled={isSubmitting}
              placeholder="Contoh: PT Pertamina Patra Niaga (Rekrutmen Palsu)"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand"
            />
          </div>

          <div>
            <label htmlFor={platformId} className="block text-sm font-semibold text-ink">
              Sumber Platform
            </label>
            <select
              id={platformId}
              value={platform}
              onChange={(event) => setPlatform(event.target.value as PlatformSource)}
              disabled={isSubmitting}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-strong bg-surface px-3.5 text-sm text-ink focus:border-brand"
            >
              {PLATFORMS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={modusId} className="block text-sm font-semibold text-ink">
              Alasan / Modus Penipuan
            </label>
            <input
              id={modusId}
              type="text"
              value={modus}
              onChange={(event) => setModus(event.target.value)}
              disabled={isSubmitting}
              placeholder="Contoh: Minta transfer biaya travel dengan janji reimburse"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand"
            />
          </div>

          <div>
            <label htmlFor={snippetId} className="block text-sm font-semibold text-ink">
              Cuplikan Teks Lowongan
            </label>
            <textarea
              id={snippetId}
              rows={4}
              value={snippet}
              onChange={(event) => setSnippet(event.target.value)}
              disabled={isSubmitting}
              placeholder="Tempel bagian pesan yang mencurigakan (hapus data pribadimu jika ada)..."
              className="mt-1.5 w-full resize-y rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-brand"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-scam-border bg-scam-bg px-3 py-2.5 text-xs text-scam-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-border-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-paper-soft"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:bg-brand-active disabled:opacity-65"
            >
              {isSubmitting ? 'Mengirim Laporan...' : 'Kirim Laporan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
