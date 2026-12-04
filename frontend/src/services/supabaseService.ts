import { formatRelativeIndonesianTime } from '../constants/samples';
import { supabase, supabaseConfigMessage } from '../lib/supabase';
import type {
  AnalyzeResult,
  AuthUser,
  CommunityReport,
  CreateReportInput,
  PlatformSource,
  RedFlagItem,
  RiskLevel,
  ScanHistoryItem,
} from '../types/loker';

interface StoredFlagJson {
  id?: string;
  title?: string;
  detail?: string;
  description?: string;
  severity?: string;
}

interface ScanHistoryRow {
  id: string;
  user_id: string;
  input_snippet: string;
  company_name: string | null;
  risk_score: number;
  status_label: string;
  summary: string | null;
  red_flags: StoredFlagJson[] | null;
  safety_signals: StoredFlagJson[] | null;
  google_search_url: string | null;
  google_maps_url: string | null;
  created_at: string;
}

interface CommunityReportRow {
  id: string;
  user_id: string | null;
  reporter_name: string;
  company_name: string;
  platform_source: string;
  reason: string;
  evidence_snippet: string;
  risk_score: number;
  created_at: string;
}

function ensureSupabase() {
  if (!supabase) {
    throw new Error(
      supabaseConfigMessage ??
        'Supabase belum dikonfigurasi. Lengkapi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di frontend/.env.'
    );
  }
  return supabase;
}

function normalizeStatus(statusLabel: string, riskScore: number): {
  status: RiskLevel;
  label: AnalyzeResult['statusLabel'];
} {
  if (statusLabel === 'Indikasi Penipuan' || riskScore >= 70) {
    return { status: 'scam', label: 'Indikasi Penipuan' };
  }
  if (statusLabel === 'Perlu Waspada' || riskScore >= 40) {
    return { status: 'caution', label: 'Perlu Waspada' };
  }
  return { status: 'safe', label: 'Aman' };
}

function normalizePlatform(value: string): PlatformSource {
  if (value === 'WhatsApp' || value === 'Telegram' || value === 'Instagram' || value === 'X') {
    return value;
  }
  return 'WhatsApp';
}

function mapHistoryRow(row: ScanHistoryRow): ScanHistoryItem {
  const normalized = normalizeStatus(row.status_label, row.risk_score);

  const redFlags: RedFlagItem[] = (row.red_flags ?? []).map((item, idx) => ({
    id: item.id || `rf-${row.id}-${idx}`,
    title: item.title || 'Indikasi mencurigakan',
    detail: item.detail || item.description || '',
    severity: item.severity === 'Tinggi' ? 'Tinggi' : 'Sedang',
  }));

  const safetySignals: RedFlagItem[] = (row.safety_signals ?? []).map((item, idx) => ({
    id: item.id || `safe-${row.id}-${idx}`,
    title: item.title || 'Indikator kewajaran',
    detail: item.detail || item.description || '',
    severity: 'Positif',
  }));

  const isImageSnippet = row.input_snippet.startsWith('[Poster]');
  const cleanSnippet = isImageSnippet
    ? row.input_snippet.replace(/^\[Poster\]\s*/, '')
    : row.input_snippet;

  return {
    id: row.id,
    savedAt: row.created_at,
    result: {
      id: row.id,
      companyName: row.company_name || 'Tidak tercantum',
      riskScore: row.risk_score,
      status: normalized.status,
      statusLabel: normalized.label,
      sourceNote: 'Tersimpan di akun (Naive Bayes + Gemini AI)',
      summary: row.summary || '',
      flags: [...redFlags, ...safetySignals],
      snippet: cleanSnippet,
      inputMode: isImageSnippet ? 'image' : 'text',
      analyzedAt: row.created_at,
      googleSearchUrl: row.google_search_url || undefined,
      googleMapsUrl: row.google_maps_url || undefined,
    },
  };
}

function mapReportRow(row: CommunityReportRow): CommunityReport {
  return {
    id: row.id,
    userId: row.user_id,
    companyName: row.company_name,
    platform: normalizePlatform(row.platform_source),
    riskScore: row.risk_score,
    modus: row.reason,
    snippet: row.evidence_snippet,
    reportedAt: formatRelativeIndonesianTime(row.created_at),
    reporterTag: row.reporter_name,
  };
}

