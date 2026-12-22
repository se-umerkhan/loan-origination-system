"""
Loan Origination System - loan approval prediction web app (Flask + custom HTML/CSS/JS)

Run it from this folder:
    pip install -r requirements.txt
    python app.py

The browser opens by itself at http://127.0.0.1:5000
(Windows: you can also just double-click run.bat)

The back end trains exactly the same models as the notebook:
same cleaning, same feature engineering (Movable / Immovable assets),
same label encoding, same 80/20 split with random_state = 42,
DecisionTreeClassifier(random_state=42) and RandomForestClassifier(random_state=42).
Everything the front end shows (charts, metrics, predictions) comes from
these models and this dataset - nothing is hard-coded.
"""

import threading
import webbrowser
from pathlib import Path

import numpy as np
import pandas as pd
from flask import Flask, jsonify, request, send_from_directory
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score,
                             precision_score, recall_score)
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

HERE = Path(__file__).parent
DATA_FILE = HERE / "loan_approval_dataset.csv"
STATIC = HERE / "static"

FEATURES = [
    "no_of_dependents", "education", "self_employed", "income_annum",
    "loan_amount", "loan_term", "cibil_score", "Movable_assets", "Immovable_assets",
]
LABELS = {
    "no_of_dependents": "Dependents",
    "education": "Graduate",
    "self_employed": "Self-employed",
    "income_annum": "Annual income",
    "loan_amount": "Loan amount",
    "loan_term": "Loan term",
    "cibil_score": "CIBIL score",
    "Movable_assets": "Movable assets",
    "Immovable_assets": "Immovable assets",
    "loan_status": "Loan status",
}
MONEY = {"income_annum", "loan_amount", "Movable_assets", "Immovable_assets"}


# --------------------------------------------------------------------------
# Data science part (same steps as the notebook)
# --------------------------------------------------------------------------
def load_raw() -> pd.DataFrame:
    df = pd.read_csv(DATA_FILE)
    df.columns = df.columns.str.strip()
    for col in ["education", "self_employed", "loan_status"]:
        df[col] = df[col].astype(str).str.strip()
    return df


def prepare(raw: pd.DataFrame) -> pd.DataFrame:
    df = raw.drop(columns="loan_id")
    df["Movable_assets"] = df["bank_asset_value"] + df["luxury_assets_value"]
    df["Immovable_assets"] = df["residential_assets_value"] + df["commercial_assets_value"]
    df = df.drop(columns=["bank_asset_value", "luxury_assets_value",
                          "residential_assets_value", "commercial_assets_value"])
    df["education"] = df["education"].map({"Not Graduate": 0, "Graduate": 1})
    df["self_employed"] = df["self_employed"].map({"No": 0, "Yes": 1})
    df["loan_status"] = df["loan_status"].map({"Rejected": 0, "Approved": 1})
    return df


RAW = load_raw()
DF = prepare(RAW)
X, Y = DF[FEATURES], DF["loan_status"]
X_TRAIN, X_TEST, Y_TRAIN, Y_TEST = train_test_split(X, Y, test_size=0.2, random_state=42)

MODELS = {
    "dt": DecisionTreeClassifier(random_state=42).fit(X_TRAIN, Y_TRAIN),
    "rf": RandomForestClassifier(random_state=42).fit(X_TRAIN, Y_TRAIN),
}
NAMES = {"dt": "Decision Tree", "rf": "Random Forest"}

# Scaled copy of the data, used to find "similar past applicants" (k nearest neighbours)
MU, SD = X.mean(), X.std().replace(0, 1)
X_SCALED = ((X - MU) / SD).to_numpy()


def money(v: float) -> str:
    v = float(v)
    if abs(v) >= 1e7:
        return f"Rs {v / 1e7:.2f} Cr"
    if abs(v) >= 1e5:
        return f"Rs {v / 1e5:.1f} Lac"
    return f"Rs {v:,.0f}"


def nice_value(feature: str, v: float) -> str:
    if feature in MONEY:
        return money(v)
    if feature == "loan_term":
        return f"{v:.0f} yrs" if v == int(v) else f"{v:.1f} yrs"
    return f"{v:.0f}" if v == int(v) else f"{v:.1f}"


