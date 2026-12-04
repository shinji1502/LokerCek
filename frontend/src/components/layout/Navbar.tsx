import { useEffect, useRef, useState } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { AppTab } from '../../types/loker';

interface NavbarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  historyCount: number;
}

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'check', label: 'Cek Loker' },
  { id: 'reports', label: 'Laporan Komunitas' },
  { id: 'history', label: 'Riwayat Saya' },
];

function GoogleGlyph() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function Navbar({ activeTab, onSelectTab, historyCount }: NavbarProps) {
  const { user, isAuthLoading, loginWithGoogle, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="safe-top sticky top-0 z-30 border-b border-border bg-paper">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16">
        <button
          type="button"
          onClick={() => onSelectTab('check')}
          className="flex min-h-[44px] items-center gap-2.5 rounded-lg pr-2 text-left transition-colors hover:text-brand"
          aria-label="LokerCek, kembali ke halaman Cek Loker"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white"
          >
            <ShieldCheck className="h-4.5 w-4.5" strokeWidth={2.2} />
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight text-ink">
            LokerCek
          </span>
        </button>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-soft font-semibold text-brand'
                    : 'text-ink-secondary hover:bg-paper-soft hover:text-ink'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'history' && user && historyCount > 0 ? (
                  <span className="tabular-nums rounded-md bg-surface px-1.5 py-0.5 text-xs font-semibold text-brand ring-1 ring-border">
                    {historyCount}
                  </span>
                ) : null}
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-brand"
                  />
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="relative flex items-center" ref={menuRef}>
          {user ? (
            <>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu akun pengguna"
                className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-left transition-colors hover:border-border-strong hover:bg-paper-soft"
              >
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand text-xs font-bold text-white"
                >
                  {user.initials}
                </span>
                <span className="hidden max-w-[140px] truncate text-sm font-medium text-ink sm:block">
                  {user.name}
                </span>
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+8px)] w-64 rounded-xl border border-border bg-surface p-3 shadow-lg"
                >
                  <div className="border-b border-border pb-2.5">
                    <p className="text-sm font-semibold text-ink">{user.name}</p>
                    <p className="truncate text-xs text-ink-muted">{user.email}</p>
                    <p className="mt-1 inline-block rounded bg-paper-soft px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                      Akun Google terhubung
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      void logout();
                    }}
                    className="mt-2 flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-scam-text transition-colors hover:bg-scam-bg"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Keluar dari akun</span>
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              onClick={() => void loginWithGoogle()}
              disabled={isAuthLoading}
              className="flex min-h-[44px] items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-paper-soft active:bg-border disabled:opacity-60"
            >
              <GoogleGlyph />
              <span className="hidden sm:inline">
                {isAuthLoading ? 'Memproses...' : 'Masuk dengan Google'}
              </span>
              <span className="sm:hidden">{isAuthLoading ? '...' : 'Masuk'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
