import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { AuthPromptModal } from './components/auth/AuthPromptModal';
import { BottomNav } from './components/layout/BottomNav';
import { Navbar } from './components/layout/Navbar';
import { ReportModal } from './components/reports/ReportModal';
import type { ReportDraft } from './components/reports/ReportModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CheckPage } from './pages/CheckPage';
import { HistoryPage } from './pages/HistoryPage';
import { ReportsPage } from './pages/ReportsPage';
import {
  clearUserHistory,
  deleteUserHistoryItem,
  fetchCommunityReports,
  loadUserHistory,
  saveUserHistoryItem,
  submitCommunityReport,
} from './services/mockApi';
import type {
  AnalyzeResult,
  AppTab,
  CommunityReport,
  CreateReportInput,
  ScanHistoryItem,
} from './types/loker';

function LokerCekShell() {
  const { user, requestAuth } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('check');

  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);

  const [history, setHistory] = useState<ScanHistoryItem[]>([]);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportDraft, setReportDraft] = useState<ReportDraft | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    setReportsError(null);
    try {
      const data = await fetchCommunityReports();
      setReports(data);
    } catch {
      setReportsError('Tidak dapat mengambil data laporan saat ini.');
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    setHistory(loadUserHistory(user.id));
  }, [user]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleResultReady = (result: AnalyzeResult) => {
    if (!user) return;
    const updated = saveUserHistoryItem(user.id, result);
    setHistory(updated);
  };

  const openReportFlow = (draft: ReportDraft | null) => {
    if (!user) {
      requestAuth(
        'Untuk mengirim laporan ke komunitas LokerCek, masuk terlebih dahulu dengan akun Google agar data laporan terverifikasi.',
        () => {
          setReportDraft(draft);
          setReportModalOpen(true);
        }
      );
      return;
    }
    setReportDraft(draft);
    setReportModalOpen(true);
  };

  const handleSubmitReport = async (payload: CreateReportInput) => {
    const created = await submitCommunityReport(payload);
    setReports((prev) => [created, ...prev]);
    setToastMessage(`Laporan untuk ${created.companyName} berhasil ditambahkan ke komunitas.`);
    setActiveTab('reports');
  };

  const handleDeleteHistoryItem = (itemId: string) => {
    if (!user) return;
    setHistory(deleteUserHistoryItem(user.id, itemId));
  };

  const handleClearHistory = () => {
    if (!user) return;
    setHistory(clearUserHistory(user.id));
    setToastMessage('Seluruh riwayat pengecekan berhasil dihapus.');
  };

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <a href="#main-content" className="skip-link">
        Loncat ke konten utama
      </a>

      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        historyCount={user ? history.length : 0}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-12"
      >
        {activeTab === 'check' ? (
          <CheckPage
            isLoggedIn={Boolean(user)}
            onResultReady={handleResultReady}
            onReportFromResult={(result) =>
              openReportFlow({
                companyName: result.companyName,
                snippet: result.snippet,
              })
            }
          />
        ) : activeTab === 'reports' ? (
          <ReportsPage
            reports={reports}
            isLoading={reportsLoading}
            loadError={reportsError}
            onRetryLoad={() => void loadReports()}
            onOpenReportModal={() => openReportFlow(null)}
          />
        ) : (
          <HistoryPage
            history={history}
            onDeleteItem={handleDeleteHistoryItem}
            onClearAll={handleClearHistory}
            onGoToCheck={() => setActiveTab('check')}
            onReportFromResult={(result) =>
              openReportFlow({
                companyName: result.companyName,
                snippet: result.snippet,
              })
            }
          />
        )}
      </main>

      <footer className="hidden border-t border-border bg-paper py-5 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 text-xs text-ink-muted">
          <p>LokerCek: alat verifikasi awal lowongan kerja dan magang untuk mahasiswa &amp; fresh graduate.</p>
          <p>Tahap 1 UI Web (Simulasi Lokal)</p>
        </div>
      </footer>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        historyCount={user ? history.length : 0}
      />

      <ReportModal
        open={reportModalOpen}
        initialDraft={reportDraft}
        onClose={() => setReportModalOpen(false)}
        onSubmit={handleSubmitReport}
      />

      <AuthPromptModal />

      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg border border-safe-border bg-safe-bg px-4 py-3 text-sm font-medium text-safe-text shadow-lg md:bottom-6 md:left-auto md:right-6"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Tutup notifikasi"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-safe-border/40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LokerCekShell />
    </AuthProvider>
  );
}
