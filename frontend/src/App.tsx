import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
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
  clearUserScanHistory,
  deleteCommunityReport,
  deleteScanHistoryItem,
  fetchCommunityReports,
  fetchUserHistory,
  saveScanHistory,
  submitCommunityReport,
} from './services/supabaseService';
import type {
  AnalyzeResult,
  AppTab,
  CommunityReport,
  CreateReportInput,
  ScanHistoryItem,
} from './types/loker';

function LokerCekShell() {
  const { user, authError, clearAuthError, requestAuth } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('check');

  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);

  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportDraft, setReportDraft] = useState<ReportDraft | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    setReportsError(null);
    try {
      const data = await fetchCommunityReports();
      setReports(data);
    } catch (error) {
      setReportsError(
        error instanceof Error ? error.message : 'Tidak dapat mengambil data laporan saat ini.'
      );
    } finally {
      setReportsLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      setHistoryError(null);
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const items = await fetchUserHistory(user.id);
      setHistory(items);
    } catch (error) {
      setHistoryError(
        error instanceof Error ? error.message : 'Gagal memuat riwayat pengecekan dari Supabase.'
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleResultReady = async (result: AnalyzeResult) => {
    if (!user) return;
    try {
      const saved = await saveScanHistory(user.id, result);
      setHistory((prev) => [saved, ...prev.filter((item) => item.id !== saved.id)]);
    } catch (error) {
      setToast({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Hasil analisis berhasil dibuat, tetapi gagal disimpan ke riwayat.',
      });
    }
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
    if (!user) {
      throw new Error('Sesi login tidak ditemukan. Silakan masuk dengan Google terlebih dahulu.');
    }
    const created = await submitCommunityReport(payload, user);
    setReports((prev) => [created, ...prev]);
    setToast({
      kind: 'success',
      message: `Laporan untuk ${created.companyName} berhasil ditambahkan ke komunitas.`,
    });
    setActiveTab('reports');
  };

  const handleDeleteReport = async (reportId: string) => {
    if (!user) return;
    try {
      await deleteCommunityReport(reportId, user.id);
      setReports((prev) => prev.filter((item) => item.id !== reportId));
      setToast({
        kind: 'success',
        message: 'Laporan berhasil dihapus.',
      });
    } catch (error) {
      setToast({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Gagal menghapus laporan.',
      });
    }
  };

  const handleDeleteHistoryItem = async (itemId: string) => {
    if (!user) return;
    try {
      await deleteScanHistoryItem(user.id, itemId);
      setHistory((prev) => prev.filter((item) => item.id !== itemId));
    } catch (error) {
      setToast({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Gagal menghapus item riwayat.',
      });
    }
  };

  const handleClearHistory = async () => {
    if (!user) return;
    try {
      await clearUserScanHistory(user.id);
      setHistory([]);
      setToast({
        kind: 'success',
        message: 'Seluruh riwayat pengecekan berhasil dihapus.',
      });
    } catch (error) {
      setToast({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Gagal menghapus semua riwayat.',
      });
    }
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

      {authError ? (
        <div className="mx-auto mt-3 w-full max-w-6xl px-4 sm:px-6">
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-scam-border bg-scam-bg px-4 py-3 text-xs text-scam-text sm:text-sm"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{authError}</span>
            </div>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Tutup pesan error login"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded hover:bg-scam-border/40"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-12"
      >
        {activeTab === 'check' ? (
          <CheckPage
            isLoggedIn={Boolean(user)}
            onResultReady={(result) => void handleResultReady(result)}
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
            currentUserId={user?.id ?? null}
            onRetryLoad={() => void loadReports()}
            onOpenReportModal={() => openReportFlow(null)}
            onDeleteReport={handleDeleteReport}
          />
        ) : (
          <HistoryPage
            history={history}
            isLoading={historyLoading}
            loadError={historyError}
            onRetryLoad={() => void loadHistory()}
            onDeleteItem={(itemId) => void handleDeleteHistoryItem(itemId)}
            onClearAll={() => void handleClearHistory()}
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
          <p>Web &amp; Android (ML + Gemini AI)</p>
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

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg md:bottom-6 md:left-auto md:right-6 ${
            toast.kind === 'error'
              ? 'border-scam-border bg-scam-bg text-scam-text'
              : 'border-safe-border bg-safe-bg text-safe-text'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.kind === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-black/5"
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