def model_report(key: str) -> dict:
    m = MODELS[key]
    pred = m.predict(X_TEST)
    cm = confusion_matrix(Y_TEST, pred)
    imp = pd.Series(m.feature_importances_, index=FEATURES).sort_values(ascending=False)
    out = {
        "key": key,
        "name": NAMES[key],
        "accuracy": accuracy_score(Y_TEST, pred),
        "train_accuracy": m.score(X_TRAIN, Y_TRAIN),
        "precision": precision_score(Y_TEST, pred),
        "recall": recall_score(Y_TEST, pred),
        "f1": f1_score(Y_TEST, pred),
        "confusion": cm.tolist(),          # [[TN, FP], [FN, TP]]  (0 = Rejected, 1 = Approved)
        "errors": int(cm[0, 1] + cm[1, 0]),
        "importance": [{"feature": LABELS[f], "value": float(v)} for f, v in imp.items()],
        # one code per hidden test applicant: TP / TN / FP / FN
        "test_grid": [("T" if a == b else "F") + ("P" if b == 1 else "N")
                      for a, b in zip(Y_TEST.to_numpy(), pred)],
    }
    if key == "dt":
        out["depth"] = int(m.get_depth())
        out["leaves"] = int(m.get_n_leaves())
    else:
        out["trees"] = len(m.estimators_)
        out["avg_depth"] = float(np.mean([t.get_depth() for t in m.estimators_]))
    return out


def build_overview() -> dict:
    status = RAW["loan_status"]
    approved = DF["loan_status"] == 1

    # CIBIL histogram (stacked by status)
    edges = list(range(300, 925, 25))
    cibil_hist = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        band = (DF["cibil_score"] >= lo) & (DF["cibil_score"] < hi)
        cibil_hist.append({"lo": lo, "hi": hi,
                           "approved": int((band & approved).sum()),
                           "rejected": int((band & ~approved).sum())})

    bands = [("Poor", 300, 549), ("Fair", 550, 649), ("Good", 650, 749),
             ("Very Good", 750, 799), ("Excellent", 800, 900)]
    cibil_bands = []
    for name, lo, hi in bands:
        sel = DF[(DF["cibil_score"] >= lo) & (DF["cibil_score"] <= hi)]
        cibil_bands.append({"band": name, "range": f"{lo}-{hi}", "count": len(sel),
                            "rate": float(sel["loan_status"].mean()) if len(sel) else 0})

    def by_group(col, labels=None):
        rows = []
        for v, g in DF.groupby(col):
            rows.append({"group": labels[v] if labels else str(v),
                         "approved": int(g["loan_status"].sum()),
                         "rejected": int((1 - g["loan_status"]).sum()),
                         "rate": float(g["loan_status"].mean())})
        return rows

    rng = np.random.default_rng(7)
    idx = rng.choice(len(DF), size=600, replace=False)
    scatter = [{"x": float(DF["income_annum"].iat[i]), "y": float(DF["loan_amount"].iat[i]),
                "c": int(DF["cibil_score"].iat[i]), "s": int(DF["loan_status"].iat[i])} for i in idx]

    corr_cols = FEATURES + ["loan_status"]
    corr = DF[corr_cols].corr().round(3)

    describe = []
    for f in ["income_annum", "loan_amount", "loan_term", "cibil_score",
              "Movable_assets", "Immovable_assets", "no_of_dependents"]:
        s = DF[f]
        describe.append({"feature": LABELS[f], "mean": nice_value(f, s.mean()),
                         "min": nice_value(f, s.min()), "max": nice_value(f, s.max())})

    dt = MODELS["dt"]
    return {
        "rows": int(len(RAW)),
        "raw_columns": int(RAW.shape[1]),
        "features": len(FEATURES),
        "approved": int((status == "Approved").sum()),
        "rejected": int((status == "Rejected").sum()),
        "missing": int(RAW.isnull().sum().sum()),
        "train_rows": int(len(X_TRAIN)),
        "test_rows": int(len(X_TEST)),
        "raw_preview": RAW.head(8).to_dict(orient="records"),
        "raw_header": list(RAW.columns),
        "clean_preview": DF.head(6).to_dict(orient="records"),
        "clean_header": list(DF.columns),
        "pipeline": [
            {"icon": "file", "title": "Load the CSV",
             "detail": f"{len(RAW):,} loan applications x {RAW.shape[1]} columns read with pandas."},
            {"icon": "broom", "title": "Clean the data",
             "detail": f"Stripped stray spaces from column names and text values. Missing values found: {int(RAW.isnull().sum().sum())}."},
            {"icon": "cut", "title": "Drop the identifier",
             "detail": "loan_id is just a serial number, so it carries no signal and is removed."},
            {"icon": "spark", "title": "Feature engineering",
             "detail": "Bank + Luxury assets -> Movable assets. Residential + Commercial -> Immovable assets."},
            {"icon": "binary", "title": "Label encoding",
             "detail": "Graduate=1 / Not Graduate=0, Self-employed Yes=1 / No=0, Approved=1 / Rejected=0."},
            {"icon": "split", "title": "Train / test split",
             "detail": f"80/20 split with random_state=42: {len(X_TRAIN):,} rows to learn from, {len(X_TEST):,} kept hidden for testing."},
            {"icon": "tree", "title": "Train the models",
             "detail": f"Decision Tree (depth {dt.get_depth()}, {dt.get_n_leaves()} leaves) and Random Forest ({len(MODELS['rf'].estimators_)} trees)."},
            {"icon": "target", "title": "Evaluate",
             "detail": "Accuracy, precision, recall, F1 and confusion matrix on the 854 unseen test applications."},
        ],
        "cibil_hist": cibil_hist,
        "cibil_bands": cibil_bands,
        "dependents": by_group("no_of_dependents"),
        "education": by_group("education", {0: "Non-grad", 1: "Graduate"}),
        "self_employed": by_group("self_employed", {0: "Salaried", 1: "Self-emp."}),
        "cibil_mean": {"approved": float(DF.loc[approved, "cibil_score"].mean()),
                       "rejected": float(DF.loc[~approved, "cibil_score"].mean())},
        "loan_term": by_group("loan_term"),
        "scatter": scatter,
        "corr": {"labels": [LABELS[c] for c in corr_cols], "matrix": corr.values.tolist()},
        "describe": describe,
        "models": {k: model_report(k) for k in MODELS},
    }


