from __future__ import annotations

import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote_plus

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import (
    AnalyzeResultSchema,
    HealthResponseSchema,
    ModelInfoResponseSchema,
    RedFlagItemSchema,
)
from app.services.gemini_service import (
    GEMINI_MODEL,
    analyze_with_gemini,
    calibrate_risk_score,
    detect_and_normalize_image_mime,
    detect_local_red_flags,
    extract_text_from_image,
    is_gemini_configured,
)
from app.services.ml_service import ml_service

load_dotenv(BACKEND_ROOT / ".env")

MAX_IMAGE_BYTES = 5 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp"}

DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost",
    "https://localhost",
    "capacitor://localhost",
]


def _get_allowed_origins() -> list[str]:
    env_origins = os.getenv("ALLOWED_ORIGINS", "")
    extra = [origin.strip() for origin in env_origins.split(",") if origin.strip()]
    merged = list(dict.fromkeys([*DEFAULT_ORIGINS, *extra]))
    return merged


app = FastAPI(
    title="LokerCek API",
    description="Backend Machine Learning (TF-IDF + Naive Bayes) dan Gemini AI untuk deteksi lowongan kerja palsu.",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _build_snippet(text: str) -> str:
    compact = " ".join(text.split()).strip()
    if len(compact) <= 180:
        return compact
    return f"{compact[:177]}..."


def _map_status(score: int) -> tuple[str, str]:
    if score >= 70:
        return "scam", "Indikasi Penipuan"
    if score >= 40:
        return "caution", "Perlu Waspada"
    return "safe", "Aman"


def _map_flags(analysis: dict, status: str) -> list[RedFlagItemSchema]:
    items: list[RedFlagItemSchema] = []

    for idx, flag in enumerate(analysis.get("red_flags", []), start=1):
        sev_raw = str(flag.get("severity", "medium")).lower()
        severity = "Tinggi" if sev_raw == "high" else "Sedang"
        items.append(
            RedFlagItemSchema(
                id=f"rf-{idx}",
                title=str(flag.get("title", "Indikasi mencurigakan")).replace("—", ", "),
                detail=str(flag.get("description", "")).replace("—", ", "),
                severity=severity,
            )
        )

    if status == "safe" or not items:
        for idx, signal in enumerate(analysis.get("safety_signals", []), start=1):
            items.append(
                RedFlagItemSchema(
                    id=f"safe-{idx}",
                    title=str(signal.get("title", "Indikator kewajaran")).replace("—", ", "),
                    detail=str(signal.get("description", "")).replace("—", ", "),
                    severity="Positif",
                )
            )

    return items


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": "LokerCek API",
        "status": "ok",
        "health": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/health", response_model=HealthResponseSchema)
def health_check() -> HealthResponseSchema:
    return HealthResponseSchema(
        status="ok",
        ml_loaded=ml_service.is_loaded,
        gemini_configured=is_gemini_configured(),
        gemini_model=GEMINI_MODEL,
    )


@app.get("/api/model-info", response_model=ModelInfoResponseSchema)
def model_info() -> ModelInfoResponseSchema:
    if not ml_service.is_loaded:
        raise HTTPException(
            status_code=503,
            detail="Model ML belum dimuat. Jalankan python ml/train.py terlebih dahulu.",
        )
    info = ml_service.get_model_info()
    return ModelInfoResponseSchema(**info)


@app.post("/api/analyze", response_model=AnalyzeResultSchema)
async def analyze_loker(
    text: str | None = Form(default=None),
    image: UploadFile | None = File(default=None),
) -> AnalyzeResultSchema:
    if not ml_service.is_loaded:
        raise HTTPException(
            status_code=503,
            detail="Model ML belum tersedia di server. Jalankan training model terlebih dahulu.",
        )

    cleaned_text = (text or "").strip()
    extracted_text: str | None = None
    ocr_note: str | None = None
    input_mode: str = "text"

    if image is not None:
        input_mode = "image"
        image_bytes = await image.read()
        if len(image_bytes) == 0:
            raise HTTPException(status_code=400, detail="File gambar kosong.")
        if len(image_bytes) > MAX_IMAGE_BYTES:
            raise HTTPException(
                status_code=400,
                detail="Ukuran gambar melebihi batas 5 MB.",
            )

        normalized_mime = detect_and_normalize_image_mime(image_bytes, image.content_type)
        if not normalized_mime:
            raise HTTPException(
                status_code=400,
                detail="Format gambar tidak didukung. Unggah file PNG, JPG, atau WebP.",
            )

        extracted_text, _, ocr_error = extract_text_from_image(image_bytes, normalized_mime)
        if ocr_error:
            ocr_note = ocr_error

    combined_parts = [part for part in [cleaned_text, extracted_text or ""] if part]
    combined_text = "\n\n".join(combined_parts).strip()

    if len(combined_text) < 20:
        if input_mode == "image" and ocr_note:
            raise HTTPException(
                status_code=400,
                detail=f"{ocr_note} Untuk sementara, kamu bisa menempel teks loker di tab Tempel Teks Loker.",
            )
        raise HTTPException(
            status_code=400,
            detail="Teks lowongan terlalu singkat. Kirim minimal 20 karakter atau unggah poster yang jelas.",
        )

    ml_result = ml_service.predict_loker(combined_text)
    analysis = analyze_with_gemini(combined_text, ml_result)

    combined_red_flags = list(analysis.get("red_flags") or [])
    local_red_flags = detect_local_red_flags(combined_text)

    # Merge any high-severity local red flags if Gemini omitted them
    has_high_already = any(str(item.get("severity", "")).lower() == "high" for item in combined_red_flags)
    if not has_high_already:
        for local_flag in local_red_flags:
            if local_flag["severity"] == "high":
                combined_red_flags.insert(0, local_flag)
    elif not combined_red_flags and local_red_flags:
        combined_red_flags = local_red_flags

    analysis["red_flags"] = combined_red_flags

    risk_score = calibrate_risk_score(int(ml_result["ml_probability"]), combined_red_flags)
    status, status_label = _map_status(risk_score)
    company_name = analysis.get("company_name") or "Tidak tercantum"

    search_target = company_name if company_name != "Tidak tercantum" else _build_snippet(combined_text)[:45]
    google_search_url = f"https://www.google.com/search?q={quote_plus(f'{search_target} lowongan resmi penipuan')}"
    google_maps_url = f"https://www.google.com/maps/search/?api=1&query={quote_plus(search_target)}"

    if analysis.get("gemini_used"):
        source_note = "Model Naive Bayes + Analisis Gemini AI"
        if input_mode == "image":
            source_note = "OCR Gemini AI + Model Naive Bayes + Analisis Gemini AI"
    else:
        source_note = "Model Naive Bayes + Analisis Aturan Lokal (Gemini AI tidak aktif)"

    flags = _map_flags(analysis, status)
    summary_text = str(analysis.get("summary", "")).replace("—", ", ")
    if status == "scam" and any(
        phrase in summary_text.lower()
        for phrase in ("berisiko rendah", "terlihat aman", "aman untuk dilamar", "tidak ditemukan indikasi")
    ):
        summary_text = (
            f"Teks lowongan ini menunjukkan indikasi penipuan tingkat tinggi (skor risiko {risk_score}/100). "
            "Hindari mentransfer biaya apa pun atau mengirim data pribadi sensitif sebelum memverifikasi langsung melalui kanal resmi perusahaan."
        )

    return AnalyzeResultSchema(
        id=f"scan-{int(time.time() * 1000)}",
        companyName=company_name,
        riskScore=risk_score,
        status=status,
        statusLabel=status_label,
        sourceNote=source_note,
        summary=summary_text,
        flags=flags,
        snippet=_build_snippet(combined_text),
        inputMode="image" if input_mode == "image" else "text",
        analyzedAt=datetime.now(timezone.utc).isoformat(),
        googleSearchUrl=google_search_url,
        googleMapsUrl=google_maps_url,
        topKeywords=ml_result.get("top_keywords", []),
        geminiUsed=bool(analysis.get("gemini_used", False)),
        extractedText=extracted_text,
    )
