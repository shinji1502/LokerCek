from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import joblib

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ML_DIR = BASE_DIR / "ml"
MODEL_PATH = ML_DIR / "model.pkl"
VECTORIZER_PATH = ML_DIR / "vectorizer.pkl"
METRICS_PATH = ML_DIR / "metrics.json"


def preprocess_text(text: str) -> str:
    """Keep preprocessing aligned with backend/ml/train.py."""
    cleaned = text.lower().strip()
    cleaned = re.sub(r"https?://", " url_", cleaned)
    cleaned = re.sub(r"@([a-z0-9.-]+)", r" email_\1", cleaned)
    cleaned = re.sub(r"[^a-z0-9_\s]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def format_keyword(token: str) -> str:
    if token.startswith("email_"):
        return f"@{token[6:]}"
    if token.startswith("url_"):
        return token[4:]
    return token


class MLService:
    def __init__(self) -> None:
        self.model: Any = None
        self.vectorizer: Any = None
        self.metrics: dict[str, Any] = {}
        self.load()

    def load(self) -> bool:
        if not MODEL_PATH.exists() or not VECTORIZER_PATH.exists():
            self.model = None
            self.vectorizer = None
            return False

        self.model = joblib.load(MODEL_PATH)
        self.vectorizer = joblib.load(VECTORIZER_PATH)

        if METRICS_PATH.exists():
            try:
                self.metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
            except Exception:
                self.metrics = {}
        return True

    @property
    def is_loaded(self) -> bool:
        return self.model is not None and self.vectorizer is not None

    def get_model_info(self) -> dict[str, Any]:
        return {
            "algorithm": self.metrics.get("algorithm", "TF-IDF + Multinomial Naive Bayes"),
            "dataset_size": int(self.metrics.get("dataset_size", 0)),
            "train_size": int(self.metrics.get("train_size", 0)),
            "test_size": int(self.metrics.get("test_size", 0)),
            "metrics": self.metrics,
        }

    def predict_loker(self, text: str) -> dict[str, Any]:
        if not self.is_loaded and not self.load():
            raise RuntimeError("Model ML belum tersedia. Jalankan python ml/train.py terlebih dahulu.")

        processed = preprocess_text(text)
        vector = self.vectorizer.transform([processed])
        probs = self.model.predict_proba(vector)[0]
        scam_prob = int(round(float(probs[1]) * 100))
        scam_prob = max(0, min(100, scam_prob))

        if scam_prob >= 70:
            label = "Indikasi Penipuan"
        elif scam_prob >= 40:
            label = "Perlu Waspada"
        else:
            label = "Aman"

        feature_names = self.vectorizer.get_feature_names_out()
        log_odds = self.model.feature_log_prob_[1] - self.model.feature_log_prob_[0]
        nonzero_indices = vector.nonzero()[1]

        scored_tokens: list[tuple[str, float]] = []
        for idx in nonzero_indices:
            tfidf_val = float(vector[0, idx])
            contribution = tfidf_val * float(log_odds[idx])
            scored_tokens.append((str(feature_names[idx]), contribution))

        if scam_prob >= 40:
            ranked = sorted(scored_tokens, key=lambda item: item[1], reverse=True)
            selected = [format_keyword(tok) for tok, score in ranked if score > 0][:5]
        else:
            ranked = sorted(scored_tokens, key=lambda item: item[1])
            selected = [format_keyword(tok) for tok, score in ranked if score < 0][:5]

        if not selected and scored_tokens:
            selected = [
                format_keyword(tok)
                for tok, _ in sorted(scored_tokens, key=lambda item: abs(item[1]), reverse=True)[:5]
            ]

        return {
            "ml_probability": scam_prob,
            "ml_label": label,
            "top_keywords": selected,
        }


ml_service = MLService()