function estimateReportRiskScore(payload: CreateReportInput): number {
  const combined = `${payload.companyName} ${payload.modus} ${payload.snippet}`.toLowerCase();
  let score = 78;
  if (/(transfer|biaya|deposit|reimburse|tiket|travel|seragam|mcu)/.test(combined)) score += 10;
  if (/(ktp|kk|rekening|pin|swafoto|selfie)/.test(combined)) score += 6;
  if (/(gmail|yahoo|wa|whatsapp|telegram)/.test(combined)) score += 4;
  return Math.min(96, score);
}

export async function fetchCommunityReports(): Promise<CommunityReport[]> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from('community_reports')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat laporan komunitas: ${error.message}`);
  }

  return ((data ?? []) as CommunityReportRow[]).map(mapReportRow);
}

export async function submitCommunityReport(
  payload: CreateReportInput,
  user: AuthUser
): Promise<CommunityReport> {
  const client = ensureSupabase();
  const companyName = payload.companyName.trim();
  const modus = payload.modus.trim();
  const snippet = payload.snippet.trim();

  if (!companyName || !modus || !snippet) {
    throw new Error('Lengkapi nama perusahaan, alasan/modus, dan cuplikan teks sebelum mengirim laporan.');
  }

  const trimmedSnippet = snippet.length > 260 ? `${snippet.slice(0, 257)}...` : snippet;

  const { data, error } = await client
    .from('community_reports')
    .insert({
      user_id: user.id,
      reporter_name: user.name,
      company_name: companyName,
      platform_source: payload.platform,
      reason: modus,
      evidence_snippet: trimmedSnippet,
      risk_score: estimateReportRiskScore(payload),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Gagal mengirim laporan ke Supabase: ${error?.message ?? 'Data kosong'}`);
  }

  return mapReportRow(data as CommunityReportRow);
}

export async function deleteCommunityReport(reportId: string, userId: string): Promise<void> {
  const client = ensureSupabase();
  const { error } = await client
    .from('community_reports')
    .delete()
    .eq('id', reportId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Gagal menghapus laporan: ${error.message}`);
  }
}

export async function fetchUserHistory(userId: string): Promise<ScanHistoryItem[]> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from('scan_histories')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    throw new Error(`Gagal memuat riwayat pengecekan: ${error.message}`);
  }

  return ((data ?? []) as ScanHistoryRow[]).map(mapHistoryRow);
}

export async function saveScanHistory(
  userId: string,
  result: AnalyzeResult
): Promise<ScanHistoryItem> {
  const client = ensureSupabase();

  const redFlags = result.flags.filter((flag) => flag.severity !== 'Positif');
  const safetySignals = result.flags.filter((flag) => flag.severity === 'Positif');

  const inputSnippet =
    result.inputMode === 'image' ? `[Poster] ${result.snippet}` : result.snippet;

  const { data, error } = await client
    .from('scan_histories')
    .insert({
      user_id: userId,
      input_snippet: inputSnippet,
      company_name: result.companyName,
      risk_score: result.riskScore,
      status_label: result.statusLabel,
      summary: result.summary,
      red_flags: redFlags,
      safety_signals: safetySignals,
      google_search_url: result.googleSearchUrl ?? null,
      google_maps_url: result.googleMapsUrl ?? null,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Gagal menyimpan riwayat: ${error?.message ?? 'Data kosong'}`);
  }

  return mapHistoryRow(data as ScanHistoryRow);
}

export async function deleteScanHistoryItem(userId: string, itemId: string): Promise<void> {
  const client = ensureSupabase();
  const { error } = await client
    .from('scan_histories')
    .delete()
    .eq('id', itemId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Gagal menghapus riwayat: ${error.message}`);
  }
}

export async function clearUserScanHistory(userId: string): Promise<void> {
  const client = ensureSupabase();
  const { error } = await client
    .from('scan_histories')
    .delete()
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Gagal menghapus semua riwayat: ${error.message}`);
  }
}
