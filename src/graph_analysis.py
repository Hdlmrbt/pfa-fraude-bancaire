"""Analyse structurelle et détection des motifs suspects sur les graphes transactionnels.

Implémente les cinq configurations suspectes définies en section 6.4 du cahier des charges :
  1. Concentration des transferts (fan-in)
  2. Redistribution rapide des fonds (fan-out)
  3. Transferts circulaires chronologiques (cycles)
  4. Chaînes transactionnelles en cascade (longueur >= 3)
  5. Interactions répétitives entre deux mêmes comptes
"""

from __future__ import annotations

from collections import defaultdict


def analyze_graph_patterns(edges: list[dict], focus_account: str | None = None) -> dict:
    """Analyse une liste d'arêtes transactionnelles triées chronologiquement.

    Chaque élément de ``edges`` contient au minimum ``id``, ``source``, ``target``,
    ``amount`` et ``date`` (chaîne ISO-8601 UTC triable).
    """
    ordered = sorted(edges, key=lambda e: (e.get("date", ""), str(e.get("id", ""))))

    in_sources: dict[str, set[str]] = defaultdict(set)
    out_targets: dict[str, set[str]] = defaultdict(set)
    in_volume: dict[str, float] = defaultdict(float)
    out_volume: dict[str, float] = defaultdict(float)
    pair_counts: dict[tuple[str, str], int] = defaultdict(int)
    adj_chron: dict[str, list[tuple[str, str, str]]] = defaultdict(list)

    for e in ordered:
        s, t = e["source"], e["target"]
        amt = float(e.get("amount", 0.0))
        dt = e.get("date", "")
        in_sources[t].add(s)
        out_targets[s].add(t)
        in_volume[t] += amt
        out_volume[s] += amt
        pair_counts[(s, t)] += 1
        adj_chron[s].append((t, dt, str(e.get("id", ""))))

    patterns: list[dict] = []

    # 1. Concentration (fan-in >= 2 sources distinctes vers un même compte)
    for acc, srcs in in_sources.items():
        if len(srcs) >= 2 and (focus_account is None or acc == focus_account or focus_account in srcs):
            patterns.append({
                "type": "CONCENTRATION",
                "label": f"Concentration de transferts vers {acc} ({len(srcs)} comptes émetteurs distincts)",
                "account": acc,
                "count": len(srcs),
                "volume": round(in_volume[acc], 2),
            })

    # 2. Redistribution rapide (reçoit de >= 2 comptes ou montant entrant puis redistribue vers >= 1/2 comptes)
    for acc in set(in_sources.keys()) & set(out_targets.keys()):
        if (len(in_sources[acc]) >= 2 or len(out_targets[acc]) >= 2) and (
            focus_account is None or acc == focus_account
        ):
            patterns.append({
                "type": "REDISTRIBUTION",
                "label": (
                    f"Redistribution de fonds via {acc} "
                    f"({len(in_sources[acc])} source(s) → {len(out_targets[acc])} bénéficiaire(s))"
                ),
                "account": acc,
                "in_degree": len(in_sources[acc]),
                "out_degree": len(out_targets[acc]),
                "in_volume": round(in_volume[acc], 2),
                "out_volume": round(out_volume[acc], 2),
            })

    # 3. Interactions répétitives (>= 3 transferts entre une même paire de comptes)
    for (s, t), cnt in pair_counts.items():
        if cnt >= 3 and (focus_account is None or focus_account in (s, t)):
            patterns.append({
                "type": "REPETITION",
                "label": f"Interactions répétitives entre {s} et {t} ({cnt} transferts)",
                "source": s,
                "target": t,
                "count": cnt,
            })

    # 4. Transferts circulaires chronologiques (cycles de longueur 2 à 5, respectant dt1 <= dt2)
    cycles_found: set[tuple[str, ...]] = set()
    chains_found: set[tuple[str, ...]] = set()

    def dfs(start: str, curr: str, last_dt: str, path: list[str], depth: int):
        if depth >= 5:
            return
        for nxt, dt, _ in adj_chron.get(curr, ()):
            if dt < last_dt:
                continue
            if nxt == start and len(path) >= 2:
                norm = tuple(path + [start])
                cycles_found.add(norm)
            elif nxt not in path:
                new_path = path + [nxt]
                if len(new_path) >= 4:
                    chains_found.add(tuple(new_path))
                dfs(start, nxt, dt, new_path, depth + 1)

    roots = [focus_account] if focus_account and focus_account in adj_chron else list(adj_chron.keys())[:40]
    for root in roots:
        dfs(root, root, "", [root], 0)

    for cyc in sorted(cycles_found)[:5]:
        patterns.append({
            "type": "CYCLE",
            "label": "Transfert circulaire chronologique : " + " → ".join(cyc),
            "path": list(cyc),
        })

    for ch in sorted(chains_found)[:5]:
        patterns.append({
            "type": "CHAINE",
            "label": "Chaîne transactionnelle : " + " → ".join(ch),
            "path": list(ch),
        })

    return {
        "patterns": patterns,
        "summary": {
            "total_patterns": len(patterns),
            "cycles": len(cycles_found),
            "chains": len(chains_found),
            "repetitions": sum(1 for p in patterns if p["type"] == "REPETITION"),
            "concentrations": sum(1 for p in patterns if p["type"] == "CONCENTRATION"),
            "redistributions": sum(1 for p in patterns if p["type"] == "REDISTRIBUTION"),
        },
    }
