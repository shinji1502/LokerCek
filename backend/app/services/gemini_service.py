from __future__ import annotations

import json
import logging
import os
import re
from typing import Any, Literal

from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

FALLBACK_GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.8-flash",
]

SUPPORTED_GEMINI_IMAGE_MIMES = {
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/heic",
    "image/heif",
}

MIME_ALIASES = {
    "image/jpg": "image/jpeg",
    "image/pjpeg": "image/jpeg",
    "image/x-png": "image/png",
}


class GeminiRedFlag(BaseModel):
    title: str
    description: str
    severity: Literal["high", "medium", "low"]


class GeminiSafetySignal(BaseModel):
    title: str
    description: str


class GeminiAnalysisOutput(BaseModel):
    summary: str
    company_name: str
    red_flags: list[GeminiRedFlag] = Field(default_factory=list)
    safety_signals: list[GeminiSafetySignal] = Field(default_factory=list)


def get_gemini_api_key() -> str | None:
    raw = os.getenv("GEMINI_API_KEY", "").strip()
    if not raw or raw == "your_gemini_api_key_here":
        return None
    return raw


def is_gemini_configured() -> bool:
    return get_gemini_api_key() is not None


def _build_client():
    api_key = get_gemini_api_key()
    if not api_key:
        return None
    from google import genai

    return genai.Client(api_key=api_key)


def _candidate_models() -> list[str]:
    ordered = [GEMINI_MODEL, *FALLBACK_GEMINI_MODELS]
    return list(dict.fromkeys(m.strip() for m in ordered if m and m.strip()))


