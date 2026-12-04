from __future__ import annotations

import json
import math
import re
from collections import Counter
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ML_DIR = BASE_DIR / "ml"
WEIGHTS_PATH = ML_DIR / "nb_weights.json"
METRICS_PATH = ML_DIR / "metrics.json"

TOKEN_PATTERN = re.compile(r"(?u)\b\w\w+\b")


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
        self.weights: dict[str, Any] | None = None
        self.vocabulary: dict[str, int] = {}
        self.idf: list[float] = []
        self.feature_log_prob: list[list[float]] = []
        self.class_log_prior: list[float] = []
        self.classes: list[int] = []
        self.sublinear_tf: bool = True
        self.metrics: dict[str, Any] = {}
        self.load()

    def load(self) -> bool:
        if not WEIGHTS_PATH.exists():
            self.weights = None
            return False

        data = json.loads(WEIGHTS_PATH.read_text(encoding="utf-8"))
        self.weights = data
        self.vocabulary = {str(k): int(v) for k, v in data["vocabulary"].items()}
        self.idf = [float(x) for x in data["idf"]]
        self.feature_log_prob = [[float(x) for x in row] for row in data["feature_log_prob"]]
        self.class_log_prior = [float(x) for x in data["class_log_prior"]]
        self.classes = [int(c) for c in data["classes"]]
        self.sublinear_tf = bool(data.get("sublinear_tf", True))

        if METRICS_PATH.exists():
            try:
                self.metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
            except Exception:
                self.metrics = {}
        return True

    @property
    def is_loaded(self) -> bool:
        return self.weights is not None and len(self.vocabulary) > 0

    def get_model_info(self) -> dict[str, Any]:
        return {
            "algorithm": self.metrics.get("algorithm", "TF-IDF + Multinomial Naive Bayes"),
            "dataset_size": int(self.metrics.get("dataset_size", 0)),
            "train_size": int(self.metrics.get("train_size", 0)),
            "test_size": int(self.metrics.get("test_size", 0)),
            "metrics": self.metrics,
        }

    def _vectorize(self, processed_text: str) -> dict[int, tuple[str, float]]:
        """Replicate sklearn TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, norm='l2')."""
        tokens = TOKEN_PATTERN.findall(processed_text)
        ngrams: list[str] = list(tokens)
        if len(tokens) > 1:
            ngrams.extend(f"{tokens[i]} {tokens[i + 1]}" for i in range(len(tokens) - 1))

        counts = Counter(ngrams)
        raw_weights: dict[int, tuple[str, float]] = {}
        sq_sum = 0.0

        for term, count in counts.items():
            idx = self.vocabulary.get(term)
            if idx is None:
                continue
            tf = 1.0 + math.log(count) if self.sublinear_tf else float(count)
            val = tf * self.idf[idx]
            raw_weights[idx] = (term, val)
            sq_sum += val * val

        norm = math.sqrt(sq_sum)
        if norm > 0.0:
            return {idx: (term, val / norm) for idx, (term, val) in raw_weights.items()}
        return raw_weights

    def predict_loker_detailed(self, text: str) -> dict[str, Any]:
        if not self.is_loaded and not self.load():
            raise RuntimeError("Bobot model ML belum tersedia. Jalankan python ml/train.py terlebih dahulu.")

        processed = preprocess_text(text)
        tfidf_vec = self._vectorize(processed)

        jll: list[float] = []
        for cls_idx, prior in enumerate(self.class_log_prior):
            log_probs = self.feature_log_prob[cls_idx]
            total = prior + sum(val * log_probs[idx] for idx, (_term, val) in tfidf_vec.items())
            jll.append(total)

        max_jll = max(jll)
        exp_scores = [math.exp(score - max_jll) for score in jll]
        sum_exp = sum(exp_scores)
        probs = [score / sum_exp for score in exp_scores]

        scam_idx = self.classes.index(1)
        safe_idx = self.classes.index(0)
        scam_prob_float = probs[scam_idx]
        scam_prob = max(0, min(100, int(round(scam_prob_float * 100))))

        if scam_prob >= 70:
            label = "Indikasi Penipuan"
        elif scam_prob >= 40:
            label = "Perlu Waspada"
        else:
            label = "Aman"

        scam_log_probs = self.feature_log_prob[scam_idx]
        safe_log_probs = self.feature_log_prob[safe_idx]

        scored_tokens: list[tuple[str, float]] = []
        for idx, (term, tfidf_val) in sorted(tfidf_vec.items()):
            contribution = tfidf_val * (scam_log_probs[idx] - safe_log_probs[idx])
            scored_tokens.append((term, contribution))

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
            "ml_probability_exact": scam_prob_float,
            "ml_label": label,
            "top_keywords": selected,
        }

    def predict_loker(self, text: str) -> dict[str, Any]:
        result = self.predict_loker_detailed(text)
        return {
            "ml_probability": result["ml_probability"],
            "ml_label": result["ml_label"],
            "top_keywords": result["top_keywords"],
        }


ml_service = MLService()
