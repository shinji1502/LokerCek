import { useId, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent, KeyboardEvent } from 'react';
import { AlertCircle, Check, FileText, ImageUp, Trash2, Upload } from 'lucide-react';
import { SAMPLE_SAFE_JOB, SAMPLE_SCAM_JOB } from '../../constants/samples';
import type { AnalyzeInput } from '../../types/loker';

interface InputPanelProps {
  isAnalyzing: boolean;
  loadingStage: number;
  errorMessage: string | null;
  onClearError: () => void;
  onAnalyze: (input: AnalyzeInput) => void;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function InputPanel({
  isAnalyzing,
  loadingStage,
  errorMessage,
  onClearError,
  onAnalyze,
}: InputPanelProps) {
  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [textValue, setTextValue] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [imageSizeLabel, setImageSizeLabel] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textTabRef = useRef<HTMLButtonElement | null>(null);
  const imageTabRef = useRef<HTMLButtonElement | null>(null);

  const textareaId = useId();
  const fileInputId = useId();

  const stages = [
    mode === 'image' ? 'Membaca teks dari poster' : 'Membaca teks',
    'Menilai pola ML',
    'Menganalisis red flag',
  ];

  const activeError = localError ?? errorMessage;

  const resetErrors = () => {
    setLocalError(null);
    onClearError();
  };

  const handleModeSwitch = (nextMode: 'text' | 'image') => {
    setMode(nextMode);
    resetErrors();
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const nextMode = mode === 'text' ? 'image' : 'text';
      handleModeSwitch(nextMode);
      if (nextMode === 'text') {
        textTabRef.current?.focus();
      } else {
        imageTabRef.current?.focus();
      }
    }
  };

