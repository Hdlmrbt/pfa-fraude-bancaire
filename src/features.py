"""Extraction causale des caractéristiques transactionnelles, temporelles et de graphe.

Toutes les caractéristiques sont strictement causales (calculées uniquement à partir
d'informations disponibles AVANT l'exécution de la transaction, sans utiliser
newbalanceOrig, newbalanceDest ni aucune transaction future).
"""

from __future__ import annotations

import numpy as np
import pandas as pd

TX_FEATURES = [
    "amount",
    "log1p_amount",
    "is_transfer",
    "is_cash_out",
    "is_payment",
    "is_cash_in",
    "is_debit",
    "oldbalanceOrg",
    "oldbalanceDest",
    "amount_to_oldbalance_ratio",
    "is_full_balance_attempt",
    "orig_balance_zero",
    "dest_balance_zero",
    "dest_is_merchant",
]

TEMP_FEATURES = [
    "hour_of_day",
    "is_night",
    "orig_tx_count_prev",
    "dest_tx_count_prev",
    "orig_tx_count_1h_prev",
    "dest_tx_count_1h_prev",
    "time_since_last_dest_tx",
    "dest_amount_ratio_prev_mean",
]

GRAPH_FEATURES = [
    "dest_in_degree_prev",
    "orig_in_degree_prev",
    "orig_out_degree_prev",
    "pair_tx_count_prev",
    "orig_received_prev_sum",
    "redistribution_ratio",
]

ALL_FEATURES = TX_FEATURES + TEMP_FEATURES + GRAPH_FEATURES

# Labels lisibles en français pour l'explicabilité
FEATURE_LABELS_FR = {
    "amount": "Montant élevé de la transaction",
    "log1p_amount": "Ordre de grandeur inhabituel du montant",
    "is_transfer": "Opération de type TRANSFER (catégorie à risque)",
    "is_cash_out": "Opération de type CASH_OUT (retrait rapide)",
    "is_payment": "Opération de type PAYMENT",
    "is_cash_in": "Opération de type CASH_IN",
    "is_debit": "Opération de type DEBIT",
    "oldbalanceOrg": "Solde initial du compte émetteur élevé",
    "oldbalanceDest": "Solde initial du compte bénéficiaire",
    "amount_to_oldbalance_ratio": "Ratio montant / solde initial émetteur proche de 1",
    "is_full_balance_attempt": "Tentative de vidage quasi intégral du compte émetteur",
    "orig_balance_zero": "Solde initial nul du compte émetteur",
    "dest_balance_zero": "Solde initial nul du compte bénéficiaire",
    "dest_is_merchant": "Compte destinataire marchand",
    "hour_of_day": "Heure d'exécution inhabituelle",
    "is_night": "Transaction effectuée en période nocturne (00h-06h)",
    "orig_tx_count_prev": "Historique d'émissions antérieures de l'émetteur",
    "dest_tx_count_prev": "Fréquence historique de réceptions du bénéficiaire",
    "orig_tx_count_1h_prev": "Rafale d'envois de l'émetteur dans l'heure précédente",
    "dest_tx_count_1h_prev": "Concentration rapide vers le bénéficiaire (fenêtre 1h)",
    "time_since_last_dest_tx": "Intervalle temporel très court entre réceptions",
    "dest_amount_ratio_prev_mean": "Montant anormalement supérieur à la moyenne reçue",
    "dest_in_degree_prev": "Concentration de transferts depuis plusieurs émetteurs (fan-in)",
    "orig_in_degree_prev": "Émetteur ayant reçu des fonds de multiples sources (compte intermédiaire)",
    "orig_out_degree_prev": "Dispersion vers plusieurs bénéficiaires distincts (fan-out)",
    "pair_tx_count_prev": "Interactions répétitives entre les mêmes comptes",
    "orig_received_prev_sum": "Volume cumulé reçu précédemment par l'émetteur",
    "redistribution_ratio": "Redistribution rapide de fonds récemment reçus",
}


