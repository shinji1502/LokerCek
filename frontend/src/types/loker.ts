export type RiskLevel = 'safe' | 'caution' | 'scam';

export type PlatformSource = 'WhatsApp' | 'Telegram' | 'Instagram' | 'X';

export type RedFlagSeverity = 'Tinggi' | 'Sedang' | 'Positif';

export interface RedFlagItem {
  id: string;
  title: string;
  detail: string;
  severity: RedFlagSeverity;
}

export interface AnalyzeInput {
  mode: 'text' | 'image';
  text?: string;
  imageName?: string;
  imageDataUrl?: string;
  imageFile?: File;
}

export interface AnalyzeResult {
  id: string;
  companyName: string;
  riskScore: number;
  status: RiskLevel;
  statusLabel: 'Aman' | 'Perlu Waspada' | 'Indikasi Penipuan';
  sourceNote: string;
  summary: string;
  flags: RedFlagItem[];
  snippet: string;
  inputMode: 'text' | 'image';
  imagePreviewUrl?: string;
  analyzedAt: string;
  googleSearchUrl?: string;
  googleMapsUrl?: string;
  topKeywords?: string[];
  geminiUsed?: boolean;
  extractedText?: string | null;
}

export interface CommunityReport {
  id: string;
  userId?: string | null;
  companyName: string;
  platform: PlatformSource;
  riskScore: number;
  modus: string;
  snippet: string;
  reportedAt: string;
  reporterTag: string;
}

export interface CreateReportInput {
  companyName: string;
  platform: PlatformSource;
  modus: string;
  snippet: string;
}

export interface ScanHistoryItem {
  id: string;
  result: AnalyzeResult;
  savedAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  initials: string;
  avatarUrl?: string;
}

export type MockUser = AuthUser;

export type AppTab = 'check' | 'reports' | 'history';