def detect_and_normalize_image_mime(image_bytes: bytes, content_type: str | None) -> str | None:
    """Detect real image MIME type from magic bytes, falling back to normalized header."""
    if len(image_bytes) >= 8 and image_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(image_bytes) >= 3 and image_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if len(image_bytes) >= 12 and image_bytes[:4] == b"RIFF" and image_bytes[8:12] == b"WEBP":
        return "image/webp"
    if len(image_bytes) >= 6 and image_bytes[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if len(image_bytes) >= 12 and image_bytes[4:8] == b"ftyp":
        brand = image_bytes[8:12].lower()
        if brand in (b"heic", b"heix", b"hevc", b"hevx", b"mif1", b"msf1"):
            return "image/heic"

    cleaned = (content_type or "").split(";")[0].strip().lower()
    normalized = MIME_ALIASES.get(cleaned, cleaned)
    if normalized in SUPPORTED_GEMINI_IMAGE_MIMES:
        return normalized
    return None


def extract_company_name_local(raw_text: str) -> str:
    pt_match = re.search(r"\b(PT\.?\s+[A-Z][A-Za-z0-9&.\s]{2,42}?)(?=\s*\(|\s*[-,:]|\n|$)", raw_text)
    if pt_match:
        return pt_match.group(1).strip().rstrip(".,")

    cv_match = re.search(r"\b(CV\.?\s+[A-Z][A-Za-z0-9&.\s]{2,36}?)(?=\s*\(|\s*[-,:]|\n|$)", raw_text)
    if cv_match:
        return cv_match.group(1).strip().rstrip(".,")

    return "Tidak tercantum"


def calibrate_risk_score(ml_probability: int, red_flags: list[dict[str, Any]]) -> int:
    """Combine Naive Bayes score with detected red flags so high-risk scams are never scored safe."""
    high_count = sum(1 for item in red_flags if str(item.get("severity", "")).lower() == "high")
    medium_count = sum(1 for item in red_flags if str(item.get("severity", "")).lower() in {"medium", "low"})

    score = max(0, min(100, int(ml_probability)))
    if high_count >= 1:
        floor_score = min(96, 75 + (high_count - 1) * 7 + medium_count * 4)
        score = max(score, floor_score)
    elif medium_count >= 1:
        floor_score = min(68, 45 + (medium_count - 1) * 6)
        score = max(score, floor_score)
    return score


def detect_local_red_flags(text: str) -> list[dict[str, str]]:
    lower = text.lower()
    red_flags: list[dict[str, str]] = []

    has_fee_trap = bool(
        re.search(
            r"(biaya|transfer|deposit|reimburse|tiket|travel|akomodasi|seragam|materai|uang jaminan|kartu anggota|mcu|medical check|bayar|pelunasan|registrasi|administrasi\s+rp|rp\.?\s*\d[\d.,]*\s*(rb|ribu)?.*(seragam|admin|daftar|tiket|jaminan))",
            lower,
        )
    ) and not bool(
        re.search(
            r"(tidak dipungut biaya|tanpa biaya apa pun|gratis tanpa pungutan|tidak memungut biaya|bebas biaya)",
            lower,
        )
    )

    if has_fee_trap:
        red_flags.append(
            {
                "title": "Meminta biaya atau transfer di awal",
                "description": "Teks menyebut pungutan biaya administrasi, seragam, deposit, tes kesehatan, atau tiket travel. Perusahaan resmi tidak membebankan biaya kepada pelamar.",
                "severity": "high",
            }
        )

    has_free_email = bool(re.search(r"@(gmail|yahoo|ymail|hotmail|outlook)\.com", lower))
    claims_big_corp = bool(
        re.search(r"(pt\.?\s|bumn|pertamina|freeport|bank|mandiri|bri|bca|telkom|pln|angkasa pura|kai)", lower)
    )

    if has_free_email and claims_big_corp:
        red_flags.append(
            {
                "title": "Domain email gratisan mengatasnamakan perusahaan besar",
                "description": "Kontak lamaran memakai Gmail atau Yahoo meski membawa nama instansi besar atau BUMN.",
                "severity": "high",
            }
        )
    elif has_free_email:
        red_flags.append(
            {
                "title": "Menggunakan email pribadi tanpa domain perusahaan",
                "description": "Periksa situs resmi perusahaan terlebih dahulu sebelum mengirim CV ke alamat email pribadi.",
                "severity": "medium",
            }
        )

    if re.search(r"(foto ktp|kartu keluarga|\bkk\b|swafoto|selfie ktp|pin|rekening aktif|otp)", lower):
        red_flags.append(
            {
                "title": "Meminta data identitas sensitif di tahap awal",
                "description": "Permintaan foto KTP, KK, swafoto KTP, atau data rekening saat melamar berisiko disalahgunakan.",
                "severity": "high",
            }
        )

    if re.search(r"(tanpa pengalaman|langsung kerja|tanpa tes|15 menit|komisi harian|langsung cair)", lower):
        red_flags.append(
            {
                "title": "Janji kerja instan atau komisi tinggi tanpa seleksi wajar",
                "description": "Tawaran tidak mencantumkan tahapan seleksi yang proporsional dengan posisi dan gaji yang dijanjikan.",
                "severity": "medium",
            }
        )

    if re.search(r"(hari ini pukul|kuota terbatas|segera konfirmasi|batas waktu hari ini|wajib hari ini)", lower):
        red_flags.append(
            {
                "title": "Tekanan waktu singkat agar pelamar terburu-buru",
                "description": "Tenggat konfirmasi mendadak sering digunakan agar pelamar tidak sempat memverifikasi lowongan.",
                "severity": "medium",
            }
        )

    has_wa_only = bool(re.search(r"(whatsapp|\bwa\b|wa\.me|\b08\d{2})", lower)) and not bool(
        re.search(r"(https?://|karir\.|careers\.|linkedin\.com)", lower)
    )
    if has_wa_only:
        red_flags.append(
            {
                "title": "Kontak pendaftaran hanya nomor WhatsApp pribadi",
                "description": "Tidak tersedia tautan portal karir resmi atau domain perusahaan yang bisa dicek langsung.",
                "severity": "medium",
            }
        )

    return red_flags


def build_local_fallback_analysis(text: str, ml_result: dict[str, Any], reason: str) -> dict[str, Any]:
    lower = text.lower()
    company_name = extract_company_name_local(text)
    ml_prob = int(ml_result.get("ml_probability", 0))
    red_flags = detect_local_red_flags(text)
    safety_signals: list[dict[str, str]] = []
    has_free_email = bool(re.search(r"@(gmail|yahoo|ymail|hotmail|outlook)\.com", lower))

    calibrated_score = calibrate_risk_score(ml_prob, red_flags)

    if calibrated_score >= 70:
        summary = (
            f"Sistem mendeteksi risiko tinggi ({calibrated_score}/100) karena ditemukan red flag serius yang mengarah pada penipuan lowongan kerja. "
            "Jangan mentransfer uang atau mengirim dokumen identitas sensitif sebelum memverifikasi langsung melalui kanal resmi perusahaan."
        )
    elif calibrated_score >= 40:
        summary = (
            f"Lowongan ini memiliki tingkat risiko sedang ({calibrated_score}/100) dengan beberapa detail yang perlu kamu waspadai. "
            "Pastikan alamat lokasi, situs resmi, dan keabsahan kontak perekrut sebelum mengirim CV."
        )
    else:
        summary = (
            f"Teks ini dinilai berisiko rendah ({calibrated_score}/100) tanpa pola pungutan biaya atau permintaan data sensitif yang menonjol. "
            "Tetap periksa ulang tautan pendaftaran resmi perusahaan sebelum mengirim CV."
        )
        safety_signals = [
            {
                "title": "Tidak ditemukan pola pungutan biaya di awal",
                "description": "Teks tidak memuat permintaan transfer administrasi, seragam, deposit, maupun tiket travel.",
            },
            {
                "title": "Tidak meminta data sensitif berlebihan",
                "description": "Lowongan fokus pada lamaran kerja wajar tanpa meminta foto KTP, KK, atau PIN rekening.",
            },
        ]
        if re.search(r"(https?://|karir\.|careers\.|@[a-z0-9-]+\.(co\.id|id|ac\.id))", lower) and not has_free_email:
            safety_signals.append(
                {
                    "title": "Mencantumkan kanal domain resmi",
                    "description": "Terdapat alamat email domain instansi atau tautan portal karir khusus.",
                }
            )

    return {
        "summary": summary,
        "company_name": company_name,
        "red_flags": red_flags,
        "safety_signals": safety_signals,
        "gemini_used": False,
        "fallback_reason": reason,
    }


def extract_text_from_image(image_bytes: bytes, mime_type: str | None) -> tuple[str | None, bool, str | None]:
    client = _build_client()
    if client is None:
        return (
            None,
            False,
            "GEMINI_API_KEY belum dikonfigurasi di backend/.env sehingga OCR poster gambar belum aktif.",
        )

    normalized_mime = detect_and_normalize_image_mime(image_bytes, mime_type)
    if not normalized_mime:
        logger.warning("OCR ditolak: MIME tidak didukung (header=%r, size=%d)", mime_type, len(image_bytes))
        return (
            None,
            False,
            "Format gambar tidak dikenali. Unggah file PNG, JPEG, atau WebP yang valid.",
        )

    from google.genai import types

    ocr_prompt = (
        "Ekstrak seluruh teks lowongan kerja dari gambar poster atau tangkapan layar chat ini secara akurat apa adanya. "
        "Sertakan nama perusahaan, posisi, gaji, syarat, email, tautan, nomor telepon/WhatsApp, dan catatan biaya jika ada. "
        "Tulis hasil ekstraksi teks saja tanpa komentar pembuka atau penutup."
    )

    last_error_name = "UnknownError"
    last_error_detail = ""

    for model_name in _candidate_models():
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type=normalized_mime),
                    ocr_prompt,
                ],
            )
            extracted = (response.text or "").strip()
            if not extracted:
                return None, True, "Teks pada gambar tidak terbaca. Coba unggah screenshot yang lebih jelas."
            return extracted, True, None
        except Exception as exc:
            last_error_name = type(exc).__name__
            last_error_detail = str(exc)
            logger.error(
                "Gagal OCR Gemini (model=%s, mime=%s, bytes=%d) %s: %s",
                model_name,
                normalized_mime,
                len(image_bytes),
                last_error_name,
                last_error_detail,
            )

    short_detail = last_error_detail.splitlines()[0][:140] if last_error_detail else ""
    suffix = f" ({short_detail})" if short_detail else ""
    return None, False, f"Gagal menjalankan OCR Gemini: {last_error_name}{suffix}"