OVERVIEW = build_overview()


def to_row(p: dict) -> pd.DataFrame:
    row = {
        "no_of_dependents": int(p["dependents"]),
        "education": 1 if p["education"] == "Graduate" else 0,
        "self_employed": 1 if p["self_employed"] == "Yes" else 0,
        "income_annum": float(p["income"]),
        "loan_amount": float(p["loan_amount"]),
        "loan_term": int(p["loan_term"]),
        "cibil_score": int(p["cibil"]),
        "Movable_assets": float(p["luxury"]) + float(p["bank"]),
        "Immovable_assets": float(p["residential"]) + float(p["commercial"]),
    }
    return pd.DataFrame([row])[FEATURES]


def decision_path(row: pd.DataFrame) -> list:
    """Walk the Decision Tree for this applicant and explain each question it asks."""
    tree = MODELS["dt"].tree_
    node_ids = MODELS["dt"].decision_path(row).indices
    steps = []
    for node in node_ids:
        if tree.children_left[node] == tree.children_right[node]:   # leaf
            counts = tree.value[node][0]
            steps.append({"leaf": True, "approved": bool(np.argmax(counts) == 1),
                          "samples": int(tree.n_node_samples[node])})
            break
        f = FEATURES[tree.feature[node]]
        thr = float(tree.threshold[node])
        val = float(row[f].iat[0])
        go_left = val <= thr
        if f in ("education", "self_employed"):
            yes = {"education": "Graduate", "self_employed": "Self-employed"}[f]
            question = f"Is the applicant {yes.lower()}?"
            answer = "Yes" if val > thr else "No"
        else:
            question = f"Is {LABELS[f].lower().replace('cibil', 'CIBIL')} \u2264 {nice_value(f, thr)}?"
            answer = "Yes" if go_left else "No"
        steps.append({"leaf": False, "feature": LABELS[f], "question": question,
                      "answer": answer, "value": nice_value(f, val),
                      "samples": int(tree.n_node_samples[node])})
    return steps