  const processSelectedFile = (file: File | undefined) => {
    resetErrors();
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLocalError('Format file belum didukung. Unggah gambar PNG, JPG, atau WebP.');
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setLocalError('Ukuran gambar terlalu besar. Gunakan file di bawah 5 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
        setImageFile(file);
        setImageName(file.name);
        const kb = Math.max(1, Math.round(file.size / 1024));
        setImageSizeLabel(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
      }
    };
    reader.onerror = () => {
      setLocalError('Gagal membaca file gambar. Coba pilih file lain.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    processSelectedFile(event.target.files?.[0]);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    processSelectedFile(event.dataTransfer.files?.[0]);
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    setImageFile(null);
    setImageName('');
    setImageSizeLabel('');
    resetErrors();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleApplySample = (sampleText: string) => {
    setMode('text');
    setTextValue(sampleText);
    resetErrors();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    resetErrors();

    if (mode === 'text') {
      const trimmed = textValue.trim();
      if (trimmed.length < 20) {
        setLocalError(
          'Teks lowongan masih terlalu pendek. Tempel pesan loker yang lengkap atau pakai salah satu tombol contoh di atas.'
        );
        return;
      }
      onAnalyze({ mode: 'text', text: trimmed });
      return;
    }

    if (!imagePreview || !imageFile) {
      setLocalError('Belum ada gambar poster yang dipilih. Unggah screenshot poster loker terlebih dahulu.');
      return;
    }

    onAnalyze({
      mode: 'image',
      imageFile,
      imageDataUrl: imagePreview,
      imageName,
    });
  };

  return (
    <section
      aria-label="Form pemeriksaan lowongan kerja"
      className="rounded-xl border border-border bg-surface p-4 sm:p-6"
    >
      <div
        role="tablist"
        aria-label="Pilih metode input lowongan"
        className="grid grid-cols-2 gap-1.5 rounded-lg bg-paper-soft p-1"
      >
        <button
          ref={textTabRef}
          type="button"
          role="tab"
          id="tab-input-text"
          aria-selected={mode === 'text'}
          aria-controls="panel-input-text"
          tabIndex={mode === 'text' ? 0 : -1}
          onClick={() => handleModeSwitch('text')}
          onKeyDown={handleTabKeyDown}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3 text-sm transition-colors ${
            mode === 'text'
              ? 'bg-surface font-semibold text-ink ring-1 ring-border'
              : 'font-medium text-ink-secondary hover:text-ink'
          }`}
        >
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Tempel Teks Loker</span>
        </button>

        <button
          ref={imageTabRef}
          type="button"
          role="tab"
          id="tab-input-image"
          aria-selected={mode === 'image'}
          aria-controls="panel-input-image"
          tabIndex={mode === 'image' ? 0 : -1}
          onClick={() => handleModeSwitch('image')}
          onKeyDown={handleTabKeyDown}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3 text-sm transition-colors ${
            mode === 'image'
              ? 'bg-surface font-semibold text-ink ring-1 ring-border'
              : 'font-medium text-ink-secondary hover:text-ink'
          }`}
        >
          <ImageUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Upload Screenshot Poster</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        {mode === 'text' ? (
          <div id="panel-input-text" role="tabpanel" aria-labelledby="tab-input-text" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={textareaId} className="text-sm font-semibold text-ink">
                Teks info lowongan atau pesan undangan interview
              </label>
              {textValue.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setTextValue('');
                    resetErrors();
                  }}
                  className="min-h-[36px] rounded-md px-2 text-xs font-medium text-ink-muted underline underline-offset-2 hover:text-ink"
                >
                  Hapus teks
                </button>
              ) : null}
            </div>

            <textarea
              id={textareaId}
              rows={8}
              value={textValue}
              onChange={(event) => {
                setTextValue(event.target.value);
                if (activeError) resetErrors();
              }}
              disabled={isAnalyzing}
              placeholder="Tempel teks broadcast WhatsApp, Telegram, caption Instagram, atau email panggilan interview di sini..."
              aria-invalid={activeError ? 'true' : 'false'}
              aria-describedby={activeError ? 'checker-input-error' : 'checker-input-hint'}
              className="w-full resize-y rounded-lg border border-border-strong bg-surface px-3.5 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-muted focus:border-brand disabled:bg-paper-soft disabled:opacity-70"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p id="checker-input-hint" className="text-xs text-ink-muted">
                Coba cepat dengan contoh teks:
              </p>
              <span className="tabular-nums text-xs text-ink-muted">
                {textValue.trim().length} karakter
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleApplySample(SAMPLE_SCAM_JOB)}
                className="min-h-[44px] rounded-lg border border-border bg-paper px-3.5 py-2 text-xs font-semibold text-scam-text transition-colors hover:border-scam-border hover:bg-scam-bg active:bg-scam-border/40 disabled:opacity-50"
              >
                Coba Contoh Loker Palsu
              </button>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleApplySample(SAMPLE_SAFE_JOB)}
                className="min-h-[44px] rounded-lg border border-border bg-paper px-3.5 py-2 text-xs font-semibold text-safe-text transition-colors hover:border-safe-border hover:bg-safe-bg active:bg-safe-border/40 disabled:opacity-50"
              >
                Coba Contoh Loker Asli
              </button>
            </div>
          </div>
        ) : (
          <div id="panel-input-image" role="tabpanel" aria-labelledby="tab-input-image" className="space-y-3">
            <label htmlFor={fileInputId} className="block text-sm font-semibold text-ink">
              Unggah tangkapan layar poster atau chat lowongan
            </label>

            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />

            {!imagePreview ? (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors ${
                  isDragging
                    ? 'border-brand bg-brand-soft'
                    : 'border-border-strong bg-paper hover:bg-paper-soft'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-brand"
                >
                  <Upload className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold text-ink">
                  Seret gambar ke sini atau pilih dari perangkat
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Format PNG, JPG, atau WebP, ukuran maksimal 5 MB.
                </p>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 min-h-[44px] rounded-lg border border-border-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-paper-soft active:bg-border disabled:opacity-50"
                >
                  Pilih Gambar Poster
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-border bg-paper">
                <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{imageName}</p>
                    <p className="tabular-nums text-xs text-ink-muted">{imageSizeLabel}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={handleRemoveImage}
                    className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-scam-text transition-colors hover:bg-scam-bg disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Hapus Gambar</span>
                  </button>
                </div>
                <div className="flex aspect-[16/10] w-full items-center justify-center bg-paper-soft p-3">
                  <img
                    src={imagePreview}
                    alt={`Pratinjau poster lowongan ${imageName}`}
                    width={640}
                    height={400}
                    className="max-h-full max-w-full rounded object-contain"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {activeError ? (
          <div
            id="checker-input-error"
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-scam-border bg-scam-bg px-3.5 py-3 text-sm text-scam-text"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{activeError}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isAnalyzing}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:bg-brand-active disabled:opacity-70"
        >
          {isAnalyzing ? 'Sedang Menganalisis...' : 'Analisis Sekarang'}
        </button>

        {isAnalyzing ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg border border-border bg-paper p-3.5"
          >
            <p className="text-xs font-semibold text-ink">Tahap pemeriksaan berjalan:</p>
            <ol className="mt-2.5 space-y-2">
              {stages.map((label, index) => {
                const isDone = loadingStage > index;
                const isCurrent = loadingStage === index;
                return (
                  <li key={label} className="flex items-center gap-2.5 text-sm">
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isDone
                          ? 'bg-safe-accent text-white'
                          : isCurrent
                            ? 'bg-brand text-white'
                            : 'border border-border-strong bg-surface text-ink-muted'
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    <span
                      className={
                        isCurrent
                          ? 'font-semibold text-brand'
                          : isDone
                            ? 'font-medium text-safe-text'
                            : 'text-ink-muted'
                      }
                    >
                      {label}
                      {isCurrent ? '...' : ''}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : null}
      </form>
    </section>
  );
}
