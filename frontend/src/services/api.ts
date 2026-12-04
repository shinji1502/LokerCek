import type { AnalyzeInput, AnalyzeResult } from '../types/loker';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export async function analyzeLokerViaApi(
  input: AnalyzeInput,
  onStageChange?: (stageIndex: number) => void
): Promise<AnalyzeResult> {
  const formData = new FormData();

  if (input.mode === 'text') {
    const cleaned = (input.text ?? '').trim();
    if (cleaned.length < 20) {
      throw new Error(
        'Teks lowongan terlalu singkat. Tempel minimal 20 karakter info loker agar hasil analisis akurat.'
      );
    }
    formData.append('text', cleaned);
  } else {
    if (!input.imageFile) {
      throw new Error('Pilih atau seret gambar screenshot poster loker terlebih dahulu.');
    }
    formData.append('image', input.imageFile, input.imageName || input.imageFile.name);
  }

  onStageChange?.(0);
  const stageOneTimer = window.setTimeout(() => onStageChange?.(1), 450);
  const stageTwoTimer = window.setTimeout(() => onStageChange?.(2), 1100);

  try {
    const response = await fetch(`${API_BASE_URL}/api/analyze`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      let detail = `Permintaan gagal dengan status ${response.status}.`;
      try {
        const errorBody = (await response.json()) as { detail?: string };
        if (typeof errorBody.detail === 'string' && errorBody.detail.trim()) {
          detail = errorBody.detail;
        }
      } catch {
        // Keep fallback HTTP status message when response body is not JSON
      }
      throw new Error(detail);
    }

    const result = (await response.json()) as AnalyzeResult;
    if (input.mode === 'image' && input.imageDataUrl) {
      return {
        ...result,
        imagePreviewUrl: input.imageDataUrl,
      };
    }
    return result;
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        `Tidak dapat terhubung ke server backend LokerCek (${API_BASE_URL}). Pastikan server FastAPI sudah berjalan lalu coba lagi.`
      );
    }
    throw error;
  } finally {
    window.clearTimeout(stageOneTimer);
    window.clearTimeout(stageTwoTimer);
  }
}
