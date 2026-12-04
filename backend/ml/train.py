"""Train TF-IDF + Multinomial Naive Bayes classifier for Indonesian job scam detection."""

from __future__ import annotations

import csv
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB

BASE_DIR = Path(__file__).resolve().parent.parent
DATASET_PATH = BASE_DIR / "data" / "loker_dataset.csv"
OUTPUT_DIR = Path(__file__).resolve().parent
MODEL_PATH = OUTPUT_DIR / "model.pkl"
VECTORIZER_PATH = OUTPUT_DIR / "vectorizer.pkl"
METRICS_PATH = OUTPUT_DIR / "metrics.json"
WEIGHTS_PATH = OUTPUT_DIR / "nb_weights.json"


def preprocess_text(text: str) -> str:
    """Normalize Indonesian job posting text while keeping domain and fee cues."""
    cleaned = text.lower().strip()
    cleaned = re.sub(r"https?://", " url_", cleaned)
    cleaned = re.sub(r"@([a-z0-9.-]+)", r" email_\1", cleaned)
    cleaned = re.sub(r"[^a-z0-9_\s]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def load_dataset(path: Path) -> tuple[list[str], list[int]]:
    texts: list[str] = []
    labels: list[int] = []
    with path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            raw_text = (row.get("text") or "").strip()
            raw_label = (row.get("label") or "").strip()
            if not raw_text or raw_label not in {"0", "1"}:
                continue
            texts.append(preprocess_text(raw_text))
            labels.append(int(raw_label))
    return texts, labels


def main() -> None:
    texts, labels = load_dataset(DATASET_PATH)
    if len(texts) < 100:
        raise ValueError(f"Dataset terlalu kecil ({len(texts)} baris). Minimal 100 baris diperlukan.")

    X_train_raw, X_test_raw, y_train, y_test = train_test_split(
        texts,
        labels,
        test_size=0.2,
        stratify=labels,
        random_state=42,
    )

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=3000,
        min_df=2,
        sublinear_tf=True,
    )
    X_train = vectorizer.fit_transform(X_train_raw)
    X_test = vectorizer.transform(X_test_raw)

    model = MultinomialNB(alpha=0.5)
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    metrics = {
        "algorithm": "TF-IDF + Multinomial Naive Bayes",
        "dataset_size": len(texts),
        "train_size": len(X_train_raw),
        "test_size": len(X_test_raw),
        "class_distribution": {
            "aman": labels.count(0),
            "penipuan": labels.count(1),
        },
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
        "confusion_matrix": confusion_matrix(y_test, y_pred).tolist(),
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }

    weights = {
        "vocabulary": {str(term): int(idx) for term, idx in vectorizer.vocabulary_.items()},
        "idf": [float(val) for val in vectorizer.idf_],
        "feature_log_prob": [[float(val) for val in row] for row in model.feature_log_prob_],
        "class_log_prior": [float(val) for val in model.class_log_prior_],
        "classes": [int(cls) for cls in model.classes_],
        "ngram_range": [1, 2],
        "sublinear_tf": True,
        "token_pattern": r"(?u)\b\w\w+\b",
    }

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    joblib.dump(vectorizer, VECTORIZER_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2, ensure_ascii=False), encoding="utf-8")
    WEIGHTS_PATH.write_text(json.dumps(weights, ensure_ascii=False), encoding="utf-8")

    print("Training selesai.")
    print(json.dumps(metrics, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