def extract_paysim_features(df: pd.DataFrame) -> pd.DataFrame:
    """Construit la matrice de variables causales (tx + temporel + graphe) sur PaySim.

    Le DataFrame en entrée est trié strictement par ``step`` afin de garantir qu'aucune
    opération future n'est utilisée dans le calcul d'une variable à l'instant ``step``.
    """
    data = df.sort_values("step", kind="mergesort").reset_index(drop=True)
    n = len(data)

    amount = data["amount"].to_numpy(dtype=np.float64)
    old_org = data["oldbalanceOrg"].to_numpy(dtype=np.float64)
    old_dest = data["oldbalanceDest"].to_numpy(dtype=np.float64)
    step = data["step"].to_numpy(dtype=np.int32)
    tx_type = data["type"].astype(str)

    feats = pd.DataFrame(index=data.index)

    # ── 1. Caractéristiques transactionnelles (strictement pré-exécution) ─────
    feats["amount"] = amount.astype(np.float32)
    feats["log1p_amount"] = np.log1p(np.maximum(amount, 0.0)).astype(np.float32)
    feats["is_transfer"] = (tx_type == "TRANSFER").to_numpy(dtype=np.int8)
    feats["is_cash_out"] = (tx_type == "CASH_OUT").to_numpy(dtype=np.int8)
    feats["is_payment"] = (tx_type == "PAYMENT").to_numpy(dtype=np.int8)
    feats["is_cash_in"] = (tx_type == "CASH_IN").to_numpy(dtype=np.int8)
    feats["is_debit"] = (tx_type == "DEBIT").to_numpy(dtype=np.int8)
    feats["oldbalanceOrg"] = old_org.astype(np.float32)
    feats["oldbalanceDest"] = old_dest.astype(np.float32)
    feats["amount_to_oldbalance_ratio"] = np.minimum(
        amount / (np.maximum(old_org, 0.0) + 1.0), 100.0
    ).astype(np.float32)
    feats["is_full_balance_attempt"] = (
        (old_org > 0.0) & (amount >= old_org * 0.999)
    ).astype(np.int8)
    feats["orig_balance_zero"] = (old_org == 0.0).astype(np.int8)
    feats["dest_balance_zero"] = (old_dest == 0.0).astype(np.int8)
    feats["dest_is_merchant"] = data["nameDest"].astype(str).str.startswith("M").to_numpy(dtype=np.int8)

    # ── 2. Caractéristiques temporelles (strictement antérieures) ────────────
    hour = (step % 24).astype(np.int8)
    feats["hour_of_day"] = hour
    feats["is_night"] = (hour <= 6).astype(np.int8)

    orig_prev_cnt = data.groupby("nameOrig", sort=False).cumcount().to_numpy(dtype=np.int32)
    dest_prev_cnt = data.groupby("nameDest", sort=False).cumcount().to_numpy(dtype=np.int32)
    feats["orig_tx_count_prev"] = orig_prev_cnt
    feats["dest_tx_count_prev"] = dest_prev_cnt

    # Activité strictement sur l'heure précédente (step - 1)
    orig_step_cnt = (
        data.groupby(["nameOrig", "step"], sort=False)
        .size()
        .reset_index(name="_orig_prev_1h")
    )
    orig_step_cnt["step"] = orig_step_cnt["step"] + 1
    orig_1h = data[["nameOrig", "step"]].merge(
        orig_step_cnt, on=["nameOrig", "step"], how="left"
    )["_orig_prev_1h"].fillna(0).to_numpy(dtype=np.int32)
    feats["orig_tx_count_1h_prev"] = orig_1h

    dest_step_cnt = (
        data.groupby(["nameDest", "step"], sort=False)
        .size()
        .reset_index(name="_dest_prev_1h")
    )
    dest_step_cnt["step"] = dest_step_cnt["step"] + 1
    dest_1h = data[["nameDest", "step"]].merge(
        dest_step_cnt, on=["nameDest", "step"], how="left"
    )["_dest_prev_1h"].fillna(0).to_numpy(dtype=np.int32)
    feats["dest_tx_count_1h_prev"] = dest_1h

    prev_dest_step = data.groupby("nameDest", sort=False)["step"].shift(1)
    dt_dest = (data["step"] - prev_dest_step).fillna(-1).to_numpy(dtype=np.float32)
    feats["time_since_last_dest_tx"] = dt_dest

    dest_prev_sum = (
        data.groupby("nameDest", sort=False)["amount"].cumsum().to_numpy(dtype=np.float64) - amount
    )
    dest_prev_mean = np.where(dest_prev_cnt > 0, dest_prev_sum / np.maximum(dest_prev_cnt, 1), 0.0)
    feats["dest_amount_ratio_prev_mean"] = np.where(
        dest_prev_cnt > 0,
        np.minimum(amount / (dest_prev_mean + 1.0), 100.0),
        1.0,
    ).astype(np.float32)

    # ── 3. Caractéristiques de graphe transactionnel G(t-) ───────────────────
    pair_prev = data.groupby(["nameOrig", "nameDest"], sort=False).cumcount().to_numpy(dtype=np.int32)
    feats["pair_tx_count_prev"] = pair_prev

    is_new_pair = (pair_prev == 0).astype(np.int32)
    tmp_new = pd.Series(is_new_pair, index=data.index)
    dest_in_deg = (
        tmp_new.groupby(data["nameDest"], sort=False).cumsum().to_numpy(dtype=np.int32) - is_new_pair
    )
    orig_out_deg = (
        tmp_new.groupby(data["nameOrig"], sort=False).cumsum().to_numpy(dtype=np.int32) - is_new_pair
    )
    feats["dest_in_degree_prev"] = dest_in_deg
    feats["orig_out_degree_prev"] = orig_out_deg

    # Réceptions strictement antérieures (step_recv < step_send) pour détecter les comptes mules
    recv_by_step = (
        data.assign(_is_new=is_new_pair)
        .groupby(["nameDest", "step"], sort=False)
        .agg(_amt=("amount", "sum"), _new_in=("_is_new", "sum"))
        .reset_index()
        .sort_values(["step", "nameDest"], kind="mergesort")
    )
    recv_by_step["_cum_amt"] = recv_by_step.groupby("nameDest", sort=False)["_amt"].cumsum()
    recv_by_step["_cum_in"] = recv_by_step.groupby("nameDest", sort=False)["_new_in"].cumsum()
    recv_lookup = recv_by_step[["nameDest", "step", "_cum_amt", "_cum_in"]].rename(
        columns={"nameDest": "nameOrig"}
    )
    # Tri requis par merge_asof sur la clé temporelle 'step'
    left_keys = data[["nameOrig", "step"]].copy()
    left_keys["_row_id"] = np.arange(n, dtype=np.int32)
    left_sorted = left_keys.sort_values("step", kind="mergesort")
    right_sorted = recv_lookup.sort_values("step", kind="mergesort")

    merged = pd.merge_asof(
        left_sorted,
        right_sorted,
        on="step",
        by="nameOrig",
        direction="backward",
        allow_exact_matches=False,  # STRICTEMENT antérieur (step_recv < step_send)
    ).sort_values("_row_id", kind="mergesort")

    orig_in_deg = merged["_cum_in"].fillna(0).to_numpy(dtype=np.int32)
    orig_recv_sum = merged["_cum_amt"].fillna(0.0).to_numpy(dtype=np.float64)
    feats["orig_in_degree_prev"] = orig_in_deg
    feats["orig_received_prev_sum"] = orig_recv_sum.astype(np.float32)
    feats["redistribution_ratio"] = np.where(
        orig_recv_sum > 0.0,
        np.minimum(amount / (orig_recv_sum + 1.0), 100.0),
        0.0,
    ).astype(np.float32)

    return feats, data


