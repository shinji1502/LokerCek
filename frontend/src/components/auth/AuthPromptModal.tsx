import { useId } from 'react';
import { AlertCircle, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function AuthPromptModal() {
  const { authPrompt, authError, isAuthLoading, loginWithGoogle, closeAuthPrompt } = useAuth();
  const titleId = useId();

  if (!authPrompt.open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isAuthLoading) {
          closeAuthPrompt();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full rounded-t-xl border border-border bg-surface p-5 shadow-xl sm:max-w-md sm:rounded-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-soft text-brand"
            >
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h2 id={titleId} className="font-display text-lg font-bold text-ink">
              Masuk dulu untuk lanjut
            </h2>
          </div>
          <button
            type="button"
            disabled={isAuthLoading}
            onClick={closeAuthPrompt}
            aria-label="Tutup dialog login"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted hover:bg-paper-soft hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{authPrompt.reason}</p>

        {authError ? (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-scam-border bg-scam-bg px-3 py-2.5 text-xs text-scam-text"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={isAuthLoading}
            onClick={() => void loginWithGoogle()}
            className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:bg-brand-active disabled:opacity-65"
          >
            <span>{isAuthLoading ? 'Memproses login...' : 'Masuk dengan Google'}</span>
          </button>

          <button
            type="button"
            disabled={isAuthLoading}
            onClick={closeAuthPrompt}
            className="min-h-[44px] w-full rounded-lg border border-border-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-paper-soft"
          >
            Nanti saja
          </button>
        </div>
      </div>
    </div>
  );
}
