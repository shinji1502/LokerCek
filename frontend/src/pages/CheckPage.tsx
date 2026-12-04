import { useRef, useState } from 'react';
import { InputPanel } from '../components/checker/InputPanel';
import { ResultPanel } from '../components/checker/ResultPanel';
import { analyzeLokerViaApi } from '../services/api';
import type { AnalyzeInput, AnalyzeResult } from '../types/loker';

interface CheckPageProps {
  isLoggedIn: boolean;
  onResultReady: (result: AnalyzeResult) => void;
  onReportFromResult: (result: AnalyzeResult) => void;
}

export function CheckPage({ isLoggedIn, onResultReady, onReportFromResult }: CheckPageProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<AnalyzeResult | null>(null);

  const resultAnchorRef = useRef<HTMLDivElement | null>(null);

  const handleAnalyze = async (input: AnalyzeInput) => {
    setErrorMessage(null);
    setIsAnalyzing(true);
    setLoadingStage(0);

    try {
      const result = await analyzeLokerViaApi(input, (stage) => {
        setLoadingStage(stage);
      });
      setLatestResult(result);
      onResultReady(result);

      if (window.innerWidth < 1024) {
        requestAnimationFrame(() => {
          resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Terjadi kesalahan saat menganalisis lowongan.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="max-w-2xl">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">
          Cek info lowongan kerja dan magang sebelum kirim CV
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
          Tempel teks dari grup WhatsApp, Telegram, Instagram, atau X, atau unggah tangkapan layar poster untuk memeriksa indikasi penipuan.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-6">
          <InputPanel
            isAnalyzing={isAnalyzing}
            loadingStage={loadingStage}
            errorMessage={errorMessage}
            onClearError={() => setErrorMessage(null)}
            onAnalyze={(input) => void handleAnalyze(input)}
          />
        </div>

        <div ref={resultAnchorRef} className="scroll-mt-20 lg:col-span-6">
          <ResultPanel
            result={latestResult}
            isSavedToHistory={Boolean(latestResult && isLoggedIn)}
            onReportClick={onReportFromResult}
          />
        </div>
      </div>
    </div>
  );
}
