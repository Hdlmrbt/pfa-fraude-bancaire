"""Moteur d'inférence ML + explicabilité locale TreeSHAP pour le backend ScamTrace."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "fraud_xgboost_v1.joblib"


@lru_cache(maxsize=1)
def load_ml_artifact() -> dict | None:
    """Charge le modèle XGBoost pré-entraîné en mémoire sans réentraînement."""
    if not MODEL_PATH.exists():
        return None
    try:
        import joblib
        return joblib.load(MODEL_PATH)
    except ImportError:
        return None


def predict_with_explanation(feature_row: dict[str, float]) -> dict | None:
    """Retourne la probabilité de fraude, le score 0-100 et les principaux motifs TreeSHAP."""
    artifact = load_ml_artifact()
    if artifact is None:
        return None
    try:
        import numpy as np
        import xgboost as xgb
        from .features import FEATURE_LABELS_FR
    except ImportError:
        return None

    model = artifact["model"]
    features = artifact["features"]
    labels_fr = artifact.get("feature_labels_fr", FEATURE_LABELS_FR)

    vec = np.array([[float(feature_row.get(f, 0.0)) for f in features]], dtype=np.float32)
    prob = float(model.predict_proba(vec)[0, 1])
    ml_score = int(round(max(0.0, min(100.0, prob * 100.0))))

    # Contributions locales exactes TreeSHAP
    dmat = xgb.DMatrix(vec, feature_names=features)
    contribs = model.get_booster().predict(dmat, pred_contribs=True)[0, :-1]

    # Top 3 facteurs augmentant positivement le risque
    pos_indices = [i for i in np.argsort(contribs)[::-1] if contribs[i] > 0.15][:3]
    top_reasons = [
        f"{labels_fr.get(features[i], features[i])} (impact SHAP +{contribs[i]:.2f})"
        for i in pos_indices
    ]

    return {
        "model_id": artifact.get("model_id", "xgboost-hybrid-v1"),
        "probability": round(prob, 4),
        "ml_score": ml_score,
        "threshold": float(artifact.get("threshold", 0.5)),
        "shap_reasons": top_reasons,
    }