def build_realtime_feature_row(
    *,
    amount: float,
    tx_type: str,
    hour_of_day: int,
    orig_tx_count_prev: int,
    dest_tx_count_prev: int,
    orig_tx_count_1h_prev: int,
    dest_tx_count_1h_prev: int,
    time_since_last_dest_tx: float,
    dest_prev_mean_amount: float,
    dest_in_degree_prev: int,
    orig_in_degree_prev: int,
    orig_out_degree_prev: int,
    pair_tx_count_prev: int,
    orig_received_prev_sum: float,
    oldbalance_org: float = 0.0,
    oldbalance_dest: float = 0.0,
    dest_is_merchant: bool = False,
) -> dict[str, float]:
    """Construit le vecteur exact de caractéristiques pour une transaction en production."""
    t_up = (tx_type or "").upper()
    ratio_old = min(amount / (max(oldbalance_org, 0.0) + 1.0), 100.0) if oldbalance_org > 0 else 0.0
    full_bal = 1.0 if (oldbalance_org > 0.0 and amount >= oldbalance_org * 0.999) else 0.0
    dest_ratio = (
        min(amount / (dest_prev_mean_amount + 1.0), 100.0) if dest_tx_count_prev > 0 else 1.0
    )
    redist = (
        min(amount / (orig_received_prev_sum + 1.0), 100.0) if orig_received_prev_sum > 0.0 else 0.0
    )

    return {
        "amount": float(amount),
        "log1p_amount": float(np.log1p(max(amount, 0.0))),
        "is_transfer": 1.0 if t_up == "TRANSFER" else 0.0,
        "is_cash_out": 1.0 if t_up == "CASH_OUT" else 0.0,
        "is_payment": 1.0 if t_up == "PAYMENT" else 0.0,
        "is_cash_in": 1.0 if t_up == "CASH_IN" else 0.0,
        "is_debit": 1.0 if t_up == "DEBIT" else 0.0,
        "oldbalanceOrg": float(oldbalance_org),
        "oldbalanceDest": float(oldbalance_dest),
        "amount_to_oldbalance_ratio": float(ratio_old),
        "is_full_balance_attempt": float(full_bal),
        "orig_balance_zero": 1.0 if oldbalance_org == 0.0 else 0.0,
        "dest_balance_zero": 1.0 if oldbalance_dest == 0.0 else 0.0,
        "dest_is_merchant": 1.0 if dest_is_merchant else 0.0,
        "hour_of_day": float(hour_of_day),
        "is_night": 1.0 if hour_of_day <= 6 else 0.0,
        "orig_tx_count_prev": float(orig_tx_count_prev),
        "dest_tx_count_prev": float(dest_tx_count_prev),
        "orig_tx_count_1h_prev": float(orig_tx_count_1h_prev),
        "dest_tx_count_1h_prev": float(dest_tx_count_1h_prev),
        "time_since_last_dest_tx": float(time_since_last_dest_tx),
        "dest_amount_ratio_prev_mean": float(dest_ratio),
        "dest_in_degree_prev": float(dest_in_degree_prev),
        "orig_in_degree_prev": float(orig_in_degree_prev),
        "orig_out_degree_prev": float(orig_out_degree_prev),
        "pair_tx_count_prev": float(pair_tx_count_prev),
        "orig_received_prev_sum": float(orig_received_prev_sum),
        "redistribution_ratio": float(redist),
    }