def what_if(p: dict, current: int) -> list:
    """Small 'what would change the decision?' search using the Decision Tree."""
    tips = []
    dt = MODELS["dt"]
    base = to_row(p)

    grid = base.loc[base.index.repeat(121)].reset_index(drop=True)
    grid["cibil_score"] = np.arange(300, 905, 5)
    preds = dt.predict(grid)
    flip = [int(c) for c, pr in zip(grid["cibil_score"], preds) if pr != current]
    if flip:
        c0 = int(p["cibil"])
        nearest = min(flip, key=lambda c: abs(c - c0))
        verb = "approved" if current == 0 else "rejected"
        tips.append(f"With a CIBIL score of about {nearest} (everything else the same), "
                    f"the tree would say {verb}.")

    terms = list(range(2, 21, 2))
    grid = base.loc[base.index.repeat(len(terms))].reset_index(drop=True)
    grid["loan_term"] = terms
    preds = dt.predict(grid)
    flip = [t for t, pr in zip(terms, preds) if pr != current]
    if flip:
        t0 = int(p["loan_term"])
        nearest = min(flip, key=lambda t: abs(t - t0))
        verb = "approved" if current == 0 else "rejected"
        tips.append(f"Changing the loan term to {nearest} years would flip it to {verb}.")

    if current == 0:
        amounts = np.linspace(float(p["loan_amount"]) * 0.95, float(p["loan_amount"]) * 0.3, 14)
        grid = base.loc[base.index.repeat(len(amounts))].reset_index(drop=True)
        grid["loan_amount"] = amounts
        preds = dt.predict(grid)
        for a, pr in zip(amounts, preds):
            if pr == 1:
                tips.append(f"Asking for a smaller loan of about {money(a)} would get it approved.")
                break
    if not tips:
        tips.append("This decision is very stable: no single small change flips it.")
    return tips


def similar_applicants(row: pd.DataFrame, k: int = 20) -> dict:
    v = ((row.iloc[0] - MU) / SD).to_numpy()
    d = np.sqrt(((X_SCALED - v) ** 2).sum(axis=1))
    nearest = np.argsort(d)[:k]
    out = []
    for i in nearest:
        r = DF.iloc[i]
        out.append({"cibil": int(r["cibil_score"]), "loan": money(r["loan_amount"]),
                    "income": money(r["income_annum"]), "term": int(r["loan_term"]),
                    "approved": bool(r["loan_status"] == 1)})
    return {"k": k, "approved": sum(o["approved"] for o in out), "people": out}


# --------------------------------------------------------------------------
# Web server
# --------------------------------------------------------------------------
app = Flask(__name__, static_folder=None)


@app.get("/")
def index():
    return send_from_directory(STATIC, "index.html")


@app.get("/static/<path:name>")
def static_files(name):
    return send_from_directory(STATIC, name)


@app.get("/api/overview")
def api_overview():
    return jsonify(OVERVIEW)


@app.post("/api/predict")
def api_predict():
    p = request.get_json(force=True)
    row = to_row(p)
    dt, rf = MODELS["dt"], MODELS["rf"]
    dt_pred = int(dt.predict(row)[0])
    rf_pred = int(rf.predict(row)[0])
    tree_votes = int(sum(int(t.predict(row.to_numpy())[0]) for t in rf.estimators_))
    result = {
        "dt": {"approved": dt_pred == 1, "confidence": float(dt.predict_proba(row)[0].max())},
        "rf": {"approved": rf_pred == 1, "confidence": float(rf.predict_proba(row)[0].max()),
               "approve_prob": float(rf.predict_proba(row)[0][1])},
        "votes": {"approve": tree_votes, "total": len(rf.estimators_)},
    }
    if not p.get("live"):
        chosen = p.get("model", "dt")
        result["path"] = decision_path(row)
        result["what_if"] = what_if(p, dt_pred if chosen == "dt" else rf_pred)
        result["similar"] = similar_applicants(row)
        result["engineered"] = {"movable": money(row["Movable_assets"].iat[0]),
                                "immovable": money(row["Immovable_assets"].iat[0])}
    return jsonify(result)


@app.get("/api/random_applicant")
def api_random_applicant():
    """Pick a real applicant from the hidden TEST set (the models never saw them)."""
    i = int(np.random.default_rng().integers(len(X_TEST)))
    loan_id_index = X_TEST.index[i]
    r = RAW.loc[loan_id_index]
    return jsonify({
        "loan_id": int(r["loan_id"]),
        "actual": r["loan_status"],
        "form": {
            "dependents": int(r["no_of_dependents"]), "education": r["education"],
            "self_employed": r["self_employed"], "income": int(r["income_annum"]),
            "loan_amount": int(r["loan_amount"]), "loan_term": int(r["loan_term"]),
            "cibil": int(r["cibil_score"]), "residential": int(r["residential_assets_value"]),
            "commercial": int(r["commercial_assets_value"]), "luxury": int(r["luxury_assets_value"]),
            "bank": int(r["bank_asset_value"]),
        },
    })


if __name__ == "__main__":
    url = "http://127.0.0.1:5000"
    print("\n  Loan Origination System is running at", url)
    print("  (press CTRL+C to stop)\n")
    threading.Timer(1.2, lambda: webbrowser.open(url)).start()
    app.run(host="127.0.0.1", port=5000, debug=False)