def analyze_with_gemini(text: str, ml_result: dict[str, Any]) -> dict[str, Any]:
    client = _build_client()
    if client is None:
        return build_local_fallback_analysis(
            text,
            ml_result,
            reason="GEMINI_API_KEY belum diatur di backend/.env",
        )

    prompt = f"""Kamu adalah analis keamanan lowongan kerja Indonesia untuk membantu mahasiswa dan fresh graduate.
Analisis teks lowongan berikut bersama hasil model klasifikasi Multinomial Naive Bayes.

Hasil model ML:
- Probabilitas penipuan: {ml_result['ml_probability']}/100
- Label ML: {ml_result['ml_label']}
- Kata kunci paling berpengaruh: {', '.join(ml_result.get('top_keywords', [])) or 'tidak ada'}

Teks lowongan:
\"\"\"{text}\"\"\"

Aturan output:
1. summary: 2 sampai 3 kalimat bahasa Indonesia yang santai, jelas, langsung ke inti, tanpa karakter em dash. Jika ada permintaan biaya, transfer, deposit, reimburse, atau data KTP/rekening, peringatkan dengan tegas bahwa lowongan ini berindikasi penipuan meskipun skor awal ML rendah.
2. company_name: nama perusahaan/instansi yang terdeteksi dari teks, atau "Tidak tercantum" jika tidak disebutkan.
3. red_flags: daftar kejanggalan spesifik pada teks dengan severity "high" (pungutan biaya, transfer, deposit, reimburse, phishing KTP/KK/rekening, email gratisan atas nama perusahaan besar), "medium" (kontak WA pribadi saja, gaji tidak wajar, tekanan waktu), atau "low". Kosongkan hanya jika loker benar-benar wajar dan aman.
4. safety_signals: daftar poin positif yang menunjukkan kewajaran loker jika memang ada (misalnya bebas biaya, domain email korporat, syarat jelas).
"""

    from google.genai import types

    last_error_name = "UnknownError"
    for model_name in _candidate_models():
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=GeminiAnalysisOutput,
                    temperature=0.2,
                ),
            )
            raw_json = (response.text or "").strip()
            parsed = json.loads(raw_json)
            validated = GeminiAnalysisOutput.model_validate(parsed)
            return {
                "summary": validated.summary.replace("—", ", "),
                "company_name": validated.company_name.strip() or "Tidak tercantum",
                "red_flags": [item.model_dump() for item in validated.red_flags],
                "safety_signals": [item.model_dump() for item in validated.safety_signals],
                "gemini_used": True,
                "fallback_reason": None,
            }
        except Exception as exc:
            last_error_name = type(exc).__name__
            logger.error("Gagal analisis Gemini (model=%s) %s: %s", model_name, last_error_name, str(exc))

    return build_local_fallback_analysis(
        text,
        ml_result,
        reason=f"Layanan Gemini tidak tersedia ({last_error_name})",
    )
