import { Clock, FileSearch, Flag } from 'lucide-react';
import type { AppTab } from '../../types/loker';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  historyCount: number;
}

const MOBILE_TABS: { id: AppTab; label: string; icon: typeof FileSearch }[] = [
  { id: 'check', label: 'Cek', icon: FileSearch },
  { id: 'reports', label: 'Laporan', icon: Flag },
  { id: 'history', label: 'Riwayat', icon: Clock },
];

export function BottomNav({ activeTab, onSelectTab, historyCount }: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface shadow-[0_-2px_10px_rgba(24,26,24,0.06)] md:hidden"
    >
      <div className="grid grid-cols-3">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-2 py-2 text-xs transition-colors active:bg-paper-soft ${
                isActive ? 'font-semibold text-brand' : 'font-medium text-ink-muted'
              }`}
            >
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-10 rounded-b-full bg-brand"
                />
              ) : null}
              <span className="relative flex items-center justify-center">
                <Icon className="h-5 w-5" aria-hidden="true" strokeWidth={isActive ? 2.2 : 1.8} />
                {tab.id === 'history' && historyCount > 0 ? (
                  <span className="tabular-nums absolute -right-3 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                    {historyCount}
                  </span>
                ) : null}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
