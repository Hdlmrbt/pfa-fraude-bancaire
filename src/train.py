"""Entraînement, étude d'ablation, optimisation et évaluation chronologique sur PaySim.

Exécution depuis la racine du projet :
    .\.venv\Scripts\python -m src.train
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from .features import (
    ALL_FEATURES,
    FEATURE_LABELS_FR,
    GRAPH_FEATURES,
    TEMP_FEATURES,
    TX_FEATURES,
    extract_paysim_features,
)

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "paysim.csv"
MODELS_DIR = ROOT / "models"
RESULTS_DIR = ROOT / "results"
FIGURES_DIR = RESULTS_DIR / "figures"


def chronological_split(steps: np.ndarray):
    """Découpe strictement par frontière de pas temporel (~70% train / 15% val / 15% test)."""
    n = len(steps)
    train_step_cut = int(steps[int(n * 0.70)])
    val_step_cut = int(steps[int(n * 0.85)])
    train_mask = steps <= train_step_cut
    val_mask = (steps > train_step_cut) & (steps <= val_step_cut)
    test_mask = steps > val_step_cut
    return train_mask, val_mask, test_mask, train_step_cut, val_step_cut


def best_f1_threshold(y_true: np.ndarray, probs: np.ndarray) -> float:
    prec, rec, thr = precision_recall_curve(y_true, probs)
    f1s = 2.0 * prec[:-1] * rec[:-1] / np.maximum(prec[:-1] + rec[:-1], 1e-12)
    idx = int(np.argmax(f1s))
    return float(thr[idx])


def evaluate_predictions(y_true: np.ndarray, probs: np.ndarray, threshold: float, infer_ms: float) -> dict:
    preds = (probs >= threshold).astype(np.int8)
    tn, fp, fn, tp = confusion_matrix(y_true, preds).ravel()
    return {
        "precision": round(float(precision_score(y_true, preds, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, preds, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, preds, zero_division=0)), 4),
        "auc_pr": round(float(average_precision_score(y_true, probs)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, probs)), 4),
        "threshold": round(float(threshold), 4),
        "infer_ms_per_tx": round(float(infer_ms), 4),
        "confusion": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def eval_baseline_rules(X_test: pd.DataFrame, y_test: np.ndarray) -> tuple[dict, np.ndarray]:
    t0 = time.perf_counter()
    score = (
        (X_test["amount"].to_numpy() >= 50_000.0).astype(np.int32) * 40
        + (X_test["orig_tx_count_1h_prev"].to_numpy() >= 3).astype(np.int32) * 35
        + (X_test["orig_in_degree_prev"].to_numpy() >= 2).astype(np.int32) * 45
    )
    score = np.minimum(100, score)
    probs = score / 100.0
    infer_ms = (time.perf_counter() - t0) * 1000.0 / len(X_test)
    return evaluate_predictions(y_test, probs, threshold=0.75, infer_ms=infer_ms), probs


def save_pr_curve(curves: dict[str, tuple[np.ndarray, float]], y_test: np.ndarray, out_path: Path):
    plt.figure(figsize=(8.2, 5.4), dpi=180)
    colors = {
        "Règles (baseline-v1)": "#64748B",
        "Régression Logistique": "#2563EB",
        "Random Forest (fusion)": "#D97706",
        "XGBoost (tx seules)": "#0D9488",
        "XGBoost (fusion complète)": "#DC2626",
    }
    for name, (probs, ap) in curves.items():
        prec, rec, _ = precision_recall_curve(y_test, probs)
        lw = 2.4 if "fusion complète" in name else 1.6
        plt.plot(rec, prec, label=f"{name} (AUC-PR = {ap:.4f})", color=colors.get(name), linewidth=lw)
    plt.xlabel("Rappel (Recall)", fontsize=10.5, fontweight="bold")
    plt.ylabel("Précision (Precision)", fontsize=10.5, fontweight="bold")
    plt.title("Courbes Précision-Rappel sur le jeu de test chronologique PaySim", fontsize=11.5, fontweight="bold")
    plt.grid(True, linestyle="--", alpha=0.35)
    plt.legend(loc="lower left", fontsize=8.8, frameon=True)
    plt.xlim(0, 1.02)
    plt.ylim(0, 1.04)
    plt.tight_layout()
    plt.savefig(out_path, dpi=180)
    plt.close()


def save_shap_importance(shap_means: dict[str, float], out_path: Path):
    top = sorted(shap_means.items(), key=lambda kv: kv[1], reverse=True)[:12]
    names = [k for k, _ in reversed(top)]
    vals = [v for _, v in reversed(top)]

    def fam_color(col):
        if col in GRAPH_FEATURES:
            return "#0F766E"
        if col in TEMP_FEATURES:
            return "#D97706"
        return "#1D4ED8"

    bar_colors = [fam_color(c) for c in names]
    plt.figure(figsize=(8.6, 5.4), dpi=180)
    plt.barh(names, vals, color=bar_colors, edgecolor="#1E293B", linewidth=0.6)
    plt.xlabel("Importance SHAP moyenne absolue (|φ|)", fontsize=10.5, fontweight="bold")
    plt.title("Top 12 des variables les plus influentes (TreeSHAP — XGBoost fusionné)", fontsize=11.2, fontweight="bold")
    plt.grid(axis="x", linestyle="--", alpha=0.35)

    from matplotlib.patches import Patch
    legend_handles = [
        Patch(facecolor="#1D4ED8", label="Transactionnelles"),
        Patch(facecolor="#D97706", label="Temporelles"),
        Patch(facecolor="#0F766E", label="Graphe transactionnel"),
    ]
    plt.legend(handles=legend_handles, loc="lower right", fontsize=9.0)
    plt.tight_layout()
    plt.savefig(out_path, dpi=180)
    plt.close()


def save_confusion_matrix(conf: dict, out_path: Path):
    mat = np.array([[conf["tn"], conf["fp"]], [conf["fn"], conf["tp"]]], dtype=np.int64)
    fig, ax = plt.subplots(figsize=(6.0, 4.8), dpi=180)
    im = ax.imshow(np.log1p(mat), cmap="Blues")
    ax.set_xticks([0, 1])
    ax.set_yticks([0, 1])
    ax.set_xticklabels(["Prédit Normal (0)", "Prédit Fraude (1)"], fontsize=10)
    ax.set_yticklabels(["Réel Normal (0)", "Réel Fraude (1)"], fontsize=10)
    ax.set_title("Matrice de confusion — XGBoost fusionné (test chronologique)", fontsize=10.8, fontweight="bold")

    labels = [["VN", "FP"], ["FN", "VP"]]
    for i in range(2):
        for j in range(2):
            val = mat[i, j]
            txt_col = "white" if np.log1p(val) > np.log1p(mat).max() * 0.55 else "#0F172A"
            ax.text(j, i, f"{labels[i][j]}\n{val:,}".replace(",", " "), ha="center", va="center",
                    fontsize=11.5, fontweight="bold", color=txt_col)
    plt.tight_layout()
    plt.savefig(out_path, dpi=180)
    plt.close()


def main():
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[1/6] Chargement de {DATA_PATH} ...")
    t0 = time.perf_counter()
    usecols = ["step", "type", "amount", "nameOrig", "oldbalanceOrg", "nameDest", "oldbalanceDest", "isFraud"]
    df = pd.read_csv(DATA_PATH, usecols=usecols)
    print(f"      {len(df):,} lignes chargées en {time.perf_counter() - t0:.1f}s")

    print("[2/6] Extraction causale des caractéristiques (tx + temporel + graphe) ...")
    t1 = time.perf_counter()
    X_all, data = extract_paysim_features(df)
    y_all = data["isFraud"].to_numpy(dtype=np.int8)
    steps = data["step"].to_numpy(dtype=np.int32)
    del df, data
    print(f"      {X_all.shape[1]} variables extraites en {time.perf_counter() - t1:.1f}s")

    train_m, val_m, test_m, step_tr, step_va = chronological_split(steps)
    X_train, y_train = X_all.loc[train_m], y_all[train_m]
    X_val, y_val = X_all.loc[val_m], y_all[val_m]
    X_test, y_test = X_all.loc[test_m], y_all[test_m]

    split_info = {
        "train": {"rows": int(len(y_train)), "frauds": int(y_train.sum()), "step_max": int(step_tr)},
        "val": {"rows": int(len(y_val)), "frauds": int(y_val.sum()), "step_range": [int(step_tr + 1), int(step_va)]},
        "test": {"rows": int(len(y_test)), "frauds": int(y_test.sum()), "step_min": int(step_va + 1)},
    }
    print(f"[3/6] Découpage chronologique strict :")
    print(f"      Train : {split_info['train']['rows']:,} lignes ({split_info['train']['frauds']:,} fraudes, step <= {step_tr})")
    print(f"      Val   : {split_info['val']['rows']:,} lignes ({split_info['val']['frauds']:,} fraudes, {step_tr+1} <= step <= {step_va})")
    print(f"      Test  : {split_info['test']['rows']:,} lignes ({split_info['test']['frauds']:,} fraudes, step > {step_va})")

    results = {}
    pr_curves = {}

    # ── 0. Baseline règles explicables ───────────────────────────────────────
    print("[4/6] Évaluation des modèles de référence ...")
    m_base, p_base = eval_baseline_rules(X_test, y_test)
    results["baseline_v1"] = m_base
    pr_curves["Règles (baseline-v1)"] = (p_base, m_base["auc_pr"])
    print("      baseline-v1        :", m_base)

    # Sous-échantillon chronologique contrôlé pour LR et RF (toutes les fraudes train + 300k normales)
    rng = np.random.default_rng(42)
    fraud_idx = np.flatnonzero(y_train == 1)
    norm_idx = np.flatnonzero(y_train == 0)
    sampled_norm = rng.choice(norm_idx, size=min(300_000, len(norm_idx)), replace=False)
    sub_idx = np.sort(np.concatenate([fraud_idx, sampled_norm]))
    X_tr_sub = X_train.iloc[sub_idx]
    y_tr_sub = y_train[sub_idx]

    # ── 1. Régression Logistique ─────────────────────────────────────────────
    lr = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", LogisticRegression(class_weight="balanced", max_iter=300, C=1.0, random_state=42)),
    ])
    lr.fit(X_tr_sub[ALL_FEATURES], y_tr_sub)
    lr_val_p = lr.predict_proba(X_val[ALL_FEATURES])[:, 1]
    lr_thr = best_f1_threshold(y_val, lr_val_p)
    t_inf = time.perf_counter()
    lr_test_p = lr.predict_proba(X_test[ALL_FEATURES])[:, 1]
    lr_ms = (time.perf_counter() - t_inf) * 1000.0 / len(X_test)
    m_lr = evaluate_predictions(y_test, lr_test_p, lr_thr, lr_ms)
    results["logistic_regression"] = m_lr
    pr_curves["Régression Logistique"] = (lr_test_p, m_lr["auc_pr"])
    print("      LogisticRegression :", m_lr)

    # ── 2. Random Forest ─────────────────────────────────────────────────────
    rf = RandomForestClassifier(
        n_estimators=120,
        max_depth=16,
        min_samples_leaf=4,
        class_weight="balanced_subsample",
        n_jobs=-1,
        random_state=42,
    )
    rf.fit(X_tr_sub[ALL_FEATURES], y_tr_sub)
    rf_val_p = rf.predict_proba(X_val[ALL_FEATURES])[:, 1]
    rf_thr = best_f1_threshold(y_val, rf_val_p)
    t_inf = time.perf_counter()
    rf_test_p = rf.predict_proba(X_test[ALL_FEATURES])[:, 1]
    rf_ms = (time.perf_counter() - t_inf) * 1000.0 / len(X_test)
    m_rf = evaluate_predictions(y_test, rf_test_p, rf_thr, rf_ms)
    results["random_forest"] = m_rf
    pr_curves["Random Forest (fusion)"] = (rf_test_p, m_rf["auc_pr"])
    print("      RandomForest       :", m_rf)

    # ── 3. XGBoost Ablation (tx seules sur 100% du Train chronologique) ──────
    print("[5/6] Entraînement XGBoost (ablation + optimisation hyperparamètres sur 100% du Train) ...")
    pos_weight = float((y_train == 0).sum() / max((y_train == 1).sum(), 1))

    xgb_tx = xgb.XGBClassifier(
        n_estimators=260,
        max_depth=6,
        learning_rate=0.08,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=pos_weight,
        tree_method="hist",
        eval_metric="aucpr",
        early_stopping_rounds=25,
        n_jobs=-1,
        random_state=42,
    )
    xgb_tx.fit(X_train[TX_FEATURES], y_train, eval_set=[(X_val[TX_FEATURES], y_val)], verbose=False)
    tx_val_p = xgb_tx.predict_proba(X_val[TX_FEATURES])[:, 1]
    tx_thr = best_f1_threshold(y_val, tx_val_p)
    t_inf = time.perf_counter()
    tx_test_p = xgb_tx.predict_proba(X_test[TX_FEATURES])[:, 1]
    tx_ms = (time.perf_counter() - t_inf) * 1000.0 / len(X_test)
    m_xgb_tx = evaluate_predictions(y_test, tx_test_p, tx_thr, tx_ms)
    results["xgboost_tx_only"] = m_xgb_tx
    pr_curves["XGBoost (tx seules)"] = (tx_test_p, m_xgb_tx["auc_pr"])
    print("      XGBoost (tx seule) :", m_xgb_tx)

    # ── 4. XGBoost Fusion complète + Recherche hyperparamètres sur Validation ─
    candidates = [
        {"max_depth": 6, "learning_rate": 0.08, "min_child_weight": 5, "reg_lambda": 2.0},
        {"max_depth": 8, "learning_rate": 0.06, "min_child_weight": 5, "reg_lambda": 5.0},
        {"max_depth": 5, "learning_rate": 0.10, "min_child_weight": 10, "reg_lambda": 3.0},
    ]
    best_model = None
    best_cfg = None
    best_val_ap = -1.0
    best_val_probs = None

    for cfg in candidates:
        clf = xgb.XGBClassifier(
            n_estimators=320,
            subsample=0.8,
            colsample_bytree=0.8,
            scale_pos_weight=pos_weight,
            tree_method="hist",
            eval_metric="aucpr",
            early_stopping_rounds=25,
            n_jobs=-1,
            random_state=42,
            **cfg,
        )
        clf.fit(X_train[ALL_FEATURES], y_train, eval_set=[(X_val[ALL_FEATURES], y_val)], verbose=False)
        vp = clf.predict_proba(X_val[ALL_FEATURES])[:, 1]
        ap = float(average_precision_score(y_val, vp))
        print(f"      Candidat {cfg} -> Val AUC-PR = {ap:.4f} (best_iter={clf.best_iteration})")
        if ap > best_val_ap:
            best_val_ap = ap
            best_model = clf
            best_cfg = {**cfg, "best_iteration": int(clf.best_iteration)}
            best_val_probs = vp

    fused_thr = best_f1_threshold(y_val, best_val_probs)
    t_inf = time.perf_counter()
    fused_test_p = best_model.predict_proba(X_test[ALL_FEATURES])[:, 1]
    fused_ms = (time.perf_counter() - t_inf) * 1000.0 / len(X_test)
    m_xgb_fused = evaluate_predictions(y_test, fused_test_p, fused_thr, fused_ms)
    results["xgboost_fused"] = m_xgb_fused
    pr_curves["XGBoost (fusion complète)"] = (fused_test_p, m_xgb_fused["auc_pr"])
    print("      XGBoost (fusionné) :", m_xgb_fused)

    # ── 5. Explicabilité exacte TreeSHAP (C++ natif XGBoost) ─────────────────
    print("[6/6] Calcul des contributions TreeSHAP et sauvegarde des artefacts ...")
    sample_shap_idx = np.sort(np.concatenate([
        np.flatnonzero(y_test == 1),
        rng.choice(np.flatnonzero(y_test == 0), size=min(15_000, int((y_test == 0).sum())), replace=False),
    ]))
    dmat_shap = xgb.DMatrix(X_test.iloc[sample_shap_idx][ALL_FEATURES], feature_names=ALL_FEATURES)
    contribs = best_model.get_booster().predict(dmat_shap, pred_contribs=True)[:, :-1]
    shap_means = {
        feat: round(float(np.mean(np.abs(contribs[:, i]))), 4)
        for i, feat in enumerate(ALL_FEATURES)
    }

    # Sauvegarde du modèle prêt pour FastAPI
    artifact = {
        "model_id": "xgboost-hybrid-v1",
        "family": "xgboost",
        "model": best_model,
        "features": ALL_FEATURES,
        "threshold": fused_thr,
        "best_hyperparams": best_cfg,
        "test_metrics": m_xgb_fused,
        "shap_importance": shap_means,
        "feature_labels_fr": FEATURE_LABELS_FR,
    }
    model_path = MODELS_DIR / "fraud_xgboost_v1.joblib"
    joblib.dump(artifact, model_path, compress=3)

    # Figures pour le rapport
    save_pr_curve(pr_curves, y_test, FIGURES_DIR / "courbe_precision_rappel.png")
    save_shap_importance(shap_means, FIGURES_DIR / "importance_variables.png")
    save_confusion_matrix(m_xgb_fused["confusion"], FIGURES_DIR / "matrice_confusion.png")

    summary = {
        "dataset": "PaySim (6,362,620 transactions, strictement causal sans newbalance*)",
        "split": split_info,
        "best_hyperparams": best_cfg,
        "models": results,
        "top_shap_features": dict(sorted(shap_means.items(), key=lambda kv: kv[1], reverse=True)[:12]),
    }
    summary_path = RESULTS_DIR / "model_comparison.json"
    summary_path.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\n=== TERMINÉ ===")
    print("Modèle sauvegardé :", model_path)
    print("Rapport JSON      :", summary_path)
    print("Figures           :", FIGURES_DIR)


if __name__ == "__main__":
    main()
