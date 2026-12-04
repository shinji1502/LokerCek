from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class RedFlagItemSchema(BaseModel):
    id: str
    title: str
    detail: str
    severity: Literal["Tinggi", "Sedang", "Positif"]


class AnalyzeResultSchema(BaseModel):
    id: str
    companyName: str
    riskScore: int = Field(ge=0, le=100)
    status: Literal["safe", "caution", "scam"]
    statusLabel: Literal["Aman", "Perlu Waspada", "Indikasi Penipuan"]
    sourceNote: str
    summary: str
    flags: list[RedFlagItemSchema]
    snippet: str
    inputMode: Literal["text", "image"]
    analyzedAt: str
    googleSearchUrl: str
    googleMapsUrl: str
    topKeywords: list[str] = Field(default_factory=list)
    geminiUsed: bool = False
    extractedText: str | None = None


class HealthResponseSchema(BaseModel):
    status: Literal["ok"]
    ml_loaded: bool
    gemini_configured: bool
    gemini_model: str


class ModelInfoResponseSchema(BaseModel):
    algorithm: str
    dataset_size: int
    train_size: int
    test_size: int
    metrics: dict
